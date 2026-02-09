import { readdirSync, statSync } from "fs";
import { join, basename } from "path";
import { isGitRepo, getGitRepoInfo } from "./git.js";
import { getGitHubInfo } from "./github.js";
import type { RepoConfig, RepoData, ScanResult } from "./types.js";

export function discoverDirectories(scanDir: string): string[] {
  try {
    const entries = readdirSync(scanDir);
    return entries
      .map((entry) => join(scanDir, entry))
      .filter((fullPath) => {
        try {
          return statSync(fullPath).isDirectory();
        } catch {
          return false;
        }
      });
  } catch {
    return [];
  }
}

export function filterIgnored(
  dirs: string[],
  ignoreRepos: string[],
): string[] {
  if (ignoreRepos.length === 0) return dirs;
  const ignoreSet = new Set(ignoreRepos);
  return dirs.filter((dir) => !ignoreSet.has(basename(dir)));
}

export async function scanRepo(
  repoPath: string,
  config: RepoConfig,
): Promise<RepoData | null> {
  const isRepo = await isGitRepo(repoPath);
  if (!isRepo) return null;

  const name = basename(repoPath);
  const [git, github] = await Promise.all([
    getGitRepoInfo(repoPath),
    getGitHubInfo(repoPath, config.githubEnabled),
  ]);

  return {
    name,
    displayName: config.repoAliases[name] || name,
    path: repoPath,
    git,
    github,
  };
}

export async function scanDirectory(
  scanDir: string,
  config: RepoConfig,
): Promise<ScanResult> {
  const allDirs = discoverDirectories(scanDir);
  const dirs = filterIgnored(allDirs, config.ignoreRepos);

  const results = await Promise.all(
    dirs.map((dir) => scanRepo(dir, config)),
  );

  const repos = results.filter((r): r is RepoData => r !== null);

  // Sort: dirty first, then stale, then alphabetical
  repos.sort((a, b) => {
    if (a.git.status.dirty && !b.git.status.dirty) return -1;
    if (!a.git.status.dirty && b.git.status.dirty) return 1;
    const aStale = a.git.daysSinceLastCommit >= config.staleThresholdDays;
    const bStale = b.git.daysSinceLastCommit >= config.staleThresholdDays;
    if (aStale && !bStale) return -1;
    if (!aStale && bStale) return 1;
    return a.displayName.localeCompare(b.displayName);
  });

  const staleCount = repos.filter(
    (r) => r.git.daysSinceLastCommit >= config.staleThresholdDays,
  ).length;
  const dirtyCount = repos.filter((r) => r.git.status.dirty).length;
  const healthyCount = repos.length - staleCount - dirtyCount;
  const totalOpenPRs = repos.reduce(
    (sum, r) => sum + (r.github?.pullRequests.length || 0),
    0,
  );
  const totalOpenIssues = repos.reduce(
    (sum, r) => sum + (r.github?.issues.length || 0),
    0,
  );

  return {
    repos,
    scannedAt: new Date().toISOString(),
    scanDir,
    totalRepos: repos.length,
    healthyCount,
    dirtyCount,
    staleCount,
    totalOpenPRs,
    totalOpenIssues,
  };
}
