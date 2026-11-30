/**
 * Contribution heatmap: one column per week, one row per weekday.
 *
 * Server-rendered SVG with a viewBox, so it scales to its container instead
 * of scrolling. Cell colors come from the .gh-cell-N classes in globals.css,
 * which are built from theme variables, so the grid follows the light, dark
 * and color themes and the album-art accents.
 *
 * Phones get a second, shorter copy (the last 26 weeks) because a full year
 * would shrink to ~5px cells at that width. CSS shows one or the other.
 */

import type { GithubDay } from "@/lib/github";

const CELL = 10;
const GAP = 3;
const STEP = CELL + GAP;
const LABEL_H = 14; // room above the grid for month names
const MIN_COLS_BETWEEN_LABELS = 3;

const monthFmt = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
const dayFmt = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const parse = (date: string) => new Date(`${date}T00:00:00Z`);

function Grid({ weeks, className }: { weeks: GithubDay[][]; className: string }) {
  const width = weeks.length * STEP - GAP;
  const height = LABEL_H + 7 * STEP - GAP;

  // Month names above the first column of each new month.
  const labels: { x: number; text: string }[] = [];
  let lastMonth = -1;
  let lastLabelCol = -MIN_COLS_BETWEEN_LABELS;
  weeks.forEach((week, col) => {
    if (!week[0]) return;
    const month = parse(week[0].date).getUTCMonth();
    if (month !== lastMonth && col - lastLabelCol >= MIN_COLS_BETWEEN_LABELS) {
      labels.push({ x: col * STEP, text: monthFmt.format(parse(week[0].date)) });
      lastLabelCol = col;
    }
    lastMonth = month;
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`w-full ${className}`}
      aria-hidden
      focusable="false"
    >
      {labels.map((label) => (
        <text
          key={label.x}
          x={label.x}
          y={9}
          className="fill-foreground/50"
          fontSize={9}
        >
          {label.text}
        </text>
      ))}
      {weeks.map((week, col) =>
        week.map((day) => (
          <rect
            key={day.date}
            x={col * STEP}
            // The first week can start mid-week, so place by real weekday.
            y={LABEL_H + parse(day.date).getUTCDay() * STEP}
            width={CELL}
            height={CELL}
            rx={2}
            className={`gh-cell-${day.level}`}
          >
            <title>
              {day.count === 0
                ? `No contributions on ${dayFmt.format(parse(day.date))}`
                : `${day.count} contribution${day.count === 1 ? "" : "s"} on ${dayFmt.format(parse(day.date))}`}
            </title>
          </rect>
        )),
      )}
    </svg>
  );
}

export function ContributionHeatmap({
  weeks,
  total,
}: {
  weeks: GithubDay[][];
  total: number;
}) {
  return (
    <figure
      role="img"
      aria-label={`${total} contributions on GitHub in the last year`}
      className="m-0"
    >
      <Grid weeks={weeks} className="hidden sm:block" />
      <Grid weeks={weeks.slice(-26)} className="sm:hidden" />
      <figcaption className="mt-3 flex items-center justify-between gap-4 text-xs text-foreground/50">
        <span>
          {total.toLocaleString("en")} contributions in the last year
        </span>
        <span className="flex items-center gap-1.5" aria-hidden>
          Less
          {[0, 1, 2, 3, 4].map((level) => (
            <svg key={level} width={10} height={10} viewBox="0 0 10 10">
              <rect width={10} height={10} rx={2} className={`gh-cell-${level}`} />
            </svg>
          ))}
          More
        </span>
      </figcaption>
    </figure>
  );
}
