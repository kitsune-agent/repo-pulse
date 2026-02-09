import { describe, test, expect } from "bun:test";
import {
  parseCommitLog,
  parseBranches,
  parseWorktrees,
  countCommitsSince,
  daysSinceLastCommit,
} from "../src/git.js";
import type { CommitInfo } from "../src/types.js";

describe("parseCommitLog", () => {
  test("parses standard git log output", () => {
    const output = [
      "abc1234|2026-02-09T01:00:00+00:00|Alice|Fix login bug",
      "def5678|2026-02-08T12:00:00+00:00|Bob|Add feature",
    ].join("\n");

    const commits = parseCommitLog(output);
    expect(commits).toHaveLength(2);
    expect(commits[0].hash).toBe("abc1234");
    expect(commits[0].date).toBe("2026-02-09T01:00:00+00:00");
    expect(commits[0].author).toBe("Alice");
    expect(commits[0].message).toBe("Fix login bug");
    expect(commits[1].hash).toBe("def5678");
    expect(commits[1].author).toBe("Bob");
  });

  test("handles empty output", () => {
    expect(parseCommitLog("")).toHaveLength(0);
  });

  test("handles message with pipe characters", () => {
    const output = "abc1234|2026-02-09T01:00:00+00:00|Alice|Fix|thing|here";
    const commits = parseCommitLog(output);
    expect(commits[0].message).toBe("Fix|thing|here");
  });
});

describe("parseBranches", () => {
  test("parses branch output", () => {
    const output = [
      "main|2026-02-09T01:00:00+00:00|*",
      "feature/login|2026-02-07T12:00:00+00:00|",
      "origin/main|2026-02-09T01:00:00+00:00|",
    ].join("\n");

    const branches = parseBranches(output);
    expect(branches).toHaveLength(3);
    expect(branches[0].name).toBe("main");
    expect(branches[0].isCurrent).toBe(true);
    expect(branches[1].name).toBe("feature/login");
    expect(branches[1].isCurrent).toBe(false);
  });

  test("filters out origin/HEAD", () => {
    const output = [
      "main|2026-02-09T01:00:00+00:00|*",
      "origin/HEAD|2026-02-09T01:00:00+00:00|",
    ].join("\n");

    const branches = parseBranches(output);
    expect(branches).toHaveLength(1);
    expect(branches[0].name).toBe("main");
  });

  test("handles empty output", () => {
    expect(parseBranches("")).toHaveLength(0);
  });
});

describe("parseWorktrees", () => {
  test("parses porcelain worktree output", () => {
    const output = [
      "worktree /Users/dev/project",
      "HEAD abc1234def5678",
      "branch refs/heads/main",
      "",
      "worktree /Users/dev/project-wt-fix",
      "HEAD def5678abc1234",
      "branch refs/heads/fix/bug",
      "",
    ].join("\n");

    const worktrees = parseWorktrees(output);
    expect(worktrees).toHaveLength(2);
    expect(worktrees[0].path).toBe("/Users/dev/project");
    expect(worktrees[0].branch).toBe("main");
    expect(worktrees[0].commit).toBe("abc1234def5678");
    expect(worktrees[0].isBare).toBe(false);
    expect(worktrees[1].branch).toBe("fix/bug");
  });

  test("handles bare worktree", () => {
    const output = [
      "worktree /Users/dev/project.git",
      "bare",
      "",
    ].join("\n");

    const worktrees = parseWorktrees(output);
    expect(worktrees).toHaveLength(1);
    expect(worktrees[0].isBare).toBe(true);
  });

  test("handles detached HEAD", () => {
    const output = [
      "worktree /Users/dev/project",
      "HEAD abc1234",
      "detached",
      "",
    ].join("\n");

    const worktrees = parseWorktrees(output);
    expect(worktrees[0].branch).toBe("HEAD (detached)");
  });

  test("handles empty output", () => {
    expect(parseWorktrees("")).toHaveLength(0);
  });
});

describe("countCommitsSince", () => {
  const now = new Date();
  const hoursAgo = (h: number) =>
    new Date(now.getTime() - h * 60 * 60 * 1000).toISOString();

  const commits: CommitInfo[] = [
    { hash: "a", date: hoursAgo(2), author: "Alice", message: "Recent" },
    { hash: "b", date: hoursAgo(12), author: "Bob", message: "Today" },
    { hash: "c", date: hoursAgo(48), author: "Carol", message: "2 days ago" },
    { hash: "d", date: hoursAgo(200), author: "Dan", message: "Old" },
  ];

  test("counts commits in last 1 day", () => {
    expect(countCommitsSince(commits, 1)).toBe(2);
  });

  test("counts commits in last 7 days", () => {
    expect(countCommitsSince(commits, 7)).toBe(3);
  });

  test("counts all commits with large window", () => {
    expect(countCommitsSince(commits, 365)).toBe(4);
  });

  test("returns 0 for empty array", () => {
    expect(countCommitsSince([], 7)).toBe(0);
  });
});

describe("daysSinceLastCommit", () => {
  test("returns 0 for today's commit", () => {
    const commits: CommitInfo[] = [
      { hash: "a", date: new Date().toISOString(), author: "Alice", message: "Now" },
    ];
    expect(daysSinceLastCommit(commits)).toBe(0);
  });

  test("returns Infinity for empty commits", () => {
    expect(daysSinceLastCommit([])).toBe(Infinity);
  });

  test("calculates days correctly", () => {
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    const commits: CommitInfo[] = [
      { hash: "a", date: threeDaysAgo.toISOString(), author: "Alice", message: "Old" },
    ];
    expect(daysSinceLastCommit(commits)).toBe(3);
  });
});
