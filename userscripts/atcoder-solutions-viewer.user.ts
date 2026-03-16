// ==UserScript==
// @name         AtCoder Solutions Viewer
// @namespace    https://atcoder-solutions.vercel.app/
// @version      0.1.0
// @description  atcoder solutions viewer
// @match        https://atcoder.jp/contests/*/editorial*
// @grant        GM_xmlhttpRequest
// @connect      atcoder-solutions.vercel.app
// ==/UserScript==

type Solution = {
  id: string;
  title: string;
  userName: string;
  votesCount: number;
  updatedAt: string;
};

type SolutionsResponse = {
  ok: boolean;
  status: number;
  data?: Solution[];
};

type ProblemSection = {
  problemId: string;
  insertAfter: Element;
};

type Panel = {
  root: HTMLDivElement;
  controls: HTMLDivElement;
  body: HTMLDivElement;
};

type SortKey = "latest" | "votes";

type GMResponse = {
  status: number;
  responseText: string;
};

declare function GM_xmlhttpRequest(details: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  onload: (response: GMResponse) => void;
  onerror?: () => void;
  ontimeout?: () => void;
}): void;

const APP_BASE = "https://atcoder-solutions.vercel.app";
const PAGE_SIZE = 5;

void main().catch((error: unknown) => {
  console.error("[atcoder-solutions]", error);
});

async function main(): Promise<void> {
  injectStyles();

  const sections = collectProblemSections();
  if (sections.length === 0) {
    return;
  }

  for (const section of sections) {
    const panel = createPanel();
    section.insertAfter.insertAdjacentElement("afterend", panel.root);
    bindSortButtons(panel, section.problemId);
    void loadSolutions(panel, section.problemId, "votes");
  }
}

function collectProblemSections(): ProblemSection[] {
  const sections = Array.from(document.querySelectorAll("h3"))
    .map((node) => {
      if (!(node instanceof HTMLHeadingElement)) {
        return null;
      }

      const taskLink =
        node.querySelector<HTMLAnchorElement>('a[href*="/tasks/"]');
      const href = taskLink?.getAttribute("href");
      const match = href?.match(/\/tasks\/([a-z0-9_]+)/i);

      if (!match) {
        return null;
      }

      return {
        problemId: match[1],
        insertAfter: findInsertAfter(node),
      };
    })
    .filter((section): section is ProblemSection => section !== null);

  if (sections.length > 0) {
    return sections;
  }

  const singleProblemSection = collectSingleProblemSection();
  return singleProblemSection ? [singleProblemSection] : [];
}

function findInsertAfter(heading: HTMLHeadingElement): Element {
  let current: Element = heading;
  let sibling = heading.nextElementSibling;

  while (sibling && sibling.tagName !== "H3") {
    current = sibling;
    sibling = sibling.nextElementSibling;
  }

  return current;
}

function collectSingleProblemSection(): ProblemSection | null {
  const match = window.location.pathname.match(
    /\/contests\/[^/]+\/tasks\/([a-z0-9_]+)\/editorial/i,
  );
  if (!match) {
    return null;
  }

  const problemId = match[1];

  const insertAfter = findSingleProblemInsertAfter(problemId);
  if (!insertAfter) {
    return null;
  }

  return {
    problemId,
    insertAfter,
  };
}

function findSingleProblemInsertAfter(problemId: string): Element | null {
  const container = Array.from(document.querySelectorAll(".col-sm-12")).find(
    (node) =>
      node.querySelector(
        `a[href="/contests/${getContestId()}/tasks/${problemId}"]`,
      ) !== null,
  );
  if (!(container instanceof HTMLElement)) {
    return null;
  }

  const directChildren = Array.from(container.children);
  const hrElements = directChildren.filter(
    (child): child is HTMLHRElement => child instanceof HTMLHRElement,
  );
  if (hrElements.length >= 2) {
    return hrElements[1];
  }

  const article = directChildren.find(
    (child) => child.tagName === "UL" || child.tagName === "OL" || child.tagName === "P",
  );
  if (article) {
    return article;
  }

  return container.lastElementChild;
}

function getContestId(): string {
  const match = window.location.pathname.match(/\/contests\/([^/]+)/i);
  return match?.[1] ?? "";
}

