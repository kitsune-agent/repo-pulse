import { describe, test, expect } from "bun:test";
import { discoverDirectories, filterIgnored } from "../src/scanner.js";
import { mkdtempSync, mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

describe("discoverDirectories", () => {
  test("finds subdirectories in a directory", () => {
    const tmp = mkdtempSync(join(tmpdir(), "rp-test-"));
    mkdirSync(join(tmp, "repo-a"));
    mkdirSync(join(tmp, "repo-b"));
    writeFileSync(join(tmp, "not-a-dir.txt"), "hello");

    const dirs = discoverDirectories(tmp);
    expect(dirs).toHaveLength(2);
    expect(dirs.some((d) => d.endsWith("repo-a"))).toBe(true);
    expect(dirs.some((d) => d.endsWith("repo-b"))).toBe(true);
  });

  test("returns empty array for non-existent directory", () => {
    expect(discoverDirectories("/non/existent/path")).toHaveLength(0);
  });

  test("returns empty array for empty directory", () => {
    const tmp = mkdtempSync(join(tmpdir(), "rp-test-empty-"));
    expect(discoverDirectories(tmp)).toHaveLength(0);
  });
});

describe("filterIgnored", () => {
  const dirs = [
    "/projects/8count",
    "/projects/opm",
    "/projects/old-project",
    "/projects/test-repo",
  ];

  test("filters out ignored repos by basename", () => {
    const result = filterIgnored(dirs, ["old-project", "test-repo"]);
    expect(result).toHaveLength(2);
    expect(result.some((d) => d.endsWith("8count"))).toBe(true);
    expect(result.some((d) => d.endsWith("opm"))).toBe(true);
  });

  test("returns all dirs when no ignores", () => {
    const result = filterIgnored(dirs, []);
    expect(result).toHaveLength(4);
  });

  test("handles non-matching ignores", () => {
    const result = filterIgnored(dirs, ["nonexistent"]);
    expect(result).toHaveLength(4);
  });
});
