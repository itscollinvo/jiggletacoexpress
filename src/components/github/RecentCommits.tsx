/**
 * The latest few commits across the user's public repos, as divided rows
 * inside one rounded border. Server-safe.
 */

import { relativeTime } from "@/lib/util/relative-time";
import type { GithubCommit } from "@/lib/github";

export function RecentCommits({ commits }: { commits: GithubCommit[] }) {
  if (commits.length === 0) return null;

  return (
    <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border">
      {commits.map((commit) => (
        <li key={commit.url}>
          <a
            href={commit.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-baseline justify-between gap-4 px-5 py-3 transition-colors hover:bg-foreground/3"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm text-foreground transition-colors group-hover:text-accent-hover">
                {commit.message}
              </span>
              <span className="block truncate font-mono text-xs text-foreground/50">
                {commit.repo}
              </span>
            </span>
            <time
              dateTime={commit.date}
              className="shrink-0 text-xs text-foreground/50"
            >
              {relativeTime(commit.date)}
            </time>
          </a>
        </li>
      ))}
    </ul>
  );
}
