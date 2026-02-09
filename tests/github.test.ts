import { describe, test, expect } from "bun:test";
import { parsePullRequests, parseIssues, parseCIStatus } from "../src/github.js";

describe("parsePullRequests", () => {
  test("parses valid JSON output", () => {
    const json = JSON.stringify([
      {
        number: 42,
        title: "Add feature X",
        author: { login: "alice" },
        headRefName: "feature/x",
        createdAt: "2026-02-08T10:00:00Z",
        url: "https://github.com/org/repo/pull/42",
      },
      {
        number: 43,
        title: "Fix bug Y",
        author: { login: "bob" },
        headRefName: "fix/y",
        createdAt: "2026-02-09T01:00:00Z",
        url: "https://github.com/org/repo/pull/43",
      },
    ]);

    const prs = parsePullRequests(json);
    expect(prs).toHaveLength(2);
    expect(prs[0].number).toBe(42);
    expect(prs[0].title).toBe("Add feature X");
    expect(prs[0].author).toBe("alice");
    expect(prs[0].branch).toBe("feature/x");
    expect(prs[1].number).toBe(43);
  });

  test("handles empty array", () => {
    expect(parsePullRequests("[]")).toHaveLength(0);
  });

  test("handles invalid JSON", () => {
    expect(parsePullRequests("not json")).toHaveLength(0);
  });

  test("handles missing author", () => {
    const json = JSON.stringify([
      {
        number: 1,
        title: "Test",
        author: null,
        headRefName: "test",
        createdAt: "2026-01-01T00:00:00Z",
        url: "https://github.com/org/repo/pull/1",
      },
    ]);

    const prs = parsePullRequests(json);
    expect(prs[0].author).toBe("unknown");
  });
});

describe("parseIssues", () => {
  test("parses valid JSON output", () => {
    const json = JSON.stringify([
      {
        number: 10,
        title: "Login broken",
        labels: [{ name: "bug" }, { name: "critical" }],
        createdAt: "2026-02-01T00:00:00Z",
        url: "https://github.com/org/repo/issues/10",
      },
      {
        number: 11,
        title: "Add dark mode",
        labels: [{ name: "enhancement" }],
        createdAt: "2026-02-05T00:00:00Z",
        url: "https://github.com/org/repo/issues/11",
      },
    ]);

    const issues = parseIssues(json);
    expect(issues).toHaveLength(2);
    expect(issues[0].number).toBe(10);
    expect(issues[0].title).toBe("Login broken");
    expect(issues[0].labels).toEqual(["bug", "critical"]);
    expect(issues[1].labels).toEqual(["enhancement"]);
  });

  test("handles empty labels", () => {
    const json = JSON.stringify([
      {
        number: 1,
        title: "No labels",
        labels: [],
        createdAt: "2026-01-01T00:00:00Z",
        url: "https://github.com/org/repo/issues/1",
      },
    ]);

    const issues = parseIssues(json);
    expect(issues[0].labels).toEqual([]);
  });

  test("handles invalid JSON", () => {
    expect(parseIssues("broken")).toHaveLength(0);
  });
});

describe("parseCIStatus", () => {
  test("returns pass for successful run", () => {
    const json = JSON.stringify([{ status: "completed", conclusion: "success" }]);
    expect(parseCIStatus(json)).toBe("pass");
  });

  test("returns fail for failed run", () => {
    const json = JSON.stringify([{ status: "completed", conclusion: "failure" }]);
    expect(parseCIStatus(json)).toBe("fail");
  });

  test("returns pending for in-progress run", () => {
    const json = JSON.stringify([{ status: "in_progress", conclusion: null }]);
    expect(parseCIStatus(json)).toBe("pending");
  });

  test("returns pending for queued run", () => {
    const json = JSON.stringify([{ status: "queued", conclusion: null }]);
    expect(parseCIStatus(json)).toBe("pending");
  });

  test("returns none for empty array", () => {
    expect(parseCIStatus("[]")).toBe("none");
  });

  test("returns none for invalid JSON", () => {
    expect(parseCIStatus("oops")).toBe("none");
  });

  test("returns none for empty string", () => {
    expect(parseCIStatus("")).toBe("none");
  });
});
