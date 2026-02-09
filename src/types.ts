export interface RepoConfig {
  scanDirs: string[];
  githubEnabled: boolean;
  staleThresholdDays: number;
  ignoreRepos: string[];
  repoAliases: Record<string, string>;
}

export interface GitStatus {
  branch: string;
  dirty: boolean;
  uncommittedCount: number;
  untrackedCount: number;
}

export interface CommitInfo {
  hash: string;
  date: string;
  author: string;
  message: string;
}

export interface BranchInfo {
  name: string;
  lastCommitDate: string;
  isCurrent: boolean;
}

export interface WorktreeInfo {
  path: string;
  branch: string;
  commit: string;
  isBare: boolean;
}

export interface GitRepoInfo {
  status: GitStatus;
  recentCommits: CommitInfo[];
  commitsLast24h: number;
  commitsLast7d: number;
  daysSinceLastCommit: number;
  branches: BranchInfo[];
  worktrees: WorktreeInfo[];
}

export interface PullRequest {
  number: number;
  title: string;
  author: string;
  branch: string;
  createdAt: string;
  url: string;
}

export interface Issue {
  number: number;
  title: string;
  labels: string[];
  createdAt: string;
  url: string;
}

export type CIStatus = "pass" | "fail" | "pending" | "none";

export interface GitHubInfo {
  pullRequests: PullRequest[];
  issues: Issue[];
  ciStatus: CIStatus;
  remoteUrl: string;
}

export interface RepoData {
  name: string;
  displayName: string;
  path: string;
  git: GitRepoInfo;
  github: GitHubInfo | null;
}

export interface ScanResult {
  repos: RepoData[];
  scannedAt: string;
  scanDir: string;
  totalRepos: number;
  healthyCount: number;
  dirtyCount: number;
  staleCount: number;
  totalOpenPRs: number;
  totalOpenIssues: number;
}
