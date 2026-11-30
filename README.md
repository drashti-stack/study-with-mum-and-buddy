# Study with Mum and Buddy

A parent and child app for daily homework, classwork, notes, pictures, PDFs, and exam preparation.

## Stack

- Next.js (App Router) and React
- PostgreSQL with Prisma
- Tailwind CSS
- Signed httpOnly session cookies and role checks on every API route

## Run it locally

1. Start Postgres:

```bash
docker compose up -d
```

2. Copy the environment file and set `AUTH_SECRET`:

```bash
cp .env.example .env
```

Use the same database URL for `DATABASE_URL` and `DIRECT_URL` on this machine. Leave `BLOB_READ_WRITE_TOKEN` unset so pictures and PDFs stay in `storage/uploads`.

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

1. Create a Postgres database (Neon or Vercel Postgres).
2. Put the pooled connection string in `DATABASE_URL`. For Prisma with a pooler, append `?sslmode=require&pgbouncer=true&connection_limit=1` if those parameters are not already there.
3. Put the direct, non-pooled connection string in `DIRECT_URL`. Migrations use this URL.
4. Set `AUTH_SECRET` to a long random string.
5. Set `NEXT_PUBLIC_APP_TIMEZONE` to `Asia/Kolkata`, or another IANA timezone.
6. Create a Vercel Blob store and set `BLOB_READ_WRITE_TOKEN`. Pictures and PDFs are private and are still opened only through the signed-in file route. Without this token, uploads cannot be kept on Vercel.
7. Import the project. The build runs `prisma generate`, `prisma migrate deploy`, and `next build`.
8. Seed the family once from your computer, with the production URLs in the environment:

```bash
npx prisma db seed
```

Change the passwords in `prisma/seed.ts` before that seed if the site will be on the public internet. The sign-in page hides the sample passwords in production. Do not run the seed again later: it replaces the accounts and tasks.
# study-with-mum-and-buddy
