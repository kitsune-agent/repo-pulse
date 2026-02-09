import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { homedir } from "os";
import type { RepoConfig } from "./types.js";

const DEFAULT_CONFIG: RepoConfig = {
  scanDirs: [join(homedir(), "Desktop", "coding-projects")],
  githubEnabled: true,
  staleThresholdDays: 30,
  ignoreRepos: [],
  repoAliases: {},
};

export function loadConfig(scanDir?: string): RepoConfig {
  const config = { ...DEFAULT_CONFIG };

  // Try loading from scan directory first, then home directory
  const configPaths = [
    scanDir ? join(scanDir, ".repo-pulse.json") : null,
    join(homedir(), ".repo-pulse.json"),
  ].filter(Boolean) as string[];

  for (const configPath of configPaths) {
    if (existsSync(configPath)) {
      try {
        const raw = readFileSync(configPath, "utf-8");
        const fileConfig = JSON.parse(raw);
        return mergeConfig(config, fileConfig);
      } catch {
        // Ignore malformed config files
      }
    }
  }

  return config;
}

export function mergeConfig(
  defaults: RepoConfig,
  overrides: Partial<RepoConfig>,
): RepoConfig {
  return {
    scanDirs: overrides.scanDirs ?? defaults.scanDirs,
    githubEnabled: overrides.githubEnabled ?? defaults.githubEnabled,
    staleThresholdDays:
      overrides.staleThresholdDays ?? defaults.staleThresholdDays,
    ignoreRepos: overrides.ignoreRepos ?? defaults.ignoreRepos,
    repoAliases: { ...defaults.repoAliases, ...overrides.repoAliases },
  };
}

export function getDefaultConfig(): RepoConfig {
  return { ...DEFAULT_CONFIG };
}

export function resolveDir(dir: string): string {
  if (dir.startsWith("~")) {
    return join(homedir(), dir.slice(1));
  }
  return dir;
}
