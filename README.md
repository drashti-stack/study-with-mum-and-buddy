# Study with Mum and Buddy

A parent and child app for daily homework, classwork, notes, pictures, PDFs, and exam preparation.

## Stack

- Next.js (App Router) and React
- PostgreSQL with Prisma
- Tailwind CSS
- Signed httpOnly session cookies and role checks on every API route

## Run it locally

1. Create a project at [Supabase](https://supabase.com). In the Supabase dashboard, open **Connect** and copy the Prisma connection strings. The database password is under **Project Settings → Database**. It is not the anon key.

2. Copy the environment file and set `AUTH_SECRET`:

```bash
cp .env.example .env
```

Use the same Supabase values on this machine and on Vercel. The names include the `STORAGE` prefix.

- `STORAGE_POSTGRES_PRISMA_URL` is the **transaction pooler** string, port `6543`, with `sslmode=require&pgbouncer=true&connection_limit=1`.
- `STORAGE_POSTGRES_URL_NON_POOLING` is the **session pooler** string, port `5432`, with `sslmode=require`. Migrations use this URL. Use the session pooler, not `db.<project-ref>.supabase.co`, so Vercel can reach the database over IPv4.
- `NEXT_PUBLIC_STORAGE_SUPABASE_URL` is the project URL, and `NEXT_PUBLIC_STORAGE_SUPABASE_ANON_KEY` is the anon key.

Leave `BLOB_READ_WRITE_TOKEN` unset. Pictures and PDFs are stored in Postgres, so uploads work on Vercel. Each file must be 4 MB or smaller.

3. Create the tables and sample family:

```bash
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Who | Email | Password |
| --- | --- | --- |
| Mum | mother@learninghub.local | Mother123! |
| Kiddo | child@learninghub.local | Child123! |

Dates use Asia/Kolkata unless `NEXT_PUBLIC_APP_TIMEZONE` is set. Uploaded files are served only to a signed-in parent or child.

Re-running the seed replaces the sample tasks and both accounts.

## Deploy on Vercel

1. In the Vercel project, open **Settings → Environment Variables**.
2. The Supabase integration already provides `STORAGE_POSTGRES_PRISMA_URL`, `STORAGE_POSTGRES_URL_NON_POOLING`, `NEXT_PUBLIC_STORAGE_SUPABASE_URL`, and `NEXT_PUBLIC_STORAGE_SUPABASE_ANON_KEY`. Prisma uses the first two.
3. Add `AUTH_SECRET` as a long random string. Add `NEXT_PUBLIC_APP_TIMEZONE` as `Asia/Kolkata`.
4. Delete `DATABASE_URL` and `DIRECT_URL` if they still point at the old Aiven database (`*.aivencloud.com`). Supabase does not replace those. The build uses `STORAGE_POSTGRES_PRISMA_URL` and `STORAGE_POSTGRES_URL_NON_POOLING` when they exist, and only falls back to `DATABASE_URL` for a local database.
5. Picture and PDF uploads are saved in Postgres. A Vercel Blob store is optional: set `BLOB_READ_WRITE_TOKEN` only if you need files larger than 4 MB.
6. Deploy the project. The build runs `prisma generate`, `prisma migrate deploy`, and `next build`.
7. Seed the family once from your computer. `.env` needs the same two Postgres URLs:

```bash
npx prisma db seed
```

### Phone notifications (optional)

Without these settings the app works normally; the "Remind me" buttons just stay hidden.

1. Generate keys once on your computer: `npx web-push generate-vapid-keys`.
2. In Vercel, add `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (public key), `VAPID_PRIVATE_KEY` (private key), `VAPID_SUBJECT` (`mailto:` plus your email), and `CRON_SECRET` (any long random string). Redeploy.
3. On the child's phone, tap **Remind me** at the bottom of the Today screen. On Mum's phone, turn it on in **Settings**. iPhones only allow notifications after the app is added to the Home Screen (Share → Add to Home Screen) and opened from there.

The child gets a notification when Mum adds a task, a message, a "please redo" or a treat, plus a daily reminder if work is unfinished. Mum gets one when a task is finished.

Mum ticks the reminder times (2:45 pm, 3:00 pm, then hourly to 8 pm; 2:45 and 3:00 are on at first), the days, and a holiday pause in **Settings**. `vercel.json` has one daily cron job per time (`/api/cron/reminders/1445`, `/1500`, `/1600` … `/2000`, scheduled in UTC for India time); only the times Mum ticked send. On Vercel's Pro plan each job runs on the minute. On the Hobby plan Vercel runs each job somewhere within its hour, so 2:45 and 3:00 may arrive anywhere between about 2:30 and 3:30. For exact times on Hobby, use a free scheduler such as cron-job.org to call `https://<your-site>/api/cron/reminders/1445` (and `/1500`) at those times with the header `Authorization: Bearer <CRON_SECRET>`. If you change `NEXT_PUBLIC_APP_TIMEZONE`, change the cron times in `vercel.json` to match.

Change the passwords in `prisma/seed.ts` before that seed if the site will be on the public internet. The sign-in page hides the sample passwords in production. Do not run the seed again later: it replaces the accounts and tasks.
