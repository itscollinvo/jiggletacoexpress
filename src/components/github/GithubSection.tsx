/**
 * The front-page GitHub section: stats, contribution heatmap, repo cards and
 * recent commits. Async server component, rendered inside <Suspense> on the
 * home page so a slow GitHub never delays the rest of the page.
 *
 * Renders nothing when there's no data (no token, GitHub down with nothing
 * cached), the same way the blog teaser hides when there are no posts. The
 * climbing wall skips sections that aren't on the page, so the bolt goes too.
 */

import { FadeIn } from "@/components/motion/FadeIn";
import { StaggerItem, StaggerList } from "@/components/motion/StaggerList";
import { getGithubData } from "@/lib/github";
import { ContributionHeatmap } from "./ContributionHeatmap";
import { GithubRepoCard } from "./GithubRepoCard";
import { RecentCommits } from "./RecentCommits";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.2em] text-foreground/50">
        {label}
      </dt>
      <dd className="mt-1 text-2xl font-bold text-foreground">
        {value.toLocaleString("en")}
      </dd>
    </div>
  );
}

export async function GithubSection() {
  const data = await getGithubData();
  if (!data) return null;

  const { stats, contributions } = data;

  return (
    <FadeIn>
      <section id="github" className="mt-16 scroll-mt-16">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-bold text-foreground">GitHub</h2>
          <a
            href={data.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-foreground/60 transition-colors hover:text-accent-hover"
          >
            @{data.login} →
          </a>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
          <Stat label="Public repos" value={stats.publicRepos} />
          <Stat label="Followers" value={stats.followers} />
          <Stat label="Contributions" value={contributions.total} />
          {/* A row of zeros isn't worth showing. */}
          {stats.totalStars > 0 ? (
            <Stat label="Stars" value={stats.totalStars} />
          ) : null}
        </dl>

        <div className="mt-8">
          <ContributionHeatmap
            weeks={contributions.weeks}
            total={contributions.total}
          />
        </div>

        {data.featured.length > 0 ? (
          <StaggerList className="mt-8 grid gap-4 sm:grid-cols-2">
            {data.featured.map((repo) => (
              <StaggerItem key={repo.name} className="h-full">
                <GithubRepoCard repo={repo} />
              </StaggerItem>
            ))}
          </StaggerList>
        ) : null}

        {data.recent.length > 0 ? (
          <div className="mt-8">
            <h3 className="mb-3 text-xs uppercase tracking-[0.2em] text-foreground/50">
              Recent commits
            </h3>
            <RecentCommits commits={data.recent} />
          </div>
        ) : null}
      </section>
    </FadeIn>
  );
}
