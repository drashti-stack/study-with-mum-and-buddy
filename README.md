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

Use the same two Supabase URLs on this machine and on Vercel.

- `DATABASE_URL` is the **transaction pooler** string, port `6543`, with `sslmode=require&pgbouncer=true&connection_limit=1`.
- `DIRECT_URL` is the **session pooler** string, port `5432`, with `sslmode=require`. Migrations use this URL. Use the session pooler, not `db.<project-ref>.supabase.co`, so Vercel can reach the database over IPv4.

Leave `BLOB_READ_WRITE_TOKEN` unset so pictures and PDFs stay in `storage/uploads`.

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
2. Set `DATABASE_URL` and `DIRECT_URL` to the same Supabase values as in `.env`.
3. Set `AUTH_SECRET` to a long random string.
4. Set `APP_TIMEZONE` and `NEXT_PUBLIC_APP_TIMEZONE` to `Asia/Kolkata`, or another IANA timezone.
5. Create a Vercel Blob store and set `BLOB_READ_WRITE_TOKEN`. Pictures and PDFs are private and are still opened only through the signed-in file route. Without this token, uploads cannot be kept on Vercel.
6. Import the project. The build runs `prisma generate`, `prisma migrate deploy`, and `next build`.
7. Seed the family once from your computer. `.env` already has the Supabase URLs:

```bash
npx prisma db seed
```

Change the passwords in `prisma/seed.ts` before that seed if the site will be on the public internet. The sign-in page hides the sample passwords in production. Do not run the seed again later: it replaces the accounts and tasks.
