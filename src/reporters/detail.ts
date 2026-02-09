import chalk from "chalk";
import type { RepoData } from "../types.js";

function formatDate(iso: string): string {
  if (!iso) return "unknown";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function relativeTime(iso: string): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return "today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

export function renderDetail(repo: RepoData, diskUsage: string): string {
  const lines: string[] = [];
  const { git, github } = repo;

  lines.push("");
  lines.push(chalk.bold(`  ${repo.displayName}`) + chalk.gray(` — ${repo.path}`));
  lines.push("");

  // Git status
  lines.push(chalk.bold.underline("  Git Status"));
  lines.push(`  Branch: ${chalk.cyan(git.status.branch)}`);
  lines.push(`  Working tree: ${git.status.dirty ? chalk.yellow(`${git.status.uncommittedCount} uncommitted changes`) : chalk.green("clean")}`);
  if (git.status.untrackedCount > 0) {
    lines.push(`  Untracked files: ${chalk.yellow(String(git.status.untrackedCount))}`);
  }
  lines.push(`  Commits (24h / 7d): ${git.commitsLast24h} / ${git.commitsLast7d}`);
  lines.push(`  Last commit: ${relativeTime(git.recentCommits[0]?.date)}`);
  lines.push(`  Disk usage: ${diskUsage}`);
  lines.push("");

  // Branches
  lines.push(chalk.bold.underline("  Branches") + chalk.gray(` (${git.branches.length})`));
  const localBranches = git.branches.filter((b) => !b.name.startsWith("origin/"));
  for (const branch of localBranches.slice(0, 15)) {
    const marker = branch.isCurrent ? chalk.green("* ") : "  ";
    const age = relativeTime(branch.lastCommitDate);
    lines.push(`  ${marker}${branch.name}${age ? chalk.gray(` — ${age}`) : ""}`);
  }
  if (localBranches.length > 15) {
    lines.push(chalk.gray(`  … and ${localBranches.length - 15} more`));
  }
  lines.push("");

  // Recent commits
  lines.push(chalk.bold.underline("  Recent Commits"));
  for (const commit of git.recentCommits.slice(0, 8)) {
    const hash = chalk.yellow(commit.hash.slice(0, 7));
    const date = chalk.gray(formatDate(commit.date));
    lines.push(`  ${hash} ${commit.message} ${date}`);
  }
  lines.push("");

  // Worktrees
  if (git.worktrees.length > 1) {
    lines.push(chalk.bold.underline("  Worktrees") + chalk.gray(` (${git.worktrees.length})`));
    for (const wt of git.worktrees) {
      const label = wt.isBare ? chalk.gray("(bare)") : chalk.cyan(wt.branch);
      lines.push(`  ${label} → ${wt.path}`);
    }
    lines.push("");
  }

  // GitHub info
  if (github) {
    lines.push(chalk.bold.underline("  GitHub"));
    lines.push(`  Remote: ${chalk.gray(github.remoteUrl)}`);

    const ciLabel =
      github.ciStatus === "pass" ? chalk.green("✅ passing") :
      github.ciStatus === "fail" ? chalk.red("❌ failing") :
      github.ciStatus === "pending" ? chalk.yellow("⏳ running") :
      chalk.gray("no CI");
    lines.push(`  CI: ${ciLabel}`);
    lines.push("");

    if (github.pullRequests.length > 0) {
      lines.push(chalk.bold("  Open Pull Requests") + chalk.gray(` (${github.pullRequests.length})`));
      for (const pr of github.pullRequests) {
        lines.push(`  ${chalk.cyan(`#${pr.number}`)} ${pr.title} ${chalk.gray(`by ${pr.author}`)}`);
      }
      lines.push("");
    }

    if (github.issues.length > 0) {
      lines.push(chalk.bold("  Open Issues") + chalk.gray(` (${github.issues.length})`));
      for (const issue of github.issues) {
        const labels = issue.labels.length > 0 ? chalk.gray(` [${issue.labels.join(", ")}]`) : "";
        lines.push(`  ${chalk.yellow(`#${issue.number}`)} ${issue.title}${labels}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n");
}
