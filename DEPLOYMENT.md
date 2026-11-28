# Production Deployment Guide

Deploy **Attendly** on **Vercel** with **Supabase** (database + storage + auth).

Current project ref: `jtzsjlshhdgejkaptbsp`

## 1. Supabase setup

1. Open: [https://supabase.com/dashboard/project/jtzsjlshhdgejkaptbsp](https://supabase.com/dashboard/project/jtzsjlshhdgejkaptbsp)
2. **Settings → API** — copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** JWT (starts with `eyJ...`) → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. **SQL Editor** — paste and run all of [`supabase/setup-all.sql`](./supabase/setup-all.sql)
   - Creates tables, RLS, `face-images` storage bucket, and demo students
4. **Authentication → Providers → Email**
   - Disable **Confirm email** (prototype)
   - Save
5. **Authentication → Users → Add user**
   - Email: `admin@school.edu` (or your admin email)
   - Password: set a strong password you will remember
   - Enable **Auto Confirm User**
   - Save

## 2. Environment variables

### Local (`.env`)

```env
NEXT_PUBLIC_SUPABASE_URL=https://jtzsjlshhdgejkaptbsp.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...your-anon-jwt...
```

### Vercel

Project → Settings → Environment Variables (Production + Preview):

| Name | Value |
|------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://jtzsjlshhdgejkaptbsp.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon JWT from Supabase API settings |

Rebuild after changing env vars (`NEXT_PUBLIC_*` are baked in at build time).

## 3. Face recognition models

```bash
pnpm run setup:models
```

`pnpm run build` also runs this automatically so `/models` is present in production.

## 4. Local development

```bash
pnpm install
pnpm run setup:models
pnpm run dev
```

| URL | Purpose |
|-----|---------|
| http://localhost:3000/login | Admin login |
| http://localhost:3000/dashboard | Sessions |
| http://localhost:3000/dashboard/students | Students + face images |
| http://localhost:3000/attend | Student attendance |

Verify config:

```bash
pnpm run verify:supabase
```

## 5. Deploy to Vercel

1. Push the repo to GitHub (ensure `.env` is gitignored).
2. Import the project in [Vercel](https://vercel.com).
3. Add the env vars from section 2.
4. Deploy (build runs `setup:models` then `next build`).

> **HTTPS required** for camera and geolocation on student phones.

## 6. Auth troubleshooting (Invalid email or password)

1. Confirm you are in project **jtzsjlshhdgejkaptbsp** (not an old paused project).
2. Confirm the user exists under **Authentication → Users**.
3. Reset the password on that user.
4. Ensure the user is **Confirmed** (Auto Confirm when creating).
5. Disable **Confirm email** under Email provider.
6. Restart the app after updating `.env` (`pnpm run dev` or rebuild for `pnpm start`).
7. Prefer `NEXT_PUBLIC_SUPABASE_ANON_KEY` (JWT) over only the publishable key.

## 7. Admin workflow

1. Log in at `/login`.
2. Go to **Dashboard → Students**.
3. Add a student and upload clear front-facing photos.
4. Click **Refresh Model**.
5. Create an attendance session.
6. Students join via `/attend` with the session code.

## 8. Architecture

```
Student phone → /attend → face-api.js (browser)
                        → Supabase (sessions, students, attendance)
Admin browser → /dashboard → Supabase Auth + Storage
Vercel        → Next.js app hosting
```
