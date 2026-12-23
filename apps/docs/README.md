# Tramus Docs

User documentation for Tramus, built with [Fumadocs](https://fumadocs.dev) on Next.js.

```bash
bun run dev   # http://localhost:3001 (or `bun run dev` at the repo root)
```

- Pages live in `content/docs/*.mdx`; sidebar order is in `content/docs/meta.json`.
- MDX components (`Callout`, `Cards`, `Steps`, ...) are registered in `components/mdx.tsx`.
- Branding (colors, font, square corners) is in `app/global.css`.
- Built in: search (`/api/search`), `llms.txt`, `llms-full.txt`, and each page as
  Markdown at `/docs/<page>.md`.

## Environment

| Variable               | Used for                                     |
| ---------------------- | -------------------------------------------- |
| `NEXT_PUBLIC_DOCS_URL` | This site's URL (metadata, sitemap, robots)  |
| `NEXT_PUBLIC_APP_URL`  | The Tramus app the "Open Tramus" link opens  |

## Deploying on Vercel

Create a Vercel project from this repo with **Root Directory** set to `apps/docs`.
Set `NEXT_PUBLIC_DOCS_URL` there, and in the web app's project, so its "Docs" links
point at the deployment.
