# Fresh Media Dashboard

A command center for a marketing agency. One web page switches between your own brand and your clients' accounts and brings together analytics, a content planner and trending topics.

The team signs in with their own logins, and everything is stored in a shared database, so every teammate and every device sees the same data.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Installation](#installation)
- [Scripts](#scripts)
- [How saving and sharing work](#how-saving-and-sharing-work)
- [Getting your own data in](#getting-your-own-data-in)
- [Automatic refresh](#automatic-refresh)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Good to know](#good-to-know)

## Features

The sidebar has fifteen sections in five groups. The account switcher at the top changes every page at once, except To-do, Ideas bank, Team calendar, Leads and Change log, which always show everything.

| Group           | Section             | What it does                                                                                                                                                                       |
| --------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Analytics       | **Overview**        | Followers per platform, views by week, best day to post, a posting-consistency gauge, top 5 posts and weekly notes                                                                 |
| Analytics       | **Platforms**       | One tab per platform with summary cards, "what's working" and "what's not" cards that name the posts they're based on, and a top posts table                                       |
| Analytics       | **Posts**           | Every post in one list with search, a platform filter, sorting by date or views, and an Audit panel that compares a post with the platform average                                 |
| Content planner | **Ideas**           | Quick-add box, grid and list views, filters (platform, priority, stage, tags) and a side panel to edit each idea                                                                   |
| Content planner | **Research**        | Save inspiration, competitor posts, questions, keywords and hook ideas for a chosen idea                                                                                           |
| Content planner | **Develop**         | Write the hook, a three-part script (hook, main part, call to action) and the caption, with word counts and an estimated spoken length                                             |
| Content planner | **Film**            | Shot list, filming-day plan, week and month schedule, and a status tracker from Need to film to Posted                                                                             |
| Content planner | **Calendar**        | Month, board and list views by stage and due date, a count for each stage and an Open in Notion link                                                                               |
| Team            | **To-do**           | Tasks with a client, an assignee and a deadline, filtered by person and then by client, with overdue tasks highlighted                                                             |
| Team            | **Ideas bank**      | Every idea with who added it, the client, format, sound, reference link and why it would work, filtered by person and then by client                                               |
| Team            | **Team calendar**   | Weekly team meetings, meetings with a Google Meet link, client meetings, shoots, filming dates from the planner, and Philippine and Spanish holidays                               |
| Team            | **Leads**           | A pipeline of potential clients by stage, with estimated value, first contact, last update and next action, and a button to make a signed lead a client                            |
| Team            | **Change log**      | Who added, edited or deleted what across the dashboard, and when, filtered by person and by type                                                                                   |
| Trends          | **Trending Topics** | A card per tracked hashtag, top posts and top creators, filters for platform and the last 7, 30 or 90 days, and a hashtag editor                                                   |
| Settings        | **Settings**        | Add, edit and remove accounts, change your own password, choose the sections in your phone's bottom bar, import stats or Apify scraper results, and export or import a full backup |

### Across the whole app

- **Tour and help.** A short tour starts by itself the first time each person signs in, and can be left at any step. The question mark in the top bar opens a guide for the page on screen, with a search across all the guides and a button to take the tour again.
- **Team sign-in.** Only people you create in the database can sign in. Public sign-ups are switched off. Each person can change their own password in **Settings → Your password**, or ask for a reset link by email from the sign-in screen.
- **Shared workspace.** Accounts, ideas, research, scripts and notes are stored in the database and shared by everyone on the team.
- **Notifications.** A bell in the top bar shows tasks a teammate assigned to you, plus your task deadlines and the leads' next actions that are overdue or due in the next 3 days.
- **Automatic saving.** A status indicator in the top bar shows Saving, Saved or Not saved, retrying.
- **Multiple accounts.** Each account has its own handles, stats, ideas, research, scripts and notes.
- **Three languages.** English, Spanish and Catalan, with numbers and dates formatted for the selected language.
- **Light and dark mode.** Your choice is remembered on your device.
- **Sidebar groups that open and close.** Click a group name to show or hide its pages. Your choice is remembered on your device, and opening a page opens its group.
- **Responsive layout.** The sidebar collapses on desktop, becomes a slide-out menu on phones, and a bottom tab bar gives quick access to four sections. Each person chooses theirs in **Settings → Your phone's bottom bar**, and the choice is saved with their login.
- **Accessibility.** Keyboard navigation with visible focus, labelled controls, screen-reader text for icon-only buttons, and reduced-motion support.
- **Safe imports.** Imported files are checked and cleaned before use. Anything skipped is listed, and no numbers are invented.

## Tech stack

|                      |                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------- |
| Language             | TypeScript                                                                                              |
| UI                   | React                                                                                                   |
| Build tool           | Vite                                                                                                    |
| Styling              | Tailwind CSS v4 (through the `@tailwindcss/vite` plugin)                                                |
| Translations         | i18next, react-i18next and i18next-browser-languagedetector                                             |
| State                | Zustand                                                                                                 |
| Sign-in and database | Supabase (email and password sign-in, Postgres with row-level security) through `@supabase/supabase-js` |
| Charts               | Recharts                                                                                                |
| Icons                | Lucide                                                                                                  |
| Font                 | Poppins, self-hosted with `@fontsource/poppins`                                                         |
| Server function      | Supabase Edge Functions (Deno) for the scraper refresh                                                  |
| Scraping             | Apify (`apify~instagram-scraper`)                                                                       |
| Code quality         | ESLint and Prettier (with `prettier-plugin-tailwindcss`)                                                |

## Installation

You need [Node.js](https://nodejs.org/) 20 or newer, npm, and a free [Supabase](https://supabase.com/) account.

### 1. Get the code

```bash
git clone https://github.com/gemps18/Fresh_Media_Dashboard.git
cd Fresh_Media_Dashboard
npm install
```

### 2. Set up the database

1. In Supabase, create a new project. Choose a region close to your team and, for client data, in the EU if that applies to you.
2. Open **Authentication** and switch **off** new user sign-ups.
3. Open **Authentication → Users** and create a login (email and password) for each teammate.
4. Open the **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and run it. It creates the tables, turns on row-level security and grants access to signed-in users only.
5. Do the same with [`supabase/tasks.sql`](supabase/tasks.sql), which adds the to-do list and the team members. Names start as the first part of each email and can be changed in **Settings → Team**.
6. Do the same with [`supabase/events.sql`](supabase/events.sql), which adds the team calendar.
7. Do the same with [`supabase/leads.sql`](supabase/leads.sql), which adds the leads page.
8. Do the same with [`supabase/changes.sql`](supabase/changes.sql), which starts the change log. Run it last, because it watches all the other tables.

To make **Forgot your password?** work, two more settings are needed in Supabase:

1. **Authentication → URL Configuration:** set the **Site URL** to the address of the live dashboard, and add both that address and `http://localhost:5173` to the **Redirect URLs**.
2. **Authentication → Email → SMTP Settings:** connect an email service, such as [Resend](https://resend.com/docs/send-with-supabase-smtp). Supabase's built-in email only sends to members of your Supabase organization.

### 3. Connect the app

Copy `.env.example` to `.env.local` and fill in your project's URL and publishable key. Both are in the project's **Connect** panel, or under **Project Settings**.

```bash
# macOS, Linux, Git Bash
cp .env.example .env.local

# Windows PowerShell
Copy-Item .env.example .env.local
```

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

`.env.local` is ignored by git. The publishable key is designed to be public, and the row-level security rules protect the data. Never put the **secret** or `service_role` key in this app.

### 4. Run it

```bash
npm run dev
```

Open the address the terminal prints, usually `http://localhost:5173`, and sign in. The first sign-in creates one empty starting account. Open **Settings**, add your social handles, then import your stats (see below).

If the page says the dashboard isn't connected to its database, the two variables are missing, or the dev server needs a restart after you created `.env.local`.

## Scripts

| Command                | What it does                                    |
| ---------------------- | ----------------------------------------------- |
| `npm run dev`          | Start the development server                    |
| `npm run build`        | Type-check and build the site into `dist/`      |
| `npm run preview`      | Serve the built site locally                    |
| `npm run lint`         | Run ESLint                                      |
| `npm run typecheck`    | Run the TypeScript compiler without building    |
| `npm run format`       | Format all files with Prettier                  |
| `npm run format:check` | Check formatting without changing files         |
| `npm run check`        | Type-check, lint and check formatting in one go |

## How saving and sharing work

- **Saving.** Changes are sent to the database about a second after you stop typing, and only what changed is sent. If a save fails, the app keeps your change, shows "Not saved, retrying" and tries again every few seconds. The browser warns you before closing the page with unsaved changes.
- **Sharing.** Each open tab checks for other people's changes every 30 seconds while it is visible, and again when you return to it. Only rows that changed are downloaded.
- **Conflicts.** Two people editing different ideas never collide. If two people change the same idea at the same moment, the last save wins.
- **Stays on your device.** Theme, language, sidebar state, the page you were on and the account you have selected are personal, so they are remembered in your browser only.

## Getting your own data in

There are three ways to get numbers in: the automatic refresh (Instagram, see [Automatic refresh](#automatic-refresh)), an Apify results file, or your own stats file.

### Apify Instagram results

**Settings → Import scraper results** reads the JSON files that Apify's Instagram scraper (`apify~instagram-scraper`) produces. Run it twice per profile: once with `resultsType: "details"` for followers, and once with `resultsType: "posts"` for posts.

- Only the account's **own posts** are counted by default. Collab posts that other accounts own are listed separately, with a checkbox to include them.
- Reels become Reel, carousels become Carousel, and single images become Photo. Only reels have view counts. Photos and carousels are counted in posting stats but left out of anything based on views.
- Hidden like counts are saved as 0 and flagged.
- Posts are matched by their Instagram short code, so importing again updates the counts instead of adding duplicates. Older posts are kept, up to the newest 300 per account.

### Apify TikTok results

The same screen reads the results of Apify's TikTok scraper (`clockworks/tiktok-scraper`) profile runs. Videos TikTok flags as ads (`isAd`) are left out by default, so the numbers describe organic content, and an **Include ads** checkbox adds them. Hashtag results are skipped here. Every TikTok count is public, so likes, comments, shares, saves and views are all filled in.

### Your own stats file

1. Collect stats for an account, for example with Apify scrapers, Claude in Chrome, or your own platform exports.
2. In **Settings → Import stats**, choose the account, then download the **template** or copy the ready-made **prompt for Claude**. Both describe the exact file layout.
3. Choose your stats file. A preview shows what will change and lists anything skipped.
4. Confirm the import.

An import replaces only the followers, posts and hashtag results that are in the file, plus the "data as of" date. Your ideas, notes, handles and tracked hashtags are never touched. The imported stats are saved to the shared database, so the whole team sees them.

**Settings → Backup and restore** exports accounts, ideas, notes, tasks, calendar events and leads to one JSON file. Importing a backup replaces the shared data for everyone, so the dashboard asks you to confirm first.

## Automatic refresh

A Supabase Edge Function called `refresh` starts Apify runs and saves the results into each account, so nobody has to download and import files. The Apify token stays on the server. Right now it refreshes Instagram followers and posts for every account that has an Instagram handle.

It takes a JSON `POST` with one of two actions:

| Body                                      | What it does                                                                                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{ "action": "start", "accountId": "…" }` | Starts two Apify runs (followers and posts). Leave out `accountId` to refresh every account.                                                             |
| `{ "action": "check" }`                   | Looks at running jobs, saves finished ones into the accounts, and returns counts such as `{"pending":0,"ingested":2,"failed":0}`. Costs nothing to call. |

- **Who can call it:** a signed-in teammate (the app sends their login), or the scheduler, which sends the `CRON_SECRET` value in an `x-cron-secret` header.
- **Limits:** a manual refresh fetches the newest 30 posts per account and can run once an hour per account. A scheduled refresh fetches 12 and has no cooldown. Each Apify run is capped at US$2.
- **Room on Apify:** Apify's free plan allows 16,384 MB of memory for everything running at once. Each run asks for 2,048 MB at most, and a run that still doesn't fit waits and starts by itself once there is room.
- **Safe saving:** a failed run never changes account data. Results are saved only if nobody edited the account in the meantime, and the function retries otherwise, so a teammate's edit is never overwritten.
- **Progress:** every run is recorded in the `refresh_jobs` table (running, ingesting, ingested or failed), which signed-in users can read.

### Setting it up

1. Run the "Scraper refreshes" part of [`supabase/schema.sql`](supabase/schema.sql) in the SQL Editor. Skip this if you ran the whole file on a new project.
2. In Apify, create a personal API token with only the permissions the function needs (run and read Actors, read storages), and set a monthly spending limit on the account.
3. In Supabase, open **Edge Functions → Secrets** and add `APIFY_TOKEN`, plus `CRON_SECRET` set to a long random value. Keep that value somewhere private. Never commit it.
4. Deploy the function:

   ```bash
   npx supabase functions deploy refresh
   ```

   `supabase/config.jsonc` sets `verify_jwt: false` for this function because it checks logins itself.

5. Test it with a `check` call. It should answer `HTTP 200` with `{"pending":0,"ingested":0,"failed":0}`.

### Refresh button and daily schedule

- **Refresh button:** Overview, Platforms and Posts show when the data was last refreshed, plus a Refresh button for accounts with an Instagram handle. While a refresh runs, the page asks the function to `check` every few seconds, so new numbers appear in a few minutes.
- **Daily schedule:** [`supabase/schedule.sql`](supabase/schedule.sql) uses `pg_cron` and `pg_net` to start a refresh of every account at 08:00 Barcelona time, and to run `check` every 2 minutes while a job is running. Before running it, turn on both extensions and store two Vault secrets: `project_url` (the project's URL) and `refresh_cron_secret` (the same value as the function's `CRON_SECRET`).

It also fetches posts for every tracked hashtag that isn't paused, with one Apify run for each platform ticked (30 results per tag, up to 10 tags per run). The daily schedule fetches TikTok hashtags every day and Instagram hashtags on Mondays only, to keep Apify costs down (`HASHTAG_DAYS` in `supabase/functions/refresh/core.ts`). The Refresh button always fetches both:

- **TikTok:** ads are skipped.
- **Instagram:** the same Actor as the profile refresh reads each hashtag's page. Only reels and videos are kept, because Trending Topics ranks by views and Instagram gives no view count for photos and carousels. Paid partnerships are skipped too. Apify charges for every result it returns, including the ones left out.

Each tag keeps its newest 200 results per platform.

### Post thumbnails

The cover links from the scrapers stop working after a few days, so a second Edge Function, `thumbnails`, keeps a small copy (240 pixels wide, about 10 to 20 KB) of each new post's cover. The `refresh` function calls it after saving the numbers, so a failed image never affects the stats. A cover that fails is tried again at the next refresh.

- **Where they are:** a public Supabase Storage bucket called `thumbnails`, which the function creates the first time. The images are covers of public posts. Anyone with an image's link can open it, but nobody can list the bucket.
- **Cost:** the first refresh by hand looks up an account's most viewed Instagram posts that are too old for the normal run. Apify charges up to 10 extra results for that (about US$0.03 on its free plan), normally once per account. Supabase's free plan includes 1 GB of storage, which is room for more than 50,000 thumbnails.
- **Setup:** it uses the same `CRON_SECRET` as `refresh`. Deploy it with `npx supabase functions deploy thumbnails`.
- **If images are missing:** the logs of both functions in Supabase say why.

## Project structure

```
src/
├── components/
│   ├── auth/        Sign-in screen, sign-in gate and workspace loader
│   ├── help/        First sign-in tour, help button and help panel
│   ├── layout/      Shell, sidebar, top bar, sync status, account switcher, bottom tab bar
│   └── ui/          Cards, tables, badges, modals, side panels, charts
├── config/          Sidebar navigation, help topics and tour steps
├── data/            Starting account (and an unused demo file with sample accounts)
├── i18n/            i18next setup and the en, es and ca translation files
├── lib/             Stats, insights, planner, trends, dates, backup and import logic,
│                    the Supabase client and the sync engine (cloud.ts)
├── sections/        One folder per area: analytics, planning, team, trends, settings
├── store/           Zustand stores: accounts, planner, interface, sign-in and sync state
└── types/           Shared TypeScript types
supabase/
├── schema.sql       Database tables and security rules
├── tasks.sql        To-do list and team member tables (run after schema.sql)
├── events.sql       Team calendar table (run after tasks.sql)
├── leads.sql        Leads table (run after schema.sql)
├── changes.sql      Change log table and the triggers that fill it (run last)
├── config.jsonc     Supabase CLI settings (local development, function options)
└── functions/
    ├── refresh/     The refresh Edge Function: index.ts (server entry) and core.ts (logic)
    ├── thumbnails/  The thumbnails Edge Function: shrinks and stores post covers
    └── _shared/     Instagram conversion shared by functions (a copy lives in src/lib/instagramImport.ts)
```

## Deployment

The build output in `dist/` is a plain static site, so any static host works. This project is set up for [Railway](https://railway.com/) and also runs on Netlify or Cloudflare Pages.

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variables:** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the host's settings **before** the build. Vite copies them into the site while building, so changing them later needs a new build.
- **Custom domain:** point a subdomain at the host with the CNAME (and, on Railway, TXT) records it asks for.
- `public/_headers` adds basic security headers on hosts that support it.

The page itself is reachable by anyone who knows the address, but without a login it shows only the sign-in screen, and the database refuses every request that isn't signed in. To hide the page as well, put Cloudflare Access in front of the domain.

## Good to know

- **Security model.** Row-level security allows any signed-in user to read and change everything, which suits a small team with sign-ups switched off. If you ever allow public sign-ups, tighten the policies in `supabase/schema.sql` first.
- **Everyone sees every account.** There are no per-person permissions yet.
- **Plan limits.** Check your Supabase plan's limits, including what happens to idle projects, before depending on it for client work.
- **Large imports.** An account's imported posts are stored in one database row, which is fine for normal use. Scraper imports and refreshes keep the newest 300 posts per account.
- **Scrapers can break.** They see only public numbers (no reach or watch time), and platforms change often. A failed refresh leaves the existing data as it was.
- **Instagram conversion is duplicated.** The same logic lives in `src/lib/instagramImport.ts` and `supabase/functions/_shared/instagram.ts`, so change both together.
- **Pages download separately.** The first visit downloads only the page you open, and the other pages follow in the background. If a page can't be downloaded, for example right after a new version goes live, it offers a Reload button.
- **Insights are rule-based.** The "what's working" and "what's not" cards come from simple calculations on your imported posts, such as best weekday and best format. They need at least five posts to say anything.
- **Ideas and Ideas bank share the same ideas.** The bank covers every client at once. An idea counts as started when its stage moves past Idea in the content planner.
- **Team calendar times have a time zone.** Each event is saved in the zone it was planned in and shown in the time of whoever is looking, so a weekly 10:00 in Spain stays at 10:00 there when the clocks change.
- **Help texts are part of the translations.** They are under `help` and `tour` in the three locale files, and button names in them are filled in from the real buttons. When you add or change a section, update its guide there and its entry in `src/config/help.ts`. Whether someone has seen the tour is saved with their login.
- **Notifications stay inside the dashboard.** Nothing is sent by email or to phones. Leads have no owner, so everyone is notified about their next actions. What each person has already seen is saved with their login.
- **Leads and clients are separate.** Moving a signed lead to clients creates an account and keeps the lead. Deleting one doesn't delete the other. A lead's last update is set automatically whenever someone changes it, and values are in euros.
- **The change log is written by the database.** It starts when `supabase/changes.sql` is run and can't be edited from the dashboard. Edits by the same person to the same item within 10 minutes become one entry. Scraper refreshes and changes made in the Supabase SQL Editor aren't recorded. For long texts, contact details and lists it says that they changed, not what they said. A new table needs its own trigger there.
- **Holidays are worked out in the app** (`src/lib/holidays.ts`). Philippine dates without a fixed rule, such as Eid and Chinese New Year, are proclaimed each year and must be added to the list in that file. Catalonia's own holidays are marked separately from the national ones; local city holidays aren't included.
- **Google Meet is a link.** The dashboard opens Google Meet for you to create the meeting, and you paste its link into the event. It doesn't send invitations or read Google Calendar.
- **Notion is a link only.** The Calendar shows the ideas planned in this app. The Open in Notion button links to your database, but nothing is read from Notion.
- **Thumbnails come from the automatic refresh.** Posts brought in from a scraper file get theirs at the next refresh, if they are still among the newest ones it fetches. A refresh by hand also covers an Instagram account's 10 most viewed posts, whatever their age. Other older posts show a plain placeholder. Deleting an account leaves its images in the `thumbnails` bucket, where they can be deleted by hand.
- **Scraped data is public data only.** Check each platform's terms before using scraped numbers for client work.
