# TrimTime: barbershop appointment reminders

A school prototype that aims to cut no-shows at small barbershops and salons in the Philippines. Customers book
online with only a name and mobile number and get SMS or Messenger confirmations and reminders in English,
Tagalog or Ilocano. Our innovation is the **self-filling waitlist**: when someone cancels, the freed slot is
texted to the people waiting, and the first to reply YES gets it, with no calls from staff.

Built with Next.js 16 (React 19), Tailwind CSS, and Supabase (optional), and deployable to Vercel.

## Run it

```
npm install
npm run dev
```

Open http://localhost:3000. With no `.env.local`, data is stored in `.data/db.json`, so no accounts are needed.
Sample data loads automatically on first run. **All names, numbers and accounts in it are made up.**

### Demo sign-in (sample accounts, for the prototype only)

| Role | Email | Password | Can see |
|---|---|---|---|
| Owner | `owner@kantocuts.test` | `owner1234` | Everything, both branches |
| Staff | `staff@kantocuts.test` | `staff1234` | Schedule, customers, waitlist, messages; Cubao branch only |

Change or remove these before any real use (Settings → Team), and set `SESSION_SECRET`.

## Pages

| Page | Who it's for |
|---|---|
| `/book` | Customer: pick a branch, service, barber, day and time; or join the waitlist on a full day |
| `/a/<link>` | Customer: their own booking link (sent in every message): confirm, cancel, change time, pay a deposit, see past visits and the loyalty card |
| `/privacy` | Customer: privacy notice (Data Privacy Act of 2012) |
| `/login` | Owner and staff sign-in |
| `/dashboard` | Staff: day and week calendar, appointment details and status, walk-in and phone-in booking |
| `/customers` | Staff: customer list with visits, no-shows, notes, history, loyalty; owner can erase a customer |
| `/waitlist` | Staff: everyone waiting, by day |
| `/messages` | Staff: every message with delivery status (sent / failed), SMS parts and cost; retry failed ones |
| `/phone` | Demo tool: each customer's phone, to read messages and reply as the customer |
| `/reports` | Owner: no-shows before vs after, weekly trend, busiest days and hours, messages and cost, CSV exports |
| `/settings` | Owner: branches, services, barbers and hours, days off, reminder timing, templates, deposits, loyalty, team, billing, backup |

## The 5 MVP core features and their acceptance criteria

These are the features the rubric asks us to test. Everything else is supporting or "future" scope.

| # | Feature | Acceptance criterion (how to test it) |
|---|---|---|
| 1 | Online booking without an account | A tester books in **under 60 seconds** (the success screen shows the time taken). Booking a taken slot is **always refused** (0 double bookings in 20 attempts). |
| 2 | Automatic reminders | Every appointment booked more than 24 h ahead gets the first (24 h) and second (2 h) reminder: **20 of 20** test bookings, using the demo clock. |
| 3 | Reply YES / NO | Replying YES/OO/OPO/WEN or NO/HINDI/HAAN updates the calendar **within 5 seconds** (it refreshes every 5 s). |
| 4 | Self-filling waitlist | When a booking is cancelled at least 30 minutes ahead and someone is waiting, offers go out **with no staff action**, and the first YES gets the slot. A second YES is told politely that the slot is gone. |
| 5 | No-show report | Reports shows the no-show rate **before vs after** going live, pesos lost, and **slots and pesos recovered** by the waitlist. |

## Full feature list and where to find each one

**Customer:** book by service, barber, date and time (`/book`) · no account, just name and mobile · confirmation
message · first and second reminders · reply YES/NO · reschedule or cancel from the booking link · booking history
on the link · message language (English, Tagalog, Ilocano) · privacy consent checkbox.

**Staff:** day and week calendar · walk-in and phone-in entry (**Walk-in / phone booking** button) · service list
with length and price · barber profiles and working hours · days off and holidays (whole shop, one branch, or one
barber) · status tracking: Booked, Confirmed, Completed, Cancelled, No-show · double-booking prevention (also
enforced by the database with Supabase) · waitlist · customer list with notes and no-show count.

**Messaging:** SMS (Semaphore) and Messenger (simulated) · editable templates per language · reminder timing
settings · delivery status and retry · reply handling.

**Reports and admin:** no-show rate before/after · busiest days and hours · messages sent and SMS cost · CSV export
(opens in Excel) · owner and staff roles · backup download and restore · privacy notice, consent, and erasing a
customer's data on request.

