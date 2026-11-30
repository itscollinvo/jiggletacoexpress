/**
 * One repo card. Same look as the "Recently shipped" blog teaser: a
 * rounded-3xl bordered card, coral hover border, and the cursor spotlight.
 * Server-safe (Spotlight is the only client piece).
 */

import { Spotlight } from "@/components/hero/Spotlight";
import { relativeTime } from "@/lib/util/relative-time";
import type { GithubRepo } from "@/lib/github";

export function GithubRepoCard({ repo }: { repo: GithubRepo }) {
  return (
    <Spotlight className="h-full rounded-3xl">
      <a
        href={repo.url}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-border p-5 transition-colors hover:border-accent-coral hover:bg-foreground/3"
      >
        <div className="spotlight" aria-hidden />
        <h3 className="break-words text-base font-semibold text-foreground transition-colors group-hover:text-accent-hover">
          {repo.name}
        </h3>
        {repo.description ? (
          <p className="mt-2 line-clamp-2 flex-1 text-sm leading-6 text-foreground/70">
            {repo.description}
          </p>
        ) : (
          // No GitHub description: keep the footer pinned to the bottom
          // without filler text.
          <div className="flex-1" />
        )}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground/50">
          {repo.language ? (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="h-2.5 w-2.5 rounded-full bg-foreground/30"
                style={
                  repo.language.color
                    ? { backgroundColor: repo.language.color }
                    : undefined
                }
              />
              {repo.language.name}
            </span>
          ) : null}
          {repo.stars > 0 ? (
            <span aria-label={`${repo.stars} stars`}>★ {repo.stars}</span>
          ) : null}
          <span>Pushed {relativeTime(repo.pushedAt)}</span>
        </div>
      </a>
    </Spotlight>
  );
}
