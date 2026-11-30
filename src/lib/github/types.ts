/**
 * Shapes for the front-page GitHub section.
 *
 * Everything here is plain JSON (dates are ISO strings, no Date objects or
 * class instances) because the whole object is cached in Redis as JSON.
 */

/** 0 = no contributions that day, 4 = busiest quartile. */
export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export type GithubDay = {
  /** YYYY-MM-DD */
  date: string;
  count: number;
  level: ContributionLevel;
};

export type GithubRepo = {
  name: string;
  description: string | null;
  url: string;
  stars: number;
  language: { name: string; color: string | null } | null;
  /** ISO timestamp of the last push. */
  pushedAt: string;
};

export type GithubCommit = {
  /** First line of the commit message. */
  message: string;
  /** Repo name without the owner, e.g. "jiggletacoexpress". */
  repo: string;
  url: string;
  /** ISO timestamp. */
  date: string;
};

export type GithubData = {
  login: string;
  profileUrl: string;
  stats: {
    publicRepos: number;
    followers: number;
    /** Stars across the user's public, non-fork repos. */
    totalStars: number;
  };
  contributions: {
    /** Contributions in the last year, as GitHub counts them. */
    total: number;
    /** Oldest week first. Each week is up to 7 days, Sunday first. */
    weeks: GithubDay[][];
  };
  /**
   * Public repos to show as cards: the ones pinned on GitHub, in pinned
   * order, or the 4 most recently pushed public repos if none are pinned.
   */
  featured: GithubRepo[];
  /** Newest first. Public repos only. */
  recent: GithubCommit[];
  /** ISO timestamp of when this was fetched from GitHub. */
  fetchedAt: string;
};
