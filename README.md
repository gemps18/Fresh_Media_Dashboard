# Fresh Media Dashboard
 
A command center for a marketing agency. One web page switches between your own brand and your clients' accounts and brings together analytics, a content planner and trending topics.
 
It runs entirely in the browser. There is no server and no database, and everything you enter is saved on your own device.
 
## Contents
 
- [Features](#features)
- [Tech stack](#tech-stack)
- [Installation](#installation)
- [Scripts](#scripts)
- [Getting your own data in](#getting-your-own-data-in)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Good to know](#good-to-know)
 
## Features
 
The sidebar has ten sections in four groups. The account switcher at the top changes every page at once.
 
| Group | Section | What it does |
|---|---|---|
| Analytics | **Overview** | Followers per platform, views by week, best day to post, a posting-consistency gauge, top 5 posts and weekly notes |
| Analytics | **Platforms** | One tab per platform with summary cards, "what's working" and "what's not" cards that name the posts they're based on, and a top posts table |
| Analytics | **Posts** | Every post in one list with search, a platform filter, sorting by date or views, and an Audit panel that compares a post with the platform average |
| Content planner | **Ideas** | Quick-add box, grid and list views, filters (platform, priority, stage, tags) and a side panel to edit each idea |
| Content planner | **Research** | Save inspiration, competitor posts, questions, keywords and hook ideas for a chosen idea |
| Content planner | **Develop** | Write the hook, a three-part script (hook, main part, call to action) and the caption, with word counts and an estimated spoken length |
| Content planner | **Film** | Shot list, filming-day plan, week and month schedule, and a status tracker from Need to film to Posted |
| Content planner | **Calendar** | Month, board and list views by stage and due date, a count for each stage and an Open in Notion link |
| Trends | **Trending Topics** | A card per tracked hashtag, top posts and top creators, filters for platform and the last 7, 30 or 90 days, and a hashtag editor |
| Settings | **Settings** | Add, edit and remove accounts, import stats, and export or import a full backup |
 
### Across the whole app
 
- **Multiple accounts.** Each account has its own handles, stats, ideas, research, scripts and notes.
- **Three languages.** English, Spanish and Catalan, with numbers and dates formatted for the selected language.
- **Light and dark mode.** Your choice is remembered.
- **Responsive layout.** The sidebar collapses on desktop, becomes a slide-out menu on phones, and a bottom tab bar gives quick access to the main pages.
- **Accessibility.** Keyboard navigation with visible focus, labelled controls, screen-reader text for icon-only buttons, and reduced-motion support.
- **Safe imports.** Imported files are checked and cleaned before use. Anything skipped is listed, and no numbers are invented.
 
## Tech stack
 
| | |
|---|---|
| Language | TypeScript |
| UI | React |
| Build tool | Vite |
| Styling | Tailwind CSS v4 (through the `@tailwindcss/vite` plugin) |
| Translations | i18next, react-i18next and i18next-browser-languagedetector |
| State and saving | Zustand with its `persist` middleware (browser local storage) |
| Charts | Recharts |
| Icons | Lucide |
| Font | Poppins, self-hosted with `@fontsource/poppins` |
| Code quality | ESLint and Prettier (with `prettier-plugin-tailwindcss`) |
 
## Installation
 
You need [Node.js](https://nodejs.org/) 20 or newer and npm.
 
```bash
git clone https://github.com/gemps18/Fresh_Media_Dashboard.git
cd Fresh_Media_Dashboard
npm install
npm run dev
```
 
Open the address the terminal prints, usually `http://localhost:5173`.
 
On first launch the dashboard starts with one empty account. Open **Settings**, add your social handles, then import your stats (see below).
 
## Scripts
 
| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and build the site into `dist/` |
| `npm run preview` | Serve the built site locally |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler without building |
| `npm run format` | Format all files with Prettier |
| `npm run format:check` | Check formatting without changing files |
| `npm run check` | Type-check, lint and check formatting in one go |
 
## Getting your own data in
 
The dashboard doesn't connect to social platforms directly. You collect the numbers yourself and load them from a file.
 
1. Collect stats for an account, for example with Apify scrapers, Claude in Chrome, or your own platform exports.
2. In **Settings → Import stats**, choose the account, then download the **template** or copy the ready-made **prompt for Claude**. Both describe the exact file layout.
3. Choose your stats file. A preview shows what will change and lists anything skipped.
4. Confirm the import.
 
An import replaces only the followers, posts and hashtag results that are in the file, plus the "data as of" date. Your ideas, notes, handles and tracked hashtags are never touched.
 
To move your work to another computer or browser, use **Settings → Backup and restore**. Export saves accounts, ideas and notes to one JSON file, and Import restores it.
 
## Project structure
 
```
src/
├── components/
│   ├── layout/      Shell, sidebar, top bar, account switcher, bottom tab bar
│   └── ui/          Cards, tables, badges, modals, side panels, charts
├── config/          Sidebar navigation
├── data/            Starting account (and a demo file with sample accounts)
├── i18n/            i18next setup and the en, es and ca translation files
├── lib/             Stats, insights, planner, trends, dates, backup and import logic
├── sections/        One folder per area: analytics, planning, trends, settings
├── store/           Zustand stores: accounts, planner and interface state
└── types/           Shared TypeScript types
```
 
## Deployment
 
The build output in `dist/` is a plain static site with no server code and no routing rules, so any static host works, for example Netlify or Cloudflare Pages.
 
```bash
npm run build
```
 
- **Build command:** `npm run build`
- **Output directory:** `dist`
- `public/_headers` adds basic security headers on hosts that support it, such as Netlify and Cloudflare Pages.
 
To put a login screen in front of the dashboard, use Cloudflare Pages with Cloudflare Access. A password check written into the page itself can be bypassed, so don't rely on one.
 
## Good to know
 
- **Data lives in your browser.** Accounts, ideas and notes are saved in the browser's local storage. They are not synced between devices or people, and clearing site data erases them. Export a backup now and then.
- **Insights are rule-based.** The "what's working" and "what's not" cards come from simple calculations on your imported posts, such as best weekday and best format. They need at least five posts to say anything.
- **Notion is a link only.** The Calendar shows the ideas planned in this app. The Open in Notion button links to your database, but nothing is read from Notion.
- **Post thumbnails aren't shown yet.** Cover image links are stored on imported posts, but no page displays them.
- **Scraped data is public data only.** Check each platform's terms before using scraped numbers for client work.