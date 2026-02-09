import { describe, test, expect } from "bun:test";
import { mergeConfig, getDefaultConfig, resolveDir } from "../src/config.js";
import { homedir } from "os";
import { join } from "path";

describe("getDefaultConfig", () => {
  test("returns default config with expected fields", () => {
    const config = getDefaultConfig();
    expect(config.scanDirs).toBeArrayOfSize(1);
    expect(config.scanDirs[0]).toBe(join(homedir(), "Desktop", "coding-projects"));
    expect(config.githubEnabled).toBe(true);
    expect(config.staleThresholdDays).toBe(30);
    expect(config.ignoreRepos).toEqual([]);
    expect(config.repoAliases).toEqual({});
  });

  test("returns a new object each time", () => {
    const a = getDefaultConfig();
    const b = getDefaultConfig();
    expect(a).not.toBe(b);
    expect(a).toEqual(b);
  });
});

describe("mergeConfig", () => {
  const defaults = getDefaultConfig();

  test("overrides scanDirs", () => {
    const result = mergeConfig(defaults, { scanDirs: ["/tmp/repos"] });
    expect(result.scanDirs).toEqual(["/tmp/repos"]);
  });

  test("overrides githubEnabled", () => {
    const result = mergeConfig(defaults, { githubEnabled: false });
    expect(result.githubEnabled).toBe(false);
  });

  test("overrides staleThresholdDays", () => {
    const result = mergeConfig(defaults, { staleThresholdDays: 14 });
    expect(result.staleThresholdDays).toBe(14);
  });

  test("overrides ignoreRepos", () => {
    const result = mergeConfig(defaults, { ignoreRepos: ["old-project"] });
    expect(result.ignoreRepos).toEqual(["old-project"]);
  });

  test("merges repoAliases", () => {
    const withDefaults = { ...defaults, repoAliases: { foo: "Foo App" } };
    const result = mergeConfig(withDefaults, { repoAliases: { bar: "Bar App" } });
    expect(result.repoAliases).toEqual({ foo: "Foo App", bar: "Bar App" });
  });

  test("preserves defaults when no overrides given", () => {
    const result = mergeConfig(defaults, {});
    expect(result).toEqual(defaults);
  });
});

describe("resolveDir", () => {
  test("resolves ~ to home directory", () => {
    const result = resolveDir("~/projects");
    expect(result).toBe(join(homedir(), "projects"));
  });

  test("passes absolute paths through", () => {
    const result = resolveDir("/tmp/repos");
    expect(result).toBe("/tmp/repos");
  });

  test("passes relative paths through", () => {
    const result = resolveDir("repos");
    expect(result).toBe("repos");
  });
});
