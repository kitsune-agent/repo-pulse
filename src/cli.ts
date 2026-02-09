#!/usr/bin/env bun
import { Command } from "commander";
import chalk from "chalk";
import { loadConfig, resolveDir, getDefaultConfig } from "./config.js";
import { scanDirectory } from "./scanner.js";
import { getGitRepoInfo, getWorktrees, getDiskUsage, isGitRepo } from "./git.js";
import { getGitHubInfo } from "./github.js";
import { renderTable } from "./reporters/table.js";
import { renderDetail } from "./reporters/detail.js";
import { renderMarkdown } from "./reporters/markdown.js";
import type { RepoData } from "./types.js";
import { readdirSync, statSync } from "fs";
import { join, basename, resolve } from "path";

const program = new Command();

program
  .name("repo-pulse")
  .description("Multi-repo health and activity CLI — your morning standup for code")
  .version("1.0.0");

program
  .command("scan")
  .description("Scan repos and show health overview")
  .argument("[dir]", "Directory to scan", "~/Desktop/coding-projects")
  .action(async (dir: string) => {
    const scanDir = resolveDir(dir);
    const config = loadConfig(scanDir);
    console.log(chalk.gray(`  Scanning ${scanDir}…`));
    const result = await scanDirectory(scanDir, config);
    console.log(renderTable(result, config.staleThresholdDays));
  });

program
  .command("detail")
  .description("Show detailed info for a single repo")
  .argument("<repo>", "Repo name or path")
  .action(async (repo: string) => {
    const repoPath = resolveRepoPath(repo);
    if (!repoPath) {
      console.error(chalk.red(`  Could not find repo: ${repo}`));
      process.exit(1);
    }

    const config = loadConfig();
    const name = basename(repoPath);
    const [git, github, diskUsage] = await Promise.all([
      getGitRepoInfo(repoPath),
      getGitHubInfo(repoPath, config.githubEnabled),
      getDiskUsage(repoPath),
    ]);

    const data: RepoData = {
      name,
      displayName: config.repoAliases[name] || name,
      path: repoPath,
      git,
      github,
    };

    console.log(renderDetail(data, diskUsage));
  });

program
  .command("worktrees")
  .description("Show all git worktrees across repos")
  .argument("[dir]", "Directory to scan", "~/Desktop/coding-projects")
  .action(async (dir: string) => {
    const scanDir = resolveDir(dir);
    const config = loadConfig(scanDir);
    const dirs = discoverGitDirs(scanDir, config.ignoreRepos);

    let totalWorktrees = 0;
    for (const repoDir of dirs) {
      const worktrees = await getWorktrees(repoDir);
      if (worktrees.length > 1) {
        console.log(chalk.bold(`\n  ${basename(repoDir)}`));
        for (const wt of worktrees) {
          const label = wt.isBare ? chalk.gray("(bare)") : chalk.cyan(wt.branch);
          console.log(`    ${label} → ${wt.path}`);
          totalWorktrees++;
        }
      }
    }

    if (totalWorktrees === 0) {
      console.log(chalk.gray("\n  No active worktrees found.\n"));
    } else {
      console.log(chalk.gray(`\n  ${totalWorktrees} worktrees across repos.\n`));
    }
  });

program
  .command("stale")
  .description("Show repos with no recent activity")
  .argument("[dir]", "Directory to scan", "~/Desktop/coding-projects")
  .option("-d, --days <days>", "Stale threshold in days")
  .action(async (dir: string, opts: { days?: string }) => {
    const scanDir = resolveDir(dir);
    const config = loadConfig(scanDir);
    const threshold = opts.days ? parseInt(opts.days, 10) : config.staleThresholdDays;
    const result = await scanDirectory(scanDir, config);

    const stale = result.repos.filter((r) => r.git.daysSinceLastCommit >= threshold);
    if (stale.length === 0) {
      console.log(chalk.green(`\n  No stale repos (threshold: ${threshold} days).\n`));
      return;
    }

    console.log(chalk.bold(`\n  ${stale.length} stale repos (>${threshold} days inactive):\n`));
    for (const repo of stale) {
      const days = repo.git.daysSinceLastCommit === Infinity ? "never committed" : `${repo.git.daysSinceLastCommit}d`;
      console.log(`  ${chalk.gray("💤")} ${repo.displayName} — last activity: ${chalk.yellow(days)}`);
    }
    console.log("");
  });

program
  .command("report")
  .description("Generate a markdown standup report")
  .argument("[dir]", "Directory to scan", "~/Desktop/coding-projects")
  .action(async (dir: string) => {
    const scanDir = resolveDir(dir);
    const config = loadConfig(scanDir);
    const result = await scanDirectory(scanDir, config);
    console.log(renderMarkdown(result, config.staleThresholdDays));
  });

program
  .command("config")
  .description("Show current config")
  .action(() => {
    const config = loadConfig();
    console.log(chalk.bold("\n  Current config:\n"));
    console.log(`  ${JSON.stringify(config, null, 2).split("\n").join("\n  ")}`);
    console.log("");
  });

program.parse();

// Helpers

function resolveRepoPath(input: string): string | null {
  // If it's an absolute path or starts with ~ or ., resolve it directly
  if (input.startsWith("/") || input.startsWith("~") || input.startsWith(".")) {
    const resolved = resolveDir(input);
    return isGitRepoSync(resolved) ? resolved : null;
  }

  // Otherwise, search in default scan dirs
  const config = loadConfig();
  for (const scanDir of config.scanDirs) {
    const candidate = join(resolveDir(scanDir), input);
    if (isGitRepoSync(candidate)) return candidate;
  }
  return null;
}

function isGitRepoSync(path: string): boolean {
  try {
    statSync(join(path, ".git"));
    return true;
  } catch {
    return false;
  }
}

function discoverGitDirs(scanDir: string, ignoreRepos: string[]): string[] {
  const ignoreSet = new Set(ignoreRepos);
  try {
    return readdirSync(scanDir)
      .filter((name) => !ignoreSet.has(name))
      .map((name) => join(scanDir, name))
      .filter((fullPath) => {
        try {
          return statSync(fullPath).isDirectory() && isGitRepoSync(fullPath);
        } catch {
          return false;
        }
      });
  } catch {
    return [];
  }
}
