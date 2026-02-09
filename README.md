# repo-pulse

> Multi-repo health and activity CLI — your morning standup for code.

`repo-pulse` scans a directory of git repositories and produces a unified health dashboard. One command gives you the status of every repo: clean/dirty, recent commits, open PRs, CI status, worktrees, and stale detection.

Built for developers juggling multiple projects who want a single glanceable overview instead of `cd`-ing between 10 repos.

## Features

- 📊 **Unified overview** — scan all repos in a directory with one command
- 🔀 **Git status** — branch, uncommitted changes, recent commit activity
- 🐙 **GitHub integration** — open PRs, issues, CI status (via `gh` CLI)
- 💤 **Stale detection** — flag repos with no commits in 30+ days
- 🌳 **Worktree awareness** — list all active git worktrees across repos
- 📝 **Markdown reports** — generate standup-style reports for daily briefings
- ⚡ **Fast** — parallel scanning, typically <5s for 10 repos

## Installation

```bash
# Clone and link
git clone https://github.com/kitsune-agent/repo-pulse.git
cd repo-pulse
bun install
bun link

# Or run directly
bun run src/cli.ts scan ~/Desktop/coding-projects
```

Requires:
- [Bun](https://bun.sh) runtime
- `git` CLI
- `gh` CLI (optional, for GitHub features — install: `brew install gh`)

## Usage

### `repo-pulse scan [directory]`

Scan all repos and show a health overview table.

```
$ repo-pulse scan ~/Desktop/coding-projects

  Scanning ~/Desktop/coding-projects…

  repo-pulse — 10 repos in /Users/dev/Desktop/coding-projects

┌──────────────────┬──────────────────┬──────────────┬──────────────────┬──────┬────────┬────────────┐
│ Repo             │ Branch           │ Status       │ Commits (24h/7d) │ PRs  │ Issues │ CI         │
├──────────────────┼──────────────────┼──────────────┼──────────────────┼──────┼────────┼────────────┤
│ 8count           │ main             │ ✅ clean     │ 2 / 8            │ 3    │ 5      │ ✅ pass    │
│ compound-ralph   │ feat/budget      │ ⚠️  dirty    │ 1 / 4            │ 2    │ 1      │ ❌ fail    │
│ opm              │ main             │ 💤 stale     │ 0 / 0            │ 0    │ 2      │ —          │
│ vault-mind       │ main             │ ✅ clean     │ 5 / 12           │ 1    │ 0      │ ✅ pass    │
└──────────────────┴──────────────────┴──────────────┴──────────────────┴──────┴────────┴────────────┘

  8 clean  ·  1 dirty  ·  1 stale  ·  6 open PRs  ·  8 open issues
```

### `repo-pulse detail <repo>`

Detailed view of a single repository.

```
$ repo-pulse detail 8count

  8count — /Users/dev/Desktop/coding-projects/8count

  Git Status
  Branch: main
  Working tree: clean
  Commits (24h / 7d): 2 / 8
  Last commit: today
  Disk usage: 156M

  Branches (5)
  * main — today
    feature/export — 3 days ago
    fix/scoring — 1 day ago

  Recent Commits
  abc1234 Add export feature Feb 9, 2026
  def5678 Fix score calculation Feb 8, 2026
  ...

  GitHub
  Remote: https://github.com/kiitsun-e/8count.git
  CI: ✅ passing

  Open Pull Requests (3)
  #162 Fix event scoring by alice
  #160 Add CSV export by kitsune-agent

  Open Issues (5)
  #155 Login redirect broken [bug]
  #150 Add dark mode [enhancement]
```

### `repo-pulse worktrees [directory]`

Show all active git worktrees across repos.

```
$ repo-pulse worktrees

  8count
    main → /Users/dev/Desktop/coding-projects/8count
    fix/scoring-bug → /Users/dev/Desktop/coding-projects/8count-wt-task-29

  3 worktrees across repos.
```

### `repo-pulse stale [directory]`

Show repos with no recent activity (default: 30+ days).

```
$ repo-pulse stale --days 14

  3 stale repos (>14 days inactive):

  💤 opm — last activity: 45d
  💤 fdta-site — last activity: 22d
  💤 old-experiment — last activity: 90d
```

### `repo-pulse report [directory]`

Generate a markdown standup report (outputs to stdout).

```bash
# Print to terminal
repo-pulse report

# Save to file
repo-pulse report > standup-2026-02-09.md
```

### `repo-pulse config`

Show the current configuration.

## Configuration

Create a `.repo-pulse.json` in your scan directory or home directory:

```json
{
  "scanDirs": ["~/Desktop/coding-projects"],
  "githubEnabled": true,
  "staleThresholdDays": 30,
  "ignoreRepos": ["node_modules", "old-experiment"],
  "repoAliases": {
    "8count": "8Count App",
    "opm": "OP Price Tracker"
  }
}
```

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `scanDirs` | `string[]` | `["~/Desktop/coding-projects"]` | Directories to scan for repos |
| `githubEnabled` | `boolean` | `true` | Enable GitHub integration (PRs, issues, CI) |
| `staleThresholdDays` | `number` | `30` | Days of inactivity before a repo is "stale" |
| `ignoreRepos` | `string[]` | `[]` | Repo directory names to skip |
| `repoAliases` | `object` | `{}` | Friendly display names for repos |

## Why?

If you're a solo developer or small team juggling multiple repos, you know the pain:

- "Wait, did I push that fix?"
- "Which repo had the failing CI?"
- "How many open PRs do I have across all projects?"
- "Is that old project still alive or should I archive it?"

`repo-pulse` answers all of these in one command. No web dashboard, no login, no setup — just a fast CLI that reads your local git state and optionally checks GitHub.

## Development

```bash
bun install
bun test
bun run src/cli.ts scan .
```

## Tech Stack

- **Runtime:** [Bun](https://bun.sh)
- **Language:** TypeScript
- **CLI:** Commander.js
- **Git:** Direct `git` CLI calls via `Bun.spawn`
- **GitHub:** `gh` CLI (no API tokens needed)
- **Output:** chalk + cli-table3

## License

MIT
