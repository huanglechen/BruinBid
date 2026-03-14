# BruinBid — React + Express + SQLite

Create React App frontend + Express API backed by SQLite. During development, `/api/*` requests are proxied to the API.

## Quick Start

1) Install dependencies

```
npm install
```

2) Start frontend and backend together

```
npm run dev
```

3) (Optional) Seed sample data for the API

```
npm run seed:init
```

### Admin access

- The API uses component tokens. In strict mode, include `X-Access-Token: admin-dev-token` (or your `ADMIN_COMPONENT_TOKEN`) when hitting admin routes.
- Admin users are just users with `role='admin'`.
- Create an admin user without resetting data: `make admin-user` (prompts for email/password, hashes the password, and promotes or creates the user).
- Or reseed entirely (will wipe existing data): `npm run seed:reset` (includes `admin@example.com` / `Password1!`).

- Frontend: http://localhost:3000
- API: http://localhost:4000 (proxied from the frontend)

## Environment Variables

Copy `.env.example` to `.env` and fill in values:

```bash
cp .env.example .env
```

### Required for Production

- **JWT_SECRET** — Secret key for signing JWT tokens. **Must be strong and random in production.**
  - Generate a secure secret: `openssl rand -base64 32`
  - Default (development only): `dev-secret-change-in-production`

### Optional Configuration

- **JWT_EXPIRES_IN** — Token lifetime (default: `7d`)
- **PORT** — API port (default: `4000`)
- **QUIET_LOGS** — Suppress startup logs
- **DB_FILE** — Custom DB file path (default: `./bruinbid.db`)
- **ACCESS_CONTROL_MODE** — `permissive` or `strict` (default: `permissive`)
- **WEB_COMPONENT_TOKEN** — Web client token (default: `web-dev-token`)
- **ADMIN_COMPONENT_TOKEN** — Admin token (default: `admin-dev-token`)
- **PUBLIC_COMPONENT_TOKEN** — Optional read-only token

### Security Notes

- `.env` is ignored—never commit secrets.
- In production set a strong `JWT_SECRET`.
- Prefer `ACCESS_CONTROL_MODE=strict` for production.
- Use strong, unique component tokens.

## Authentication

JWT protects authenticated API calls:

- Login: `POST /api/login` with email and password.
- Server returns a JWT and user payload.
- Frontend sends `Authorization: Bearer <token>` on requests.
- Server verifies and derives user identity from the token.
- User-facing operations use the JWT subject, not client-supplied IDs.

This prevents IDOR (Insecure Direct Object Reference) attacks where clients could manipulate user IDs in requests.

## Architecture

