# Smart Attendance System

A production-ready attendance prototype with facial verification, geolocation checks, and an admin dashboard.

## Features

- **Biometric verification** using `face-api.js` in the browser
- **Immediate attendance** on first valid face match
- **Admin dashboard** for students, face images, and sessions
- **Supabase** for database, storage, and authentication
- **Mobile-first** camera flow for student phones
- **Geolocation** proximity validation

## Quick start

1. Copy env and add your **anon JWT** from Supabase → Settings → API:

```bash
cp .env.example .env
# edit .env:
# NEXT_PUBLIC_SUPABASE_URL=https://jtzsjlshhdgejkaptbsp.supabase.co
# NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

2. In Supabase SQL Editor, run [`supabase/setup-all.sql`](./supabase/setup-all.sql)

3. Auth setup (required for login):
   - Authentication → Providers → Email → **disable Confirm email**
   - Authentication → Users → Add user (`admin@school.edu` / your password) with **Auto Confirm User**

4. Install and run:

```bash
pnpm install
pnpm run setup:models
pnpm run verify:supabase
pnpm run dev
```

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for Vercel production setup.

## Routes

| Route | Purpose |
|-------|---------|
| `/attend` | Student entry (session code) |
| `/attend/[id]` | Face verification portal |
| `/login` | Admin authentication |
| `/dashboard` | Session management |
| `/dashboard/students` | Student & face image admin |
| `/api/health` | Supabase connectivity check |

## Tech stack

- Next.js 16, React 19, TypeScript, Tailwind CSS
- Supabase (Postgres, Storage, Auth)
- face-api.js
- Vercel (deployment)

## License

MIT
