import { describe, test, expect } from "bun:test";
import { renderTable } from "../src/reporters/table.js";
import { renderMarkdown } from "../src/reporters/markdown.js";
import { renderDetail } from "../src/reporters/detail.js";
import type { ScanResult, RepoData } from "../src/types.js";

const mockRepo = (overrides: Partial<RepoData> = {}): RepoData => ({
  name: "test-repo",
  displayName: "test-repo",
  path: "/projects/test-repo",
  git: {
    status: { branch: "main", dirty: false, uncommittedCount: 0, untrackedCount: 0 },
    recentCommits: [
      { hash: "abc1234", date: new Date().toISOString(), author: "Alice", message: "Init" },
    ],
    commitsLast24h: 1,
    commitsLast7d: 3,
    daysSinceLastCommit: 0,
    branches: [
      { name: "main", lastCommitDate: new Date().toISOString(), isCurrent: true },
    ],
    worktrees: [
      { path: "/projects/test-repo", branch: "main", commit: "abc1234", isBare: false },
    ],
  },
  github: {
    pullRequests: [
      {
        number: 1,
        title: "Add feature",
        author: "alice",
        branch: "feature/x",
        createdAt: "2026-02-08T10:00:00Z",
        url: "https://github.com/org/repo/pull/1",
      },
    ],
    issues: [
      {
        number: 10,
        title: "Fix bug",
        labels: ["bug"],
        createdAt: "2026-02-07T10:00:00Z",
        url: "https://github.com/org/repo/issues/10",
      },
    ],
    ciStatus: "pass",
    remoteUrl: "https://github.com/org/repo.git",
  },
  ...overrides,
});

const mockScanResult = (repos: RepoData[] = [mockRepo()]): ScanResult => ({
  repos,
  scannedAt: new Date().toISOString(),
  scanDir: "/projects",
  totalRepos: repos.length,
  healthyCount: repos.filter((r) => !r.git.status.dirty && r.git.daysSinceLastCommit < 30).length,
  dirtyCount: repos.filter((r) => r.git.status.dirty).length,
  staleCount: repos.filter((r) => r.git.daysSinceLastCommit >= 30).length,
  totalOpenPRs: repos.reduce((s, r) => s + (r.github?.pullRequests.length ?? 0), 0),
  totalOpenIssues: repos.reduce((s, r) => s + (r.github?.issues.length ?? 0), 0),
});

describe("renderTable", () => {
  test("renders table with repos", () => {
    const result = mockScanResult();
    const output = renderTable(result, 30);
    expect(output).toContain("test-repo");
    expect(output).toContain("main");
    expect(output).toContain("1 clean");
  });

  test("renders dirty repos", () => {
    const dirty = mockRepo({
      git: {
        ...mockRepo().git,
        status: { branch: "dev", dirty: true, uncommittedCount: 3, untrackedCount: 1 },
      },
    });
    const result = mockScanResult([dirty]);
    const output = renderTable(result, 30);
    expect(output).toContain("dirty");
  });

  test("renders with no repos", () => {
    const result = mockScanResult([]);
    const output = renderTable(result, 30);
    expect(output).toContain("0 repos");
  });
});

describe("renderMarkdown", () => {
  test("generates valid markdown", () => {
    const result = mockScanResult();
    const md = renderMarkdown(result, 30);
    expect(md).toContain("# Morning Standup");
    expect(md).toContain("test-repo");
    expect(md).toContain("| Status | Repo |");
    expect(md).toContain("repo-pulse");
  });

  test("includes open PRs section", () => {
    const result = mockScanResult();
    const md = renderMarkdown(result, 30);
    expect(md).toContain("Open Pull Requests");
    expect(md).toContain("Add feature");
  });

  test("includes needs attention for dirty repos", () => {
    const dirty = mockRepo({
      git: {
        ...mockRepo().git,
        status: { branch: "dev", dirty: true, uncommittedCount: 5, untrackedCount: 0 },
      },
    });
    const result = mockScanResult([dirty]);
    const md = renderMarkdown(result, 30);
    expect(md).toContain("Needs Attention");
    expect(md).toContain("5");
  });
});

describe("renderDetail", () => {
  test("renders repo detail", () => {
    const repo = mockRepo();
    const output = renderDetail(repo, "42M");
    expect(output).toContain("test-repo");
    expect(output).toContain("main");
    expect(output).toContain("42M");
    expect(output).toContain("clean");
  });

  test("shows GitHub info when available", () => {
    const repo = mockRepo();
    const output = renderDetail(repo, "10M");
    expect(output).toContain("GitHub");
    expect(output).toContain("passing");
    expect(output).toContain("Add feature");
    expect(output).toContain("Fix bug");
  });

  test("handles dirty working tree", () => {
    const repo = mockRepo({
      git: {
        ...mockRepo().git,
        status: { branch: "dev", dirty: true, uncommittedCount: 7, untrackedCount: 2 },
      },
    });
    const output = renderDetail(repo, "5M");
    expect(output).toContain("7 uncommitted");
    expect(output).toContain("2");
  });
});
