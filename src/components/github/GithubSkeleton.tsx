/**
 * Placeholder shown while the GitHub data streams in. Has no `id`, so the
 * climbing wall doesn't put a bolt on it; the bolt appears with the real
 * section. Pulses only when the user hasn't asked for reduced motion.
 */

export function GithubSkeleton() {
  return (
    <div className="mt-16" aria-hidden>
      <div className="h-8 w-28 rounded-lg bg-foreground/5 motion-safe:animate-pulse" />
      <div className="mt-6 h-24 rounded-3xl bg-foreground/5 motion-safe:animate-pulse" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="h-32 rounded-3xl bg-foreground/5 motion-safe:animate-pulse" />
        <div className="h-32 rounded-3xl bg-foreground/5 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}
