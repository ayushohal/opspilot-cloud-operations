# OpsPilot

OpsPilot is a MERN demonstration workspace for small engineering teams that need one place to track service health, triage incidents, and review operational changes. It stores application data in MongoDB Atlas. Deployment history, cloud resources, and costs are demonstration data. OpsPilot has no connection to cloud infrastructure or billing accounts.

## Features

- Register, sign in, and manage workspace roles.
- Review database-derived incident and service metrics, severity and status charts, and recent activity.
- Create, assign, search, filter, update, resolve, and delete incidents according to role.
- Maintain services across development, staging, and production.
- Review demonstration deployments and simulated inventory costs.
- Trace changes through a searchable, persistent activity log.

## Stack and structure

React, Vite, JavaScript, React Router, Axios, Tailwind CSS, Recharts, and Lucide React power the client. Node.js, Express, the official MongoDB driver, dotenv, bcryptjs, JWT, Zod, Helmet, CORS, and Morgan power the API. Node’s test runner and Supertest cover the backend.

```text
OpsPilot/
├── client/
│   ├── src/{components,context,hooks,layouts,pages,services,utils}/
│   └── package.json, package-lock.json, vite.config.js
├── server/
│   ├── config/, middleware/, repositories/, routes/
│   ├── scripts/, services/, tests/, utils/, validators/
│   └── app.js, server.js, test-db.js, .env.example, package.json, package-lock.json
├── docs/
├── scripts/Use-OpsPilotNode.ps1
└── README.md, package.json, package-lock.json
```

The browser calls same-origin `/api` routes. Vite proxies these calls in development. Express authenticates, authorizes, and validates each request before issuing MongoDB queries through a shared client. See [architecture](docs/architecture.md) for the collection design and transaction behavior.

## Local setup

Use Node.js **22.24.0** and npm **10.9.9**, the versions used for verification. On the existing Windows setup, run `& .\scripts\Use-OpsPilotNode.ps1` from the root in each new PowerShell session. With Node and npm already on your path, the repository scripts also work outside that setup.

```sh
npm ci
npm run setup
```

Create an Atlas database user with read/write access to the intended application database. Add your development IP to Atlas Network Access. Use Atlas’s driver connection string and URL-encode reserved characters in credentials. When starting from a clean checkout, copy `server/.env.example` to `server/.env`. If a file already exists, add any missing settings in place.

| Setting | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string. Keep this server-side. |
| `DB_NAME` | Application database name, for example `opspilot`. |
| `JWT_SECRET` | Independently generated signing secret. Use at least 32 characters. |
| `PORT` | API port, default `5000`. |
| `CLIENT_URL` | Browser origin, default `http://localhost:5173`. Match the browser address exactly. |
| `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` | Chosen administrator credentials, required only when seeding. |
| `TEST_MONGODB_URI` | Atlas connection string for the optional integration suite. |

Generate a signing secret locally with `node -p "require('node:crypto').randomBytes(32).toString('hex')"` and paste the output into your private configuration. Keep it out of Git and screenshots. If the API port differs from `5000`, set the client’s `API_PROXY_TARGET` to the API address before starting Vite. The client does not need the Atlas URI or JWT secret.

## Run, seed, and sign in

```sh
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The API readiness endpoint is `GET /api/health`. Run `npm run server` and `npm run client` separately when needed.

To seed, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` privately in the backend environment and run `npm run seed`. Use a strong password of at least 10 characters and at most 72 UTF-8 bytes. Sign in with the same email and password. Repeated runs preserve existing records and admin passwords. A seed email already used by a non-admin account causes the seed to fail.

| Role | Permissions |
| --- | --- |
| Viewer | Read application records. Public registration always creates a viewer. |
| Engineer | Viewer access plus incident creation, assignment, edits, and resolution. |
| Admin | Engineer access plus incident deletion, service CRUD, deployment and resource creation, and user role management. |

An admin can promote a registered user from **Users**. Sessions use an eight-hour HttpOnly JWT cookie. The API checks the current role in MongoDB on protected requests.

## API overview

The API exposes `/api/auth/{register,login,logout,me}`, `/api/dashboard/stats`, `/api/incidents`, `/api/services`, `/api/deployments`, `/api/resources`, `/api/activity`, and `/api/users`. See the [API reference](docs/api-documentation.md) for request bodies, response shapes, filters, and error codes.

## Verification

```sh
npm test
npm run test:atlas
npm run build
```

The unit tests and production build require no database. The Atlas suite creates and drops a randomly named `opspilot_test_*` database. See [testing](docs/testing.md) for configuration, actual results, and the manual checklist. A read-only connectivity check is available with `node server/test-db.js`.

## Screenshots

- Dashboard with seeded metrics and charts. *Add a verified screenshot here before submission.*
- Incident details and resolution workflow. *Add a verified screenshot here before submission.*
- Resource inventory with its simulation label. *Add a verified screenshot here before submission.*

## Limitations and future work

OpsPilot is a single-workspace assessment demo. Service health and deployment records are entered manually or seeded. Cloud cost and inventory values are simulated. Before opening registration on a public deployment, add login and registration rate limits, account recovery, and email verification. Host the frontend behind a same-origin HTTPS reverse proxy for `/api` and configure SPA fallback for frontend routes.

## AI assistance

Codex assisted with implementation, dependency setup, testing, and documentation. [Code0 usage](docs/code0-usage.md) contains slots for the author’s verified Code0 activities.
