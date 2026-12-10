# Keep Tabs

An Android app that keeps tabs on everything I own: what each thing costs me, and all the information about it in one place. Expenses and notes live in the same categories, so *Car › Golf 6* holds its fuel and service costs **and** its insurance expiry date, oil change reminders, upgrade ideas and tyre size.

Built with **React Native + Expo** in plain JavaScript, with a local **SQLite** database.

## Why

- Expense apps force a fixed structure and need every payment typed in by hand, so I stop using them.
- Note apps mix everything together; the note about the car's insurance gets lost between shopping lists and I never think to look.

Keep Tabs puts both into one tree of categories that's as deep or as flat as I want, and is built to need as little typing as possible.

## Features

- **Nested categories, any depth**: *Car › Golf 6 › Fuel*, or just *Tools* with nothing inside. Add, rename, recolour, move (with everything inside) and delete. Nothing forces a sub-category: expenses and notes can go at any level.
- **Archive spaces**: archive a space you no longer use (a sold car) from its ⋯ menu. It disappears from Home and the category pickers but stays in totals and search with all its expenses and notes; **Spaces › Archived spaces** lists them to open or unarchive.
- **Roll-up totals**: each category shows its own expenses plus everything below it, for this month, this year or all time, with a 6-month bar chart.
- **Monthly budgets**: give a space a monthly amount (it covers everything inside it). Its page and Home card show a progress bar, and Home's *Needs attention* says when a space goes over.
- **Quick expense entry**: amount, category (searchable by full path, e.g. "golf fuel"), date, shop and note. The **+** button preselects the category you're looking at.
- **Recurring expenses**: rent, subscriptions, insurance. Set **Repeats** to monthly or yearly when adding an expense; due ones are added on launch (missed months are caught up, the 31st stays the month's last day). See or stop them in **Settings › Recurring expenses**.
- **Notes in every category**, four kinds:
  - **Dates**: insurance expiry, inspection, vignette, oil change. Countdown, colour-coded when it's close or overdue, and notifications before the date at 9:00; pick per note under **Remind me** (on the day, 1, 3, 7, 14 or 30 days before, any combination; new dates default to 14 and 2 days before). Repeating dates (yearly, every 6 months...) stay overdue until you tap **Renewed**, which moves them to the next date.
  - **To-dos** with a checkbox.
  - **Wishlist**: upgrades and items to buy, with a link, price and priority. **Bought** turns it into an expense.
  - **Plain notes**: tyre sizes, part numbers, VIN, contacts.
- **Checklists in notes**: any note can hold a checklist (packing list, service items); tick, add, reorder or remove items in the editor, and the note row shows progress like *3/7*.
- **Pinned notes**: pin the ones you look up often (tyre size, VIN, door code); they come first in their space and sit in a strip on Home.
- **Suggested notes for new spaces**: name a new space "BMW", "Apartment" or "Dog" and it offers the usual notes (insurance, inspection, vignette, oil change, tyre size...) to tick and add in one tap. Dates are filled in later.
- **Monthly summary**: on the 1st at 9:00 a notification shows last month's total, the top 3 spaces and the change from the month before; tapping it opens Home. Switch it off in **Settings › Monthly summary**.
- **Upcoming**: every date across all categories in one list, plus open to-dos and the wishlist.
- **Payment capture (Revolut)**: a bank notification like "€12.40 at Shell" is parsed into amount, currency and shop, lands in an **Inbox**, and a notification asks *which category?* with quick-pick buttons that work without opening the app.
- **Merchant memory**: once a shop has a category, its next payments are filed automatically (or only suggested, if you prefer). In **Merchant rules** you can search shops, move one to another category, switch it between auto / suggest / always ask, or forget it.
- **Photos on notes**: take or pick photos (insurance policy, receipt, a part's label); they're copied into the app so they survive gallery clean-ups.
- **Search** across categories, notes (title, text, links) and expenses (shop, note).
- **Export and restore**: expenses as CSV, or a full JSON backup, through the share sheet. **Restore from backup** checks the file and replaces what it contains (an older backup leaves newer things like recurring expenses alone). Photo files are never deleted by a restore; photos from another phone show as missing.
- **First-launch intro**: three short cards (spaces, notes and dates, Revolut capture), shown once on a fresh install and skippable.
- **Private**: everything stays on the phone. No account, no server, no analytics.

## Payment capture setup

Capture uses Android's notification listener (`modules/payment-listener`, a small local Expo module; everything after it is JavaScript). After installing, open **Settings › Turn on notification access** and switch Keep Tabs on. Only Revolut's notifications are read. On Android 13+ sideloaded apps may need **App info › ⋮ › Allow restricted settings** first. Without a real payment, **Settings › Test notification** runs the same flow on pasted text.

## How it works

- **Data**: one SQLite database (`src/db.js`) with `categories` (a tree via `parent_id`), `expenses`, `notes`, `inbox`, `merchant_rules` and `recurring`. Money is stored as integer cents, days as `YYYY-MM-DD` strings. Schema changes are versioned migrations.
- **Totals**: one `GROUP BY category` query per range, then rolled up the tree in JS (`rollUp` in `src/tree.js`).
- **Parsing payments** (`src/capture/parse.js`): finds an amount with a currency symbol or code on either side, handles `12,40` / `1,234.56` / `1 234,56`, takes the shop from "at …" / "to …" or the notification title, and skips money coming in, refunds, top-ups and transfers between own accounts.
- **Merchant keys** (`src/capture/merchants.js`): "LIDL 1234 SOFIA BG" and "Lidl Sofia" both become `lidl sofia`, so rules survive small variations.
- **Reminders** (`src/reminders.js`): planned as single scheduled notifications and re-planned after every note change, so nothing runs in the background.

## Project structure

```
App.js                     app shell: tabs, back button, navigation, editor sheets
index.js                   entry point; registers the notification button task
src/db.js                  SQLite schema, migrations, starter categories
src/repo.js                all queries (categories, budgets, expenses, recurring, notes, inbox, rules, search, backup/restore)
src/state.js               shared data context and settings
src/tree.js                category tree helpers (paths, roll-up totals, moves)
src/budget.js              monthly budgets against rolled-up totals
src/summary.js             monthly summary notification text
src/notes.js               note kinds, due dates, renewals, reminder dates
src/checklist.js           checklist items inside notes (parse, edit, progress)
src/templates.js           suggested notes for new spaces (car, motorcycle, home, pet)
src/intro.js               first-launch intro cards and the fresh-install check
src/recurring.js           recurring expense dates (catch-up without month-end drift)
src/money.js, dates.js     formatting and parsing
src/capture/               payment parsing, merchant memory, capture flow
src/reminders.js           notifications (date reminders, "which category?")
src/actions.js             notification button handling
src/export.js              CSV and JSON backup, picking a backup to restore
src/backup.js              checking a backup and merging it with tables it doesn't contain
src/photos.js              note photos (picker, app-private copies, deleting only removed ones)
src/components/            editors (expense, note, category), pickers, list rows
src/screens/               Home (hub), space pages, Upcoming, Inbox, Search, Settings, Rules, Recurring
modules/payment-listener/  Android notification listener -> headless JS task (index.js)
test/                      unit tests for the pure logic (node --test)
```

## Development

```bash
npm install
npm test                 # unit tests (tree, money, dates, notes, parser, merchant rules, backup, recurring, budgets)
npx expo start           # dev server (needs a development build: SQLite and notifications are native)
```

## Building an APK

```bash
npx eas-cli build --platform android --profile preview          # Expo cloud
npx eas-cli build --platform android --profile preview --local  # on this PC
```

Builds are signed with a local keystore (`credentialsSource: local` in `eas.json`); `credentials.json` points to it and is not committed.
