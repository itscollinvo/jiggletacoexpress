/**
 * Database schema. Each `pgTable` call describes one table.
 *
 * Drizzle's killer feature: the same code that creates the table in Postgres
 * ALSO produces TypeScript types for rows. `typeof projects.$inferSelect`
 * is a type representing what you get back from a SELECT; `$inferInsert` is
 * the shape required to INSERT a new row. No separate type definitions, no
 * code-generation step.
 *
 * Workflow when you add or change a table:
 *   1. Edit this file
 *   2. Run `npm run db:generate`  (drizzle-kit diffs schema → SQL migration)
 *   3. Run `npm run db:migrate`   (applies the SQL to your database)
 *   4. Commit both this file AND the generated drizzle/*.sql files
 */

import {
  pgTable,
  serial,
  varchar,
  text,
  boolean,
  integer,
  timestamp,
  unique,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export const projects = pgTable("projects", {
  // Auto-incrementing primary key. `serial` is a Postgres convenience type
  // for "integer that auto-increments". Alternative: `uuid` if you want
  // unguessable IDs (better for public-facing endpoints), but for projects
  // visible on the front page anyway, integers are simpler.
  id: serial("id").primaryKey(),

  // varchar(255) is plenty for project titles. text is for the longer body.
  // The {length: N} only constrains the column size in Postgres; TS sees
  // both as `string`.
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),

  // Optional URL fields (nullable — no .notNull()). Project might not have
  // a public GitHub repo or thumbnail.
  githubUrl: varchar("github_url", { length: 500 }),
  imageUrl: varchar("image_url", { length: 500 }),

  // Used in Phase 2d for the admin "show on front page" toggle.
  featured: boolean("featured").notNull().default(false),

  // For ordering on the /projects page. Lower numbers render first.
  // Defaulting to 0 means "shows at the top until manually ordered".
  displayOrder: integer("display_order").notNull().default(0),

  // R.2 additions — richer project metadata for the new card design.

  // Postgres native text[] for tech stack tags ("React", "Postgres", ...).
  // Rendered as chips on the card. Drizzle's .array() maps to `text[]` and
  // TS sees this as string[]. Default [] so existing rows still render.
  techStack: text("tech_stack").array().notNull().default([]),

  // Project lifecycle: "active" (current), "wip" (work in progress, badge
  // shown), "archived" (still visible but muted). Stored as varchar(16)
  // rather than a Postgres enum so we can add values later without a
  // migration. Zod on the input side validates the union.
  status: varchar("status", { length: 16 }).notNull().default("active"),

  // Optional live-demo link, separate from GitHub. Nullable — plenty of
  // projects only have source, no hosted demo.
  demoUrl: varchar("demo_url", { length: 500 }),

  // R.3 additions — per-project detail pages ("case studies").

  // URL slug for /projects/[slug]. Nullable so the migration doesn't
  // need to synchronously backfill; server actions auto-generate one
  // from the title on any save, and the getEffectiveSlug() helper
  // falls back to slugify(title) at read time until the DB catches up.
  // Unique index prevents two projects colliding on the same URL.
  slug: varchar("slug", { length: 200 }).unique(),

  // Long-form case-study body in markdown. Rendered by MarkdownRenderer
  // (same component the blog uses) so we get GFM, syntax-highlighted
  // code, PR embeds, images, everything. Empty string = "no case study
  // yet, page shows just the summary + tech + links".
  longMarkdown: text("long_markdown").notNull().default(""),

  // Array of screenshot URLs (hosted in Vercel Blob under projects/*).
  // Rendered as a simple grid on the detail page. Order-preserving.
  screenshots: text("screenshots").array().notNull().default([]),

  // `withTimezone: true` stores `timestamptz` in Postgres — recommended over
  // plain `timestamp` because it normalizes to UTC and renders correctly
  // regardless of the server's locale. `defaultNow()` becomes `DEFAULT NOW()`
  // in the SQL, set by Postgres on insert.
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Inferred TypeScript types — use these everywhere instead of writing your own.
 * If you add/remove/rename a column, the type updates automatically.
 */
export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;

/* ----------------------------------------------------------------------------
 * Users
 *
 * For now: single admin. The schema supports more users later (no
 * `is_admin` flag yet, but easy to add). Email is unique because it's
 * effectively the username.
 *
 * `password_hash` stores a bcrypt hash; we never store the plaintext.
 * `totp_secret` is added now (nullable) so we can enable 2FA in Phase 2c
 * without another migration.
 * ------------------------------------------------------------------------- */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  totpSecret: varchar("totp_secret", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

/* ----------------------------------------------------------------------------
 * Integration tokens
 *
 * One row per third-party service we've authenticated to (Spotify first,
 * future: Outlook, Slack, Claude API, etc.). The `provider` column is a
 * short string key like "spotify", "slack". We enforce uniqueness on it
 * because we only ever have one active connection per provider per admin.
 *
 * `accessToken` — short-lived (typically ~1 hour for Spotify). We send it
 *   on each API call.
 * `refreshToken` — long-lived (months/years). Used to mint a new
 *   accessToken when the current one expires.
 * `expiresAt` — when the current accessToken stops working. Compared to
 *   "now" before each API call; if expired, we refresh.
 * `scope` — space-separated OAuth scopes the user actually granted.
 *   Useful for sanity-checking permissions later.
 * ------------------------------------------------------------------------- */
export const integrationTokens = pgTable("integration_tokens", {
  id: serial("id").primaryKey(),
  provider: varchar("provider", { length: 64 }).notNull().unique(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  scope: text("scope").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type IntegrationToken = typeof integrationTokens.$inferSelect;
export type NewIntegrationToken = typeof integrationTokens.$inferInsert;

/* ----------------------------------------------------------------------------
 * Vault folders — V.1
 *
 * Introduces a folder concept as the top-level container for vault content.
 * Every photo / note / journal entry belongs to exactly one folder via a
 * `folder_id` foreign key. Folders can be flipped public with `is_public`,
 * which controls whether they appear on the public /vault page and whether
 * /vault/[slug] serves the folder's contents to non-admins.
 *
 * Slugs are used as URL segments (`/vault/climbing-2025`). A short list of
 * reserved slugs (admin, api, login, home) is enforced at the validation
 * layer to avoid path collisions.
 * ------------------------------------------------------------------------- */
export const vaultFolders = pgTable(
  "vault_folders",
  {
    id: serial("id").primaryKey(),

    // V.3 — nested folder support. NULL parent = root. Self-referential FK
    // with RESTRICT so you can't nuke a parent that still has children.
    parentId: integer("parent_id").references((): AnyPgColumn => vaultFolders.id, {
      onDelete: "restrict",
    }),

    slug: varchar("slug", { length: 120 }).notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    description: text("description").notNull().default(""),
    // is_public flag toggles visibility for the non-admin (code-gated) viewer.
    // false = shown in red on `ls`, `cd` refuses. Admin sees everything.
    isPublic: boolean("is_public").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  // Slug is unique within a parent, not globally. Two folders can both be
  // called "photos" as long as they live under different parents. Enforced
  // via a partial-like composite unique.
  (table) => ({
    parentSlugUniq: unique("vault_folders_parent_slug_uniq").on(
      table.parentId,
      table.slug,
    ),
  }),
);

export type VaultFolder = typeof vaultFolders.$inferSelect;
export type NewVaultFolder = typeof vaultFolders.$inferInsert;

/* ----------------------------------------------------------------------------
 * Vault photos
 *
 * Stores photos uploaded via /admin/vault. The `filename` is what appears
 * in the terminal (e.g. "joshua-tree.jpg") — it's used as the argument to
 * `cat`. The `url` is the Vercel Blob public URL. `takenAt` is a freeform
 * string (e.g. "nov 2025") displayed as metadata in the terminal and gallery.
 *
 * V.1: gained `folder_id` FK. Nullable in the migration so it can be
 * backfilled without downtime; flipped to NOT NULL in V.2 after we're sure
 * every row got a folder assignment.
 * ------------------------------------------------------------------------- */
export const vaultPhotos = pgTable("vault_photos", {
  id: serial("id").primaryKey(),
  folderId: integer("folder_id").references(() => vaultFolders.id, {
    onDelete: "restrict",
  }),
  filename: varchar("filename", { length: 255 }).notNull(),
  url: text("url").notNull(),
  caption: text("caption").notNull().default(""),
  takenAt: varchar("taken_at", { length: 100 }),
  // V.3 — hidden flag. Guests see hidden items in red on ls but can't cat.
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type VaultPhoto = typeof vaultPhotos.$inferSelect;
export type NewVaultPhoto = typeof vaultPhotos.$inferInsert;

/* ----------------------------------------------------------------------------
 * Vault notes
 *
 * Short freeform text entries that appear in the terminal as `notes/` files.
 * `slug` becomes the filename in the terminal (e.g. "scattered-thoughts.md").
 * `displayDate` is an optional freeform date string shown as metadata
 * (e.g. "2026-03-12") — separate from createdAt because you may want to
 * backdate entries.
 * ------------------------------------------------------------------------- */
export const vaultNotes = pgTable("vault_notes", {
  id: serial("id").primaryKey(),
  folderId: integer("folder_id").references(() => vaultFolders.id, {
    onDelete: "restrict",
  }),
  slug: varchar("slug", { length: 255 }).notNull(),
  content: text("content").notNull(),
  displayDate: varchar("display_date", { length: 100 }),
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type VaultNote = typeof vaultNotes.$inferSelect;
export type NewVaultNote = typeof vaultNotes.$inferInsert;

/* ----------------------------------------------------------------------------
 * Vault journal
 *
 * Longer personal journal entries. `entryDate` is a freeform date string that
 * doubles as the terminal filename (e.g. "2026-01-15" → "2026-01-15.md").
 * Using a string here (not a date column) so you can write "jan 2026" or
 * other imprecise dates without forcing a full timestamp.
 * ------------------------------------------------------------------------- */
export const vaultJournal = pgTable("vault_journal", {
  id: serial("id").primaryKey(),
  folderId: integer("folder_id").references(() => vaultFolders.id, {
    onDelete: "restrict",
  }),
  entryDate: varchar("entry_date", { length: 100 }).notNull(),
  content: text("content").notNull(),
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type VaultJournalEntry = typeof vaultJournal.$inferSelect;
export type NewVaultJournalEntry = typeof vaultJournal.$inferInsert;

/* ----------------------------------------------------------------------------
 * Blog posts
 *
 * PRD-flavored change-log entries. Each post documents something that
 * shipped: what problem it solved, how it was built, what moved.
 * See docs/plans/BLOG_PLAN.md for the design rationale.
 *
 * `slug` is the URL segment (/blog/[slug]). Unique. Kebab-case enforced at
 *   the Zod layer.
 * `bodyMarkdown` is the raw markdown text. Rendered server-side (Phase B.2)
 *   with react-markdown + remark-gfm + rehype-shiki.
 * `changeLinks` is a Postgres text[] of PR/commit URLs the post is about.
 *   Rendered as small cards above the body. Small counts (usually 1-3),
 *   no separate join table needed.
 * `tags` is a Postgres text[] for filtering on the index page.
 * `status` is "draft" or "published" — varchar (not enum) so future
 *   states like "scheduled" don't need an ALTER TYPE dance.
 * `publishedAt` is set the first time a post flips to published. Used to
 *   order the public index by publish date without touching `updatedAt`.
 * ------------------------------------------------------------------------- */
export const blogPosts = pgTable("blog_posts", {
  id: serial("id").primaryKey(),

  slug: varchar("slug", { length: 200 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  subtitle: varchar("subtitle", { length: 500 }),

  bodyMarkdown: text("body_markdown").notNull().default(""),

  coverImageUrl: varchar("cover_image_url", { length: 500 }),
  changeLinks: text("change_links").array().notNull().default([]),
  tags: text("tags").array().notNull().default([]),

  status: varchar("status", { length: 16 }).notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type BlogPost = typeof blogPosts.$inferSelect;
export type NewBlogPost = typeof blogPosts.$inferInsert;

/** Narrow string union for status — helps components exhaust-check. */
export type BlogPostStatus = "draft" | "published";

/* ----------------------------------------------------------------------------
 * About page — R.5
 *
 * Three tables backing the /about page's dynamic sections. The rest of the
 * page (hero, personal narrative, values) is hardcoded in about/page.tsx
 * because that content changes rarely and lives naturally in the code.
 * These tables hold the parts that change often and benefit from a UI.
 * ------------------------------------------------------------------------- */

/**
 * about_now — the "what I'm up to right now" section. Single row, upserted
 * via /admin/about/now. Modeled as a keyed table (rather than a settings
 * blob) so a second surface can be added later without schema churn.
 */
export const aboutNow = pgTable("about_now", {
  id: serial("id").primaryKey(),
  // A stable slug so we can address rows by name rather than id. For now
  // there's only one row (slug "current") but this leaves room for
  // "reading", "playing", etc. as separate feeds later.
  slug: varchar("slug", { length: 40 }).notNull().unique(),
  content: text("content").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type AboutNow = typeof aboutNow.$inferSelect;
export type NewAboutNow = typeof aboutNow.$inferInsert;

/**
 * timeline_entries — the personal/professional timeline shown on /about.
 * Each entry: a period label (freeform string like "2023" or "Summer 2024"),
 * a title, a description, an optional lucide icon name, and a sort order.
 *
 * `year` is text (not int) so entries like "Summer 2024" or "Spring 2020"
 * work naturally. Sort order controls display; timelines don't need to
 * match chronological order (e.g. "present" at top).
 */
export const timelineEntries = pgTable("timeline_entries", {
  id: serial("id").primaryKey(),
  year: varchar("year", { length: 80 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description").notNull().default(""),
  // Optional lucide-react icon name (e.g. "GraduationCap", "Code"). Rendered
  // as a small marker next to the year. Nullable — plain year works too.
  icon: varchar("icon", { length: 60 }),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type TimelineEntry = typeof timelineEntries.$inferSelect;
export type NewTimelineEntry = typeof timelineEntries.$inferInsert;

/**
 * about_photos — hobby photos rendered in a grid at the bottom of /about.
 * Blob URLs stored here, uploaded through /admin/about/photos.
 */
export const aboutPhotos = pgTable("about_photos", {
  id: serial("id").primaryKey(),
  url: varchar("url", { length: 500 }).notNull(),
  caption: varchar("caption", { length: 200 }),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type AboutPhoto = typeof aboutPhotos.$inferSelect;
export type NewAboutPhoto = typeof aboutPhotos.$inferInsert;
