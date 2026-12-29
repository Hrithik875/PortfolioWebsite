# Hrithik M: portfolio

Personal portfolio of Hrithik M, live at https://hrithikm.vercel.app.

## Stack
Next.js (App Router), React 19, TypeScript, Tailwind CSS v4, GSAP, Framer Motion, Lenis, Three.js with React Three Fiber, Vercel Analytics. The contact note form uses Upstash Redis (rate limiting) and the Telegram Bot API.

## Prerequisites
Node.js 22 or later and npm.

## Install and run
    npm ci
    cp .env.example .env.local
    npm run dev

## Commands
| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit and component tests |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check |

`npm install` also runs `scripts/patch-next.js`, which patches a React key warning inside Next.js. Check it after each Next.js upgrade.

## Environment variables
| Name | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_HERO_3D` | public | `true` selects the 3D home hero |
| `NEXT_PUBLIC_SITE_URL` | public | Origin for canonical URLs, sitemap and social cards |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | server | Note form rate limit |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | server | Note form delivery |

## Deploy (Vercel)
Set the variables above in the project settings, then deploy. Security headers are in `vercel.json`.

## Layout
    src/app/         routes, metadata, sitemap, robots, API
    src/components/  UI, grouped by section
    src/data/        portfolio content
    src/lib/         shared helpers
    public/          static assets
    tests/           Vitest suites