### Entity relationship diagram
Key entities and relationships aligned to `server/db/schema.sql`. (Follow the format https://mermaid.js.org/syntax/entityRelationshipDiagram.html and https://drawio-app.com/erd/)

```mermaid
%%{init: {
  "theme": "base",
  "er": {
    "entityPadding": 18,
    "minEntityWidth": 420,
    "useMaxWidth": false
  },
  "themeVariables": {
    "primaryColor": "#f8fafc",
    "primaryBorderColor": "#1f2937",
    "primaryTextColor": "#0b132b",
    "lineColor": "#1f2937",
    "secondaryColor": "#e5e7eb",
    "tertiaryColor": "#cbd5e1",
    "edgeLabelBackground": "#ffffff"
  }
}}%%
erDiagram
    direction TB

    USERS ||--o{ AUCTIONS : ""
    USERS ||--o{ BIDS : ""
    AUCTIONS ||--o{ BIDS : ""
    AUCTIONS }o--|| CATEGORIES : ""
    AUCTIONS ||--o{ IMAGES : ""
    USERS ||--o{ MESSAGES : ""
    AUCTIONS }o--o{ MESSAGES : ""
    USERS ||--o{ NOTIFICATIONS : ""
    AUCTIONS }o--o{ NOTIFICATIONS : ""

    USERS {
        int user_id PK
        string username
        string email
        int balance
    }
    CATEGORIES {
        int category_id PK
        string name
    }
    AUCTIONS {
        int auction_id PK
        int seller_id FK
        int category_id FK
        string title
        string status
        int starting_bid
        int current_bid
        datetime end_time
        int min_increment
    }
    BIDS {
        int bid_id PK
        int auction_id FK
        int bidder_id FK
        int amount
        datetime timestamp
    }
    MESSAGES {
        int message_id PK
        int sender_id FK
        int receiver_id FK
        int auction_id FK
        string content
        datetime sent_at
    }
    NOTIFICATIONS {
        int notification_id PK
        int user_id FK
        int auction_id FK
        string message
        boolean is_read
    }
    IMAGES {
        int image_id PK
        int auction_id FK
        string image_url
    }
```

### Bid flow sequence diagram
Lifecycle for placing a bid, showing where validation, balance management, and notifications occur.

```mermaid
sequenceDiagram
  participant User as Browser user
  participant React as React UI (AuctionDetail)
  participant API as Express /api/bids
  participant DB as SQLite

  User->>React: Enter bid and submit
  React->>API: POST /api/bids {auction_id, bidder_id, amount}
  API->>API: Check token scope "write:bids"
  API->>DB: Validate auction status, min_increment, seller guard
  DB-->>API: Auction + bidder balance
  API->>DB: Insert bid and update auctions.current_bid
  API->>DB: Debit bidder and update balance
  API->>DB: Refund prior highest bidder (if any)
  API->>DB: Insert notifications for bidder, seller, outbid user
  API-->>React: 201 + bid payload (or error)
  React-->>User: Show confirmation or validation error
```

## Scripts

- `npm run dev` — start API (`server/index.js`) + CRA dev server together
- `npm run server` — start the Express API only
- `npm run start` — start the CRA frontend only
- `npm run build` — CRA production build
- `npm run test:all` — runs core tests in parallel, then e2e, acceptance, stress
  - Core (parallel): `npm run test:unit` + `npm run test:auth` + `npm run test:access-control`

### Testing

- Default: `npm test` — unit, e2e, acceptance, and stress suites.
- Unit/integration: `npm run test:unit`
- E2E: `npm run test:e2e`
- Acceptance: `npm run test:acceptance` (auto-starts API on port 4000)
- Stress (Artillery): `npm run test:stress` (auto-starts API on port 4000 with `test.db`; override target via args)
- Access control: `npm run test:access-control`
- Auth middleware: `npm run test:auth`

Stress runs ramp to ~60 arrivals/second against `/api/health`, `/api/auctions`, and `/api/bids?auction_id=1` to exercise availability. The run fails if SLAs are not met: max error rate under 1%, p95 under 800ms, p99 under 1200ms.

## API

Implemented in `server/index.js:1` using `better-sqlite3`.

- `GET /api/health` → `{ ok: true }`
- `GET /api/auctions` → list auctions `[ { auction_id, title, status, current_bid, starting_bid, end_time, seller, category }, ... ]`

Example:

```
curl http://localhost:4000/api/health
curl http://localhost:4000/api/auctions
```

## Component-based access control (optional)

Routes declare scopes and are guarded with component tokens. Defaults stay permissive for local dev/tests; enable strict enforcement via `ACCESS_CONTROL_MODE=strict`.

- Tokens (set via env): `WEB_COMPONENT_TOKEN` (default `web-dev-token`, full app access), `ADMIN_COMPONENT_TOKEN` (default `admin-dev-token`, all scopes), `PUBLIC_COMPONENT_TOKEN` (optional read-only token for health/list endpoints).
- Request header: `Authorization: Bearer <token>` or `X-Access-Token: <token>`.
- Example: `ACCESS_CONTROL_MODE=strict WEB_COMPONENT_TOKEN=mytoken npm run server` then `curl -H "Authorization: Bearer mytoken" http://localhost:4000/api/auctions`.
- Scopes used: `read:health`, `read:auctions`, `write:auctions`, `read:bids`, `write:bids`, `read:users`, `write:users`, `read:notifications`, `write:notifications`, `read:messages`, `write:messages`.

## Frontend

`src/App.js:1` is the SPA shell with routing:

- Loads auctions from `GET /api/auctions`
- Shows title, status, current bid, end time, seller, category

`package.json:1` sets a development proxy to `http://localhost:4000`, so the frontend can `fetch('/api/...')` without CORS hassle.

## Database

- SQLite database file: `bruinbid.db` at the project root.
- WAL mode is enabled; you may see `bruinbid.db-wal` and `bruinbid.db-shm`.
- Consider ignoring `*.db`, `*.db-wal`, `*.db-shm`.

Checkpoint (optional) if you need to shrink or safely copy the DB while the server is stopped:

```
# from code (already supported):
# db.pragma('wal_checkpoint(TRUNCATE)')

# from sqlite3 CLI
sqlite3 bruinbid.db "PRAGMA wal_checkpoint(TRUNCATE); VACUUM;"
```

## Database Schema

The server initializes the SQLite schema on boot from `server/db/schema.sql:1`, enabling foreign keys and creating tables if they don’t exist. Reference schema:

```sql
-- Pragmas used at startup
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- =========================
--  USERS
-- =========================
CREATE TABLE users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    balance INTEGER DEFAULT 100 CHECK(balance >= 0),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login DATETIME
);

-- =========================
--  CATEGORIES (optional)
-- =========================
CREATE TABLE categories (
    category_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL
);

-- =========================
--  AUCTIONS
-- =========================
CREATE TABLE auctions (
    auction_id INTEGER PRIMARY KEY AUTOINCREMENT,
    seller_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    starting_bid INTEGER NOT NULL CHECK(starting_bid >= 0),
    current_bid INTEGER,
    end_time DATETIME NOT NULL,
    status TEXT DEFAULT 'active' CHECK(status IN ('active', 'closed')),
    winner_id INTEGER,
    category_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (seller_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (winner_id) REFERENCES users(user_id),
    FOREIGN KEY (category_id) REFERENCES categories(category_id)
);

-- =========================
--  BIDS
-- =========================
CREATE TABLE bids (
    bid_id INTEGER PRIMARY KEY AUTOINCREMENT,
    auction_id INTEGER NOT NULL,
    bidder_id INTEGER NOT NULL,
    amount INTEGER NOT NULL CHECK(amount > 0),
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    refunded BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (auction_id) REFERENCES auctions(auction_id) ON DELETE CASCADE,
    FOREIGN KEY (bidder_id) REFERENCES users(user_id)
);

-- =========================
--  MESSAGES
-- =========================
CREATE TABLE messages (
    message_id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    auction_id INTEGER,
    content TEXT NOT NULL,
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_read BOOLEAN DEFAULT FALSE,
    thread_id TEXT,
    deleted_by_sender BOOLEAN DEFAULT FALSE,
    deleted_by_receiver BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (sender_id) REFERENCES users(user_id),
    FOREIGN KEY (receiver_id) REFERENCES users(user_id),
    FOREIGN KEY (auction_id) REFERENCES auctions(auction_id)
);

-- =========================
--  IMAGES
-- =========================
CREATE TABLE images (
    image_id INTEGER PRIMARY KEY AUTOINCREMENT,
    auction_id INTEGER NOT NULL,
    image_url TEXT NOT NULL,
    uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (auction_id) REFERENCES auctions(auction_id) ON DELETE CASCADE
);

-- =========================
--  NOTIFICATIONS
-- =========================
CREATE TABLE notifications (
    notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    auction_id INTEGER,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (auction_id) REFERENCES auctions(auction_id)
);
```

Verify via sqlite3 CLI:

```
sqlite3 bruinbid.db ".tables"
sqlite3 bruinbid.db ".schema auctions"
```

## Project Structure (high level)

- `server/index.js` — API entrypoint
- `server/app.js` — Express app + routes
- `server/db/index.js` — SQLite connection + schema loader
- `server/db/schema.sql` — schema definitions
- `server/routes/*` — route handlers (health, auctions, bids, users, messages, notifications, uploads)
- `server/seed.js` — seed/reset script
- `src/App.js` — SPA shell and routing
- `src/components/*` — shared UI
- `src/features/*` — feature modules and API callers
- `src/hooks/useAsync.js` — async data helper
- `src/lib/fetcher.js` — JSON fetch helper
- `src/context/AuthContext.jsx` — auth context
- `src/assets/` — static assets
- `package.json` — scripts and CRA dev proxy

## Notes

- If `better-sqlite3` fails to install, swap to the `sqlite3` driver as a fallback.
- CRA docs: https://facebook.github.io/create-react-app/docs/getting-started
