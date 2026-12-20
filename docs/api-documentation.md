# API reference

The local backend defaults to port 5000. Browser clients send JSON to same-origin `/api` routes and include the session cookie. Callers using a separate HTTP client can save the cookie from login or registration and send it on later requests.

## Responses

Successful read and write requests return `{ "data": ... }`. Creates return 201. Deletes and logout return 204 with an empty body. A paginated response has `data: { items, page, limit, total, pages }`. Validation and request errors return `{ "error": { "message": "...", "details": [...] } }`. Where supplied, each validation detail has a `field` and `message`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid body, query, ObjectId syntax, or reference |
| 401 | Incorrect credentials, absent session, or invalid or expired session |
| 403 | Role lacks permission or the browser origin is disallowed |
| 404 | Valid ID without a matching document, or unknown route |
| 409 | Unique field conflict, including email or service name in the same environment |
| 413 | JSON body exceeds 32 KiB |
| 500 | Unexpected server error |
| 503 | MongoDB readiness check failed |

## Routes

| Method and route | Access | Body or result |
| --- | --- | --- |
| `GET /api/health` | Public | MongoDB readiness |
| `POST /api/auth/register` | Public | `name`, `email`, `password`. Creates a viewer and starts a session |
| `POST /api/auth/login` | Public | `email`, `password`. Starts a session |
| `GET /api/auth/me` | Signed in | Current public user profile |
| `POST /api/auth/logout` | Public | Clears the session cookie |
| `GET /api/dashboard/stats` | Signed in | Incident totals, severity and status breakdowns, service counts, and recent incidents, deployments, and activity |
| `GET /api/incidents`, `GET /api/incidents/:id` | Signed in | Incident list or detail |
| `POST /api/incidents`, `PATCH /api/incidents/:id` | Engineer, admin | Incident fields below |
| `DELETE /api/incidents/:id` | Admin | Removes the incident and records activity |
| `GET /api/services`, `GET /api/services/:id` | Signed in | Service list or detail |
| `GET /api/services/options` | Signed in | Service IDs, names, and environments for selection |
| `POST /api/services`, `PATCH /api/services/:id` | Admin | Service fields below |
| `DELETE /api/services/:id` | Admin | Removes the service and records activity |
| `GET /api/deployments`, `GET /api/deployments/:id` | Signed in | Demonstration deployment list or detail |
| `POST /api/deployments` | Admin | Demonstration deployment fields below |
| `GET /api/resources`, `GET /api/resources/:id` | Signed in | Simulated inventory list or detail. List also returns `summary.monthlyCost` and `summary.byType` |
| `POST /api/resources` | Admin | Simulated resource fields below |
| `GET /api/activity` | Signed in | Paged audit feed |
| `GET /api/users/assignable` | Engineer, admin | Names, IDs, and roles allowed to receive assignments |
| `GET /api/users` | Admin | Paged public user profiles |
| `PATCH /api/users/:id` | Admin | `role` set to `viewer`, `engineer`, or `admin`. Self-role changes are rejected |

## Bodies and filters

- **Incidents** accept `title`, `description`, `severity`, `status`, optional `assignedTo` and `serviceId` ObjectIds or null, and optional `resolutionNotes`. Severity values are Low, Medium, High, and Critical. Status values are Open, Investigating, Monitoring, and Resolved. List filters are `status` and `severity`. Search matches title, description, and service name.
- **Services** accept `name`, `description`, `environment`, `status`, `owner`, and optional `endpoint` (HTTP(S) URL). Status values are Healthy, Degraded, and Down. List filters are `environment` and `status`. Search matches name and owner.
- **Deployments** accept `serviceId`, `environment`, `version`, `status`, and optional `description`. Status values are Successful, Failed, and In Progress. List filters are `environment` and `status`. Search matches service, version, and deployer.
- **Resources** accept `name`, `type`, `environment`, `region`, `status`, and numeric `monthlyCost`. Types are Virtual machine, Storage bucket, Database, and Network. Status values are Running, Stopped, and Available. List filters are `type` and `environment`. Search matches name and region.
- **Activity** filters by `entityType`, using `user`, `incident`, `service`, `deployment`, or `resource`. Search matches actor, action, and entity name.
- **Users** search matches name and email. Role updates use the current role from the database when authorizing the request.

Environments are Development, Staging, and Production. PATCH accepts a nonempty subset of the create fields. Page defaults are `page=1` and `limit=15`, with `limit` capped at 100. Pass `search` as a URL-encoded string of at most 100 characters.