**Business and future features (prototype versions):** subscription billing with GCash / Maya · deposit for repeat
no-shows · loyalty card · multiple branches. **All payments are simulated: no money moves and no account details are
collected.** A real version would use a licensed payment gateway (for example PayMongo or Xendit).

## Demo script for the pitch (about 4 minutes)

1. Sign in as the owner. In the sidebar's **Demo clock** box, press **Reset demo data**.
2. **Reports:** the no-show rate before vs after TrimTime and the pesos lost. This is the problem and the proof.
3. **Schedule → Week:** the fully booked day (always the day after tomorrow, at Cubao) and any holidays.
   Open the full day: two people are on the waitlist.
4. Click any appointment that day, then **Cancel and offer to waitlist**. A notice says how many people were offered the slot.
5. **Customer phones:** open a waitlisted customer, read "Good news! A slot just opened…", and tap **YES**.
   Back on the schedule, the slot is marked "Filled from waitlist" and **Recovered by waitlist** goes up.
6. **Deposit rule:** on `/book`, book with the sample number **0917 000 1005** (customer C05, 3 past no-shows).
   The customer is asked for a ₱100 deposit; pay it (simulated GCash) on the booking link.
7. Demo clock **+1d**, then **+2h**: the first and second reminders go out (see **Messages**).
8. **Settings → Messages & reminders:** switch to Tagalog or Ilocano to show the editable templates.

## Use Supabase instead of the local file

1. Create a free project at supabase.com.
2. SQL Editor, then paste and run `supabase/schema.sql`. (Upgrading from an older TrimTime database? Run
   `supabase/reset.sql` first; it deletes all TrimTime tables.)
3. Copy `.env.example` to `.env.local` and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
   (Project Settings, then API). Restart `npm run dev`.

The service role key is used only on the server (API routes) and must never be put in browser code.
Row Level Security is turned on with no public policies, so the public anon key cannot read customer data.
Supabase returns at most 1,000 rows per request by default: raise **Max rows** (Project Settings → API) to
50,000 so reports and exports see all the sample data.

## Deploy to Vercel

Import the project on vercel.com, add the same environment variables plus `SESSION_SECRET` (a long random text)
and `APP_URL` (your site address, used in message links), and deploy. Use Supabase on Vercel: without it,
data lives in a temporary file and is lost when the server restarts.

`vercel.json` runs `/api/tick` once a day (the most the free Hobby plan allows). Set `CRON_SECRET` so only Vercel can call it.
During demos, reminders are also sent every few seconds while the schedule or phone page is open.
A real shop would need a per-minute schedule (for example Supabase `pg_cron`, or a paid Vercel plan).

## Real SMS (optional)

Set `SMS_MODE=live` and `SEMAPHORE_API_KEY` (semaphore.co, a Philippine SMS gateway; each SMS uses paid credits).
SMS customers then also get real texts. A failed send shows as **Failed** in Messages with a Retry button.
Replies still go through the phone simulator, because receiving real SMS replies needs a separate inbound number.

## Known limits (worth stating in the paper)

- Messenger is simulated. Meta only allows free-form business messages within 24 hours of the customer's last
  message; reminders sent days ahead need approved message templates and a reviewed Facebook app.
- GCash / Maya payments (deposits and subscription) are simulated.
- The Ilocano templates are a draft and **must be checked by a native speaker** before real use.
- A NO reply cancels the customer's next upcoming appointment.
- Blocking a day off does not cancel bookings already on that day; staff should move them.
- The demo clock and "Reset demo data" are for presentations only and should be removed in a real deployment.
- The privacy notice is sample text. A real shop should have it reviewed and name its own Data Protection Officer.

## Where the code is

- `src/lib/`: all the logic, one topic per file: `booking` (book, walk-in, waitlist sign-up, booking link),
  `schedule` (open times, working hours, days off), `reminders`, `replies`, `waitlist`, `messaging`, `templates`,
  `config` (shop settings), `auth`, `customers`, `reports`, `exports` (CSV, backup), `admin`, `seed`, `store`.
- `src/app/api/`: the API routes the pages call.
- `src/app/book`, `src/app/a/[token]`, `src/app/privacy`: customer pages. `src/app/login`: sign-in.
- `src/app/(staff)/`: the staff screens; each folder's `screen.tsx` holds the screen.
- `src/components/`: shared UI (badges, forms, sidebar, settings sections, walk-in form).
- `src/app/globals.css`: the colors and fonts, in one place.
- `supabase/schema.sql`: the database tables.

AI disclosure: this prototype was built with help from Claude (Anthropic). Disclose this in your submission, as the course requires.
