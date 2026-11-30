/**
 * Live GitHub fetch for the front-page section. Server-only: it uses the
 * GITHUB_TOKEN env var, which must never reach the browser.
 *
 * Why GraphQL: pinned repos and the contribution calendar only exist there,
 * and one request returns everything the section needs.
 *
 * Privacy: every list is requested with `privacy: PUBLIC`, and pinned repos
 * are re-checked with `isPrivate`, so a private repo can't show up even if the
 * token's owner can see it. Contribution counts include private activity only
 * as anonymous numbers (GitHub never exposes names in the calendar).
 *
 * This module does no caching. See ./index.ts.
 */

import "server-only";
import type {
  ContributionLevel,
  GithubCommit,
  GithubData,
  GithubDay,
  GithubRepo,
} from "./types";

const ENDPOINT = "https://api.github.com/graphql";
const REQUEST_TIMEOUT_MS = 8000;

const QUERY = /* GraphQL */ `
  query GithubSection($login: String!) {
    user(login: $login) {
      login
      url
      followers {
        totalCount
      }
      stars: repositories(
        privacy: PUBLIC
        ownerAffiliations: OWNER
        isFork: false
        first: 100
      ) {
        totalCount
        nodes {
          stargazerCount
        }
      }
      recentRepos: repositories(
        privacy: PUBLIC
        ownerAffiliations: OWNER
        isFork: false
        first: 6
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        nodes {
          name
          description
          url
          stargazerCount
          isPrivate
          pushedAt
          primaryLanguage {
            name
            color
          }
          defaultBranchRef {
            target {
              ... on Commit {
                history(first: 5) {
                  nodes {
                    messageHeadline
                    committedDate
                    url
                    author {
                      user {
                        login
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
      pinnedItems(first: 6, types: [REPOSITORY]) {
        nodes {
          ... on Repository {
            name
            description
            url
            stargazerCount
            isPrivate
            pushedAt
            primaryLanguage {
              name
              color
            }
          }
        }
      }
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

const LEVELS: Record<string, ContributionLevel> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

// Loose shapes for the parts of the response we read. Anything GitHub omits
// or nulls is handled in the mapping below.
type GqlRepo = {
  name: string;
  description: string | null;
  url: string;
  stargazerCount: number;
  isPrivate: boolean;
  pushedAt: string;
  primaryLanguage: { name: string; color: string | null } | null;
};

type GqlResponse = {
  data?: {
    user: {
      login: string;
      url: string;
      followers: { totalCount: number };
      stars: { totalCount: number; nodes: ({ stargazerCount: number } | null)[] };
      recentRepos: {
        nodes: ((GqlRepo & {
          defaultBranchRef: {
            target: {
              history?: {
                nodes: {
                  messageHeadline: string;
                  committedDate: string;
                  url: string;
                  author: { user: { login: string } | null } | null;
                }[];
              };
            } | null;
          } | null;
        }) | null)[];
      };
      pinnedItems: { nodes: (GqlRepo | Record<string, never> | null)[] };
      contributionsCollection: {
        contributionCalendar: {
          totalContributions: number;
          weeks: {
            contributionDays: {
              date: string;
              contributionCount: number;
              contributionLevel: string;
            }[];
          }[];
        };
      };
    } | null;
  };
  errors?: { message: string }[];
};

function isRepo(node: GqlRepo | Record<string, never> | null): node is GqlRepo {
  return !!node && "name" in node;
}

export function normalize(
  user: NonNullable<NonNullable<GqlResponse["data"]>["user"]>,
  now = new Date(),
): GithubData {
  const login = user.login;

  const weeks: GithubDay[][] = user.contributionsCollection.contributionCalendar.weeks.map(
    (week) =>
      week.contributionDays.map((day) => ({
        date: day.date,
        count: day.contributionCount,
        level: LEVELS[day.contributionLevel] ?? 0,
      })),
  );

  const toRepo = (repo: GqlRepo): GithubRepo => ({
    name: repo.name,
    description: repo.description,
    url: repo.url,
    stars: repo.stargazerCount,
    language: repo.primaryLanguage
      ? { name: repo.primaryLanguage.name, color: repo.primaryLanguage.color }
      : null,
    pushedAt: repo.pushedAt,
  });

  const pinned = user.pinnedItems.nodes
    .filter(isRepo)
    .filter((repo) => !repo.isPrivate)
    .map(toRepo);

  // Nothing pinned on GitHub: fall back to the most recently pushed public
  // repos so the section isn't empty. Pinning repos overrides this.
  const featured =
    pinned.length > 0
      ? pinned
      : user.recentRepos.nodes
          .filter((repo): repo is NonNullable<typeof repo> => !!repo)
          .filter((repo) => !repo.isPrivate)
          .slice(0, 4)
          .map(toRepo);

  const recent: GithubCommit[] = [];
  for (const repo of user.recentRepos.nodes) {
    const commits = repo?.defaultBranchRef?.target?.history?.nodes ?? [];
    for (const commit of commits) {
      // Only commits the user wrote (not teammates', bots', or merge bots').
      if (commit.author?.user?.login !== login) continue;
      recent.push({
        message: commit.messageHeadline,
        repo: repo!.name,
        url: commit.url,
        date: commit.committedDate,
      });
    }
  }
  recent.sort((a, b) => b.date.localeCompare(a.date));

  return {
    login,
    profileUrl: user.url,
    stats: {
      publicRepos: user.stars.totalCount,
      followers: user.followers.totalCount,
      totalStars: user.stars.nodes.reduce(
        (sum, repo) => sum + (repo?.stargazerCount ?? 0),
        0,
      ),
    },
    contributions: {
      total: user.contributionsCollection.contributionCalendar.totalContributions,
      weeks,
    },
    featured,
    recent: recent.slice(0, 5),
    fetchedAt: now.toISOString(),
  };
}

/**
 * Fetch fresh data from GitHub. Throws on any failure (no token, network,
 * HTTP error, GraphQL error, unknown user) so the caller can fall back to
 * a cached copy.
 */
export async function fetchGithubData(login: string): Promise<GithubData> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not set");

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "personal-site",
    },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
    // Our own cache lives in ./index.ts. Don't let Next cache or dedupe this.
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL responded ${res.status}`);

  const json = (await res.json()) as GqlResponse;
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${json.errors[0].message}`);
  }
  if (!json.data?.user) throw new Error(`GitHub user "${login}" not found`);

  return normalize(json.data.user);
}