function createPanel(): Panel {
  const root = document.createElement("div");
  root.className = "atsol-panel";

  const titleRow = document.createElement("div");
  titleRow.className = "atsol-title-row";

  const title = document.createElement("div");
  title.className = "atsol-title";
  title.textContent = "AtCoder Solutions";

  const controls = document.createElement("div");
  controls.className = "atsol-controls";

  controls.append(
    createSortButton("latest", "最新", false),
    createSortButton("votes", "いいね順", true),
  );

  titleRow.append(title, controls);

  const body = document.createElement("div");
  body.className = "atsol-body";

  root.append(titleRow, body);
  return { root, controls, body };
}

function renderSolutions(panel: Panel, solutions: Solution[]): void {
  if (solutions.length === 0) {
    panel.root.remove();
    return;
  }

  panel.body.textContent = "";

  const list = document.createElement("div");
  list.className = "atsol-list";

  for (const solution of solutions) {
    const solutionLink = document.createElement("a");
    solutionLink.className = "atsol-link";
    solutionLink.href = `${APP_BASE}/solutions/${encodeURIComponent(solution.id)}`;
    solutionLink.target = "_blank";
    solutionLink.rel = "noopener noreferrer";
    solutionLink.textContent = buildItemText(solution);
    list.appendChild(solutionLink);
  }

  panel.body.appendChild(list);
}

function createSortButton(
  sort: SortKey,
  label: string,
  active: boolean,
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `atsol-sort${active ? " is-active" : ""}`;
  button.dataset.sort = sort;
  button.textContent = label;
  return button;
}

function bindSortButtons(panel: Panel, problemId: string): void {
  panel.controls.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }

    const sort = target.dataset.sort;
    if (sort !== "latest" && sort !== "votes") {
      return;
    }

    if (target.classList.contains("is-active")) {
      return;
    }

    setActiveSort(panel, sort);
    void loadSolutions(panel, problemId, sort);
  });
}

function setActiveSort(panel: Panel, sort: SortKey): void {
  for (const button of Array.from(
    panel.controls.querySelectorAll<HTMLButtonElement>(".atsol-sort"),
  )) {
    button.classList.toggle("is-active", button.dataset.sort === sort);
  }
}

async function loadSolutions(
  panel: Panel,
  problemId: string,
  sort: SortKey,
): Promise<void> {
  try {
    const response = await requestJson(
      `${APP_BASE}/api/solutions/problems?problemId=${encodeURIComponent(problemId)}&size=${PAGE_SIZE}&sortBy=${sort}`,
    );
    renderSolutions(panel, response.data ?? []);
  } catch (error: unknown) {
    console.error(`[atcoder-solutions] failed to load ${problemId}`, error);
    panel.root.remove();
  }
}

function buildItemText(solution: Solution): string {
  const title = solution.title || "(untitled)";
  const author = solution.userName || "unknown";
  const votes =
    typeof solution.votesCount === "number" ? solution.votesCount : 0;
  return `${title} - by ${author} (${votes} いいね)`;
}

function requestJson(url: string): Promise<SolutionsResponse> {
  return new Promise((resolve, reject) => {
    GM_xmlhttpRequest({
      method: "GET",
      url,
      headers: {
        Accept: "application/json",
      },
      onload: (response: GMResponse) => {
        if (response.status < 200 || response.status >= 300) {
          reject(new Error(`HTTP ${response.status}`));
          return;
        }

        try {
          const parsed = JSON.parse(response.responseText) as SolutionsResponse;
          resolve(parsed);
        } catch (error: unknown) {
          reject(error);
        }
      },
      onerror: () => reject(new Error("Network error")),
      ontimeout: () => reject(new Error("Request timeout")),
    });
  });
}

function injectStyles(): void {
  const style = document.createElement("style");
  style.textContent = `
    .atsol-panel {
      margin: 8px 0 12px;
      padding: 8px 10px;
      border-left: 3px solid #d9e2ef;
    }

    .atsol-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
    }

    .atsol-title {
      color: #555;
      font-size: 12px;
      font-weight: 700;
    }

    .atsol-controls {
      display: flex;
      gap: 4px;
    }

    .atsol-sort {
      border: 0;
      padding: 0;
      background: transparent;
      color: #777;
      font-size: 11px;
      cursor: pointer;
    }

    .atsol-sort.is-active {
      color: #333;
      font-weight: 700;
    }

    .atsol-list {
      display: grid;
      gap: 4px;
    }

    .atsol-link {
      color: #337ab7;
      font-size: 12px;
      text-decoration: none;
    }
  `;
  document.head.appendChild(style);
}
