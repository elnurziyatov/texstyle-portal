# TexStyle B2B Portal

[![CI/CD](https://github.com/elnurziyatov/texstyle-portal/actions/workflows/deploy.yml/badge.svg)](https://github.com/elnurziyatov/texstyle-portal/actions/workflows/deploy.yml)

**English** · [O‘zbekcha](README.uz.md)

A demo wholesale portal. Shops browse the catalogue, see live stock and place orders; warehouse staff move the orders through their stages. The pages are in Uzbek.

**Stack:** Node.js 20 · Express · EJS · Nginx · pm2 · Docker · GitHub Actions · AWS EC2

## What it does

- Catalogue with category filter and live stock
- Shop accounts, basket, checkout and order history
- Warehouse panel for changing an order's status
- JSON API for products and stock, a health check and a status page

## How it works

```mermaid
flowchart LR
    Browser --> Nginx[Nginx on EC2] --> App[Express app under pm2]
    App --> Pages[EJS pages]
    App --> API[JSON API]
    Pages --> Store[db/store.js]
    API --> Store
    Store --> File[(JSON file)]
    GH[GitHub Actions] -- tests, then SSH deploy --> App
```

- **Storage is one JSON file.** Every read and write goes through `db/store.js`, so moving to PostgreSQL would change only that module. That move is planned, not done.
- **Sessions.** Passwords are hashed with bcrypt. Without `SESSION_SECRET` the app creates a random secret at each start; it never uses a fixed one, because this repository is public.
- **Deploys.** A pull request runs the tests. A push to `master` runs them again and then updates the server over SSH.

## Run it

```bash
git clone https://github.com/elnurziyatov/texstyle-portal.git
cd texstyle-portal
npm ci
npm run seed
npm start
```

Open http://localhost:3000. `npm run seed` replaces all data with the sample data.

With Docker:

```bash
docker build -t texstyle-portal .
docker run -d -p 3000:3000 -e SESSION_SECRET=change-me texstyle-portal
```

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `SESSION_SECRET` | random at each start | Signs the session cookie. Set a long random value on a server |
| `DEMO_PASSWORD` | `texstyle2026` | Password of `demo@retailer.co.uk`, used by `npm run seed` |
| `ADMIN_PASSWORD` | `warehouse2026` | Password of `admin@texstyle.co.uk`, used by `npm run seed` |
| `PORT` | `3000` | HTTP port |
| `DATA_DIR` | `db/data` | Folder of the JSON file |

The default passwords are public and appear on the login page. Set your own before you put real data in.

The deploy job needs two repository secrets: `HOST` (server address) and `SSH_KEY` (private key).

## Main routes

| Route | Purpose |
|---|---|
| `/catalogue`, `/cart`, `/dashboard` | Shop pages |
| `/admin` | Warehouse panel, admin only |
| `/api/products`, `/api/products/:id`, `/api/stock/:sku` | JSON API |
| `/health`, `/status` | Health check and status page |

## Tests

```bash
npm test
```

The tests start the real server with a temporary data folder. They cover sign-in, admin access, redirects and stock after an order.

## Known limits

- The JSON file suits one server process. It has no transactions.
- Sessions are kept in memory, so a restart signs everyone out.
- Forms have no CSRF tokens; the session cookie is `SameSite=Lax`.
