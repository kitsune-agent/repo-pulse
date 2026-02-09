import type { PullRequest, Issue, CIStatus, GitHubInfo } from "./types.js";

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

let _ghAuthed: boolean | null = null;

export async function isGhAuthenticated(): Promise<boolean> {
  if (_ghAuthed !== null) return _ghAuthed;
  const result = await exec(["gh", "auth", "status"], ".");
  _ghAuthed = result.ok;
  return _ghAuthed;
}

export async function getGitHubRemote(
  repoPath: string,
): Promise<string | null> {
  const result = await exec(
    ["git", "remote", "get-url", "origin"],
    repoPath,
  );
  if (!result.ok || !result.stdout) return null;

  const url = result.stdout;
  // Check if it's a GitHub URL
  if (
    url.includes("github.com") ||
    url.includes("github.com:")
  ) {
    return url;
  }
  return null;
}

export async function getPullRequests(
  repoPath: string,
): Promise<PullRequest[]> {
  const result = await exec(
    [
      "gh",
      "pr",
      "list",
      "--state=open",
      "--json=number,title,author,headRefName,createdAt,url",
      "--limit=50",
    ],
    repoPath,
  );

  if (!result.ok || !result.stdout) return [];
  return parsePullRequests(result.stdout);
}

export function parsePullRequests(jsonOutput: string): PullRequest[] {
  try {
    const data = JSON.parse(jsonOutput);
    return data.map(
      (pr: {
        number: number;
        title: string;
        author: { login: string };
        headRefName: string;
        createdAt: string;
        url: string;
      }) => ({
        number: pr.number,
        title: pr.title,
        author: pr.author?.login || "unknown",
        branch: pr.headRefName,
        createdAt: pr.createdAt,
        url: pr.url,
      }),
    );
  } catch {
    return [];
  }
}

export async function getIssues(repoPath: string): Promise<Issue[]> {
  const result = await exec(
    [
      "gh",
      "issue",
      "list",
      "--state=open",
      "--json=number,title,labels,createdAt,url",
      "--limit=50",
    ],
    repoPath,
  );

  if (!result.ok || !result.stdout) return [];
  return parseIssues(result.stdout);
}

export function parseIssues(jsonOutput: string): Issue[] {
  try {
    const data = JSON.parse(jsonOutput);
    return data.map(
      (issue: {
        number: number;
        title: string;
        labels: { name: string }[];
        createdAt: string;
        url: string;
      }) => ({
        number: issue.number,
        title: issue.title,
        labels: issue.labels?.map((l: { name: string }) => l.name) || [],
        createdAt: issue.createdAt,
        url: issue.url,
      }),
    );
  } catch {
    return [];
  }
}

export async function getCIStatus(repoPath: string): Promise<CIStatus> {
  const result = await exec(
    [
      "gh",
      "run",
      "list",
      "--limit=1",
      "--json=status,conclusion",
    ],
    repoPath,
  );

  if (!result.ok || !result.stdout) return "none";
  return parseCIStatus(result.stdout);
}

export function parseCIStatus(jsonOutput: string): CIStatus {
  try {
    const data = JSON.parse(jsonOutput);
    if (!data || data.length === 0) return "none";

    const run = data[0];
    if (run.status === "in_progress" || run.status === "queued") return "pending";
    if (run.conclusion === "success") return "pass";
    if (run.conclusion === "failure") return "fail";
    return "none";
  } catch {
    return "none";
  }
}

export async function getGitHubInfo(
  repoPath: string,
  githubEnabled: boolean,
): Promise<GitHubInfo | null> {
  if (!githubEnabled) return null;

  const [authed, remoteUrl] = await Promise.all([
    isGhAuthenticated(),
    getGitHubRemote(repoPath),
  ]);

  if (!authed || !remoteUrl) return null;

  const [pullRequests, issues, ciStatus] = await Promise.all([
    getPullRequests(repoPath),
    getIssues(repoPath),
    getCIStatus(repoPath),
  ]);

  return {
    pullRequests,
    issues,
    ciStatus,
    remoteUrl,
  };
}
