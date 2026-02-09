import chalk from "chalk";
import Table from "cli-table3";
import type { RepoData, ScanResult, CIStatus } from "../types.js";

function statusIcon(repo: RepoData, staleThresholdDays: number): string {
  if (repo.git.status.dirty) return chalk.yellow("⚠️  dirty");
  if (repo.git.daysSinceLastCommit >= staleThresholdDays) return chalk.gray("💤 stale");
  return chalk.green("✅ clean");
}

function ciIcon(status: CIStatus): string {
  switch (status) {
    case "pass": return chalk.green("✅ pass");
    case "fail": return chalk.red("❌ fail");
    case "pending": return chalk.yellow("⏳ running");
    case "none": return chalk.gray("—");
  }
}

function truncate(str: string, max: number): string {
  return str.length > max ? str.slice(0, max - 1) + "…" : str;
}

export function renderTable(result: ScanResult, staleThresholdDays: number): string {
  const table = new Table({
    head: [
      chalk.bold("Repo"),
      chalk.bold("Branch"),
      chalk.bold("Status"),
      chalk.bold("Commits (24h/7d)"),
      chalk.bold("PRs"),
      chalk.bold("Issues"),
      chalk.bold("CI"),
    ],
    style: { head: [], border: [] },
    colWidths: [22, 20, 14, 18, 6, 8, 12],
    wordWrap: true,
  });

  for (const repo of result.repos) {
    const prCount = repo.github?.pullRequests.length ?? 0;
    const issueCount = repo.github?.issues.length ?? 0;

    table.push([
      truncate(repo.displayName, 20),
      truncate(repo.git.status.branch, 18),
      statusIcon(repo, staleThresholdDays),
      `${repo.git.commitsLast24h} / ${repo.git.commitsLast7d}`,
      prCount > 0 ? chalk.cyan(String(prCount)) : chalk.gray("0"),
      issueCount > 0 ? chalk.yellow(String(issueCount)) : chalk.gray("0"),
      ciIcon(repo.github?.ciStatus ?? "none"),
    ]);
  }

  const lines: string[] = [];
  lines.push("");
  lines.push(chalk.bold(`  repo-pulse — ${result.totalRepos} repos in ${result.scanDir}`));
  lines.push("");
  lines.push(table.toString());
  lines.push("");

  const summaryParts = [
    chalk.green(`${result.healthyCount} clean`),
    chalk.yellow(`${result.dirtyCount} dirty`),
    chalk.gray(`${result.staleCount} stale`),
  ];
  if (result.totalOpenPRs > 0) {
    summaryParts.push(chalk.cyan(`${result.totalOpenPRs} open PRs`));
  }
  if (result.totalOpenIssues > 0) {
    summaryParts.push(chalk.yellow(`${result.totalOpenIssues} open issues`));
  }
  lines.push(`  ${summaryParts.join("  ·  ")}`);
  lines.push("");

  return lines.join("\n");
}
