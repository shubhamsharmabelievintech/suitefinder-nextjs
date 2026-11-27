# SuiteFinder

SuiteFinder rebuilt as a website and an API (JavaScript only). WordPress (`../suitefinder`) is still used for the parts
that are not rebuilt yet and as the source of the data that is copied to MongoDB.

| Folder | What it is | Address |
|---|---|---|
| [frontend/](frontend/) | Next.js website (App Router, Tailwind) | http://localhost:3000 |
| [backend/](backend/README.md) | Node.js + Express API, MongoDB | http://127.0.0.1:4000 |
| `docs/` | Internal documentation (kept on the developer's computer, not in Git) | |

```
Browser  ->  Next.js (3000)  ->  Express API (4000)  ->  MongoDB
             pages, /api forwarded                   ^
                                  npm run migrate ---+---  local WordPress (MySQL)
```

The browser only talks to port 3000; `/api/...` is forwarded to the backend, so login cookies stay on one address.

## Requirements
- Node.js 22 or newer
- MongoDB on this computer
- XAMPP (Apache and MySQL) for `npm run migrate`, pictures and the pages that are still WordPress

## First time
```bash
npm run install:all
# copy backend/.env.example to backend/.env and frontend/.env.example to frontend/.env.local, then fill them in
npm run migrate
```

## Daily use
```bash
npm run dev              # backend and website together
npm run dev:backend      # only the API
npm run dev:frontend     # only the website
npm test                 # backend tests (use their own test databases)
npm run mail             # test e-mails and SMS codes
npm run build            # production build of the website; the backend must be running
```

Production: `npm run start:backend` and `npm run start:frontend`.

## Notes
- This folder is inside XAMPP `htdocs`; `.htaccess` blocks Apache from serving it. Do not remove it while the folder lives there.
- `cacheComponents` is enabled in `frontend/next.config.mjs`: data is read on each request unless cached with `use cache`.
- `frontend/scripts/build-theme-css.mjs` rebuilds the page styles from the WordPress theme.
