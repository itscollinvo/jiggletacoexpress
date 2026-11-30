/**
 * Cached access to the GitHub section's data. Server-only.
 *
 * Why not Next's own caching: the home page is `force-dynamic`, which turns
 * off `fetch` caching for everything rendered under it, and `unstable_cache`
 * is deprecated in Next 16. A small Redis cache is independent of both and
 * gives us a stale copy to fall back on.
 *
 * Behavior of getGithubData():
 *   1. A cached copy under CACHE_TTL_MS old is returned as-is.
 *   2. Otherwise fetch live from GitHub and cache the result.
 *   3. If the live fetch fails (GitHub down, rate-limited, bad token), return
 *      the last cached copy however old it is.
 *   4. If there's nothing cached either, return null. The page hides the
 *      section, the same way the blog teaser hides when there are no posts.
 *
 * Redis problems never break the page: every Redis call is wrapped, and when
 * Redis is unavailable (local dev, CI) a per-instance memory copy is used.
 */

import "server-only";
import { getRedis } from "@/lib/redis";
import { fetchGithubData } from "./fetch";
import type { GithubData } from "./types";

export type {
  ContributionLevel,
  GithubCommit,
  GithubData,
  GithubDay,
  GithubRepo,
} from "./types";

const DEFAULT_LOGIN = "itscollinvo";
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const STALE_KEEP_SECONDS = 60 * 60 * 24 * 30; // keep a fallback for 30 days
const cacheKey = (login: string) => `github:section:v1:${login}`;

// Per-instance fallback for when Redis isn't configured or is failing.
const memory = new Map<string, GithubData>();

function isFresh(data: GithubData, now = Date.now()): boolean {
  return now - new Date(data.fetchedAt).getTime() < CACHE_TTL_MS;
}

async function readCached(login: string): Promise<GithubData | null> {
  try {
    const cached = await getRedis().get<GithubData>(cacheKey(login));
    if (cached) return cached;
  } catch {
    // Redis missing or erroring: fall through to the memory copy.
  }
  return memory.get(login) ?? null;
}

async function writeCached(login: string, data: GithubData): Promise<void> {
  memory.set(login, data);
  try {
    await getRedis().set(cacheKey(login), data, { ex: STALE_KEEP_SECONDS });
  } catch {
    // Not fatal. The memory copy still covers this instance.
  }
}

export async function getGithubData(
  login: string = process.env.GITHUB_USERNAME ?? DEFAULT_LOGIN,
): Promise<GithubData | null> {
  const cached = await readCached(login);
  if (cached && isFresh(cached)) return cached;

  try {
    const fresh = await fetchGithubData(login);
    await writeCached(login, fresh);
    return fresh;
  } catch (err) {
    console.error(
      "[github] live fetch failed:",
      err instanceof Error ? err.message : err,
    );
    return cached;
  }
}
