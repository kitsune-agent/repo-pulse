import type {
  GitStatus,
  CommitInfo,
  BranchInfo,
  WorktreeInfo,
  GitRepoInfo,
} from "./types.js";

async function exec(
  cmd: string[],
  cwd: string,
): Promise<{ stdout: string; ok: boolean }> {
  try {
    const proc = Bun.spawn(cmd, {
      cwd,
      stdout: "pipe",
      stderr: "pipe",
    });
    const stdout = await new Response(proc.stdout).text();
    const exitCode = await proc.exited;
    return { stdout: stdout.trim(), ok: exitCode === 0 };
  } catch {
    return { stdout: "", ok: false };
  }
}

export async function isGitRepo(path: string): Promise<boolean> {
  const result = await exec(
    ["git", "rev-parse", "--is-inside-work-tree"],
    path,
  );
  return result.ok && result.stdout === "true";
}

export async function getGitStatus(repoPath: string): Promise<GitStatus> {
  const [branchResult, statusResult] = await Promise.all([
    exec(["git", "branch", "--show-current"], repoPath),
    exec(["git", "status", "--porcelain"], repoPath),
  ]);

  const branch = branchResult.stdout || "HEAD (detached)";
  const lines = statusResult.stdout
    ? statusResult.stdout.split("\n").filter(Boolean)
    : [];
  const untrackedCount = lines.filter((l) => l.startsWith("??")).length;
  const uncommittedCount = lines.length;

  return {
    branch,
    dirty: uncommittedCount > 0,
    uncommittedCount,
    untrackedCount,
  };
}

export async function getRecentCommits(
  repoPath: string,
  count: number = 10,
): Promise<CommitInfo[]> {
  const result = await exec(
    [
      "git",
      "log",
      `-${count}`,
      "--format=%H|%aI|%an|%s",
      "--no-merges",
    ],
    repoPath,
  );

  if (!result.ok || !result.stdout) return [];
  return parseCommitLog(result.stdout);
}

export function parseCommitLog(output: string): CommitInfo[] {
  return output
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash, date, author, ...messageParts] = line.split("|");
      return {
        hash: hash || "",
        date: date || "",
        author: author || "",
        message: messageParts.join("|"),
      };
    });
}

export function countCommitsSince(commits: CommitInfo[], days: number): number {
  const since = new Date();
  since.setDate(since.getDate() - days);
  return commits.filter((c) => new Date(c.date) >= since).length;
}

export function daysSinceLastCommit(commits: CommitInfo[]): number {
  if (commits.length === 0) return Infinity;
  const latest = new Date(commits[0].date);
  const now = new Date();
  return Math.floor((now.getTime() - latest.getTime()) / (1000 * 60 * 60 * 24));
}

export async function getBranches(repoPath: string): Promise<BranchInfo[]> {
  const result = await exec(
    [
      "git",
      "branch",
      "-a",
      "--format=%(refname:short)|%(committerdate:iso-strict)|%(HEAD)",
    ],
    repoPath,
  );

  if (!result.ok || !result.stdout) return [];
  return parseBranches(result.stdout);
}

export function parseBranches(output: string): BranchInfo[] {
  return output
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, lastCommitDate, head] = line.split("|");
      return {
        name: name?.trim() || "",
        lastCommitDate: lastCommitDate?.trim() || "",
        isCurrent: head?.trim() === "*",
      };
    })
    .filter((b) => !b.name.startsWith("origin/HEAD"));
}

export async function getWorktrees(repoPath: string): Promise<WorktreeInfo[]> {
  const result = await exec(["git", "worktree", "list", "--porcelain"], repoPath);
  if (!result.ok || !result.stdout) return [];
  return parseWorktrees(result.stdout);
}

export function parseWorktrees(output: string): WorktreeInfo[] {
  const worktrees: WorktreeInfo[] = [];
  const entries = output.split("\n\n").filter(Boolean);

  for (const entry of entries) {
    const lines = entry.split("\n").filter(Boolean);
    const worktree: Partial<WorktreeInfo> = { isBare: false };

    for (const line of lines) {
      if (line.startsWith("worktree ")) {
        worktree.path = line.slice("worktree ".length);
      } else if (line.startsWith("HEAD ")) {
        worktree.commit = line.slice("HEAD ".length);
      } else if (line.startsWith("branch ")) {
        worktree.branch = line.slice("branch ".length).replace("refs/heads/", "");
      } else if (line === "bare") {
        worktree.isBare = true;
      } else if (line === "detached") {
        worktree.branch = "HEAD (detached)";
      }
    }

    if (worktree.path) {
      worktrees.push({
        path: worktree.path,
        branch: worktree.branch || "unknown",
        commit: worktree.commit || "",
        isBare: worktree.isBare || false,
      });
    }
  }

  return worktrees;
}

export async function getGitRepoInfo(repoPath: string): Promise<GitRepoInfo> {
  const [status, commits, branches, worktrees] = await Promise.all([
    getGitStatus(repoPath),
    getRecentCommits(repoPath, 50),
    getBranches(repoPath),
    getWorktrees(repoPath),
  ]);

  return {
    status,
    recentCommits: commits.slice(0, 10),
    commitsLast24h: countCommitsSince(commits, 1),
    commitsLast7d: countCommitsSince(commits, 7),
    daysSinceLastCommit: daysSinceLastCommit(commits),
    branches,
    worktrees,
  };
}

export async function getDiskUsage(repoPath: string): Promise<string> {
  const result = await exec(["du", "-sh", repoPath], repoPath);
  if (!result.ok) return "unknown";
  return result.stdout.split("\t")[0] || "unknown";
}
