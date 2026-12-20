# Architecture

React renders route-based pages and keeps session state in memory. Axios sends requests to the same-origin `/api` path. Vite proxies the path to Express during development and preview. In production, serve `client/dist` and proxy `/api` on the same HTTPS origin, with SPA fallback for React routes.

```mermaid
flowchart LR
  A["React · Router · Recharts"] -->|"Axios /api"| B["Vite proxy or HTTPS reverse proxy"]
  B --> C["Express · JWT · Zod"]
  C -->|"Official driver · one MongoClient per process"| D["MongoDB Atlas"]
```

Express owns authentication, permissions, pagination, input validation, and error mapping. Public registration always creates a viewer. On sign-in the server signs an eight-hour JWT and sets an HttpOnly, SameSite=Lax cookie scoped to `/api`. In production the cookie requires HTTPS. Logout clears the cookie. On protected requests the API fetches the user’s current role from MongoDB. Credentials and password hashes stay on the backend. Mutating browser requests require the configured origin when an Origin header is present.

## Collections and indexes

| Collection | Primary fields | Indexes |
| --- | --- | --- |
| `users` | Normalized email, display name, bcrypt hash, role, timestamps | Unique email, role and name |
| `incidents` | Title, description, severity, status, service and assignee ObjectIds, label snapshots, resolution notes, timestamps | Newest first, status and severity with date |
| `services` | Name, description, environment, status, owner, HTTP(S) endpoint, timestamps | Unique name and environment, creation date |
| `deployments` | Service ObjectId, service and deployer snapshots, environment, version, status, deployment time | Deployment time, environment and status with deployment time |
| `resources` | Simulated name, type, environment, region, status, simulated monthly USD cost | Creation date, type and environment |
| `activity_logs` | Actor and entity ObjectIds, label snapshots, action, type, timestamp | Newest first, entity type with date |

Seedable collections have a partial unique index on `seedKey`, except users, which are keyed by email. The seed uses insert-only upserts to preserve later changes. Application writes that produce activity records use an Atlas transaction so a record and its activity commit together. Service and assignee identity snapshots remain readable in historical records if a reference is renamed or removed. New reference assignments validate the referenced record.

Dashboard counts use aggregation groups over incidents and services, with separate indexed queries for recent lists. The inventory total and type distribution cover the entire inventory, including when a table filter is active. The table endpoints page and sort records on the server. Searches escape regex metacharacters before matching text. For significantly larger datasets, move substring search to an indexed Atlas Search design and consider cursor pagination.

The service status, deployment history, and resource inventory are entered or seeded for the demonstration. The app never talks to a deployment provider, billing system, or cloud account.
