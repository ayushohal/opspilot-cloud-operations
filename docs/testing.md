# Testing

## Commands and observed results

| Check | Observed result |
| --- | --- |
| `npm ci` and `npm run setup` | Passed from copies of the submission manifests and lockfiles in a clean temporary directory |
| `npm test` | 5 tests passed, covering registration input, PATCH validation, IDs, role guards, hashing, and cookie/JWT settings |
| `npm run test:atlas` | 7 tests passed, counting the suite and its six named workflows. Verified repeatable seeding, authentication, role changes, incident and service CRUD, dashboard aggregates, resource and deployment records, activity, logout, and persistence after closing and reopening the MongoDB client |
| `npm run build` | Vite production build passed |
| `node --check` on backend JavaScript | All 16 files passed |
| Standalone API startup | `GET /api/health` succeeded against an isolated Atlas database, both directly and through Vite preview |
| Seed CLI and backend restart | Seed CLI inserted demonstration records into an isolated Atlas database. An incident created through the UI remained readable after the API process restarted. |
| Edge browser smoke test | Passed sign-in and registration, dashboard charts, incident creation, resolution and deletion, service and deployment lists, inventory, activity, user navigation, logout, and viewer navigation at 390 px. |

The initial integration run found the cluster’s database name length limit. The suite now uses a shorter random name and the rerun passed.

## Atlas isolation

Set `TEST_MONGODB_URI` in the backend environment and run `npm run test:atlas`. The test user must be able to create, use, and drop an isolated test database. If you deliberately use the development cluster, set `OPSPILOT_TEST_USE_DEV_CLUSTER=1` to let the suite use its connection URI. Verification used this opt-in. The suite constructs its own random `opspilot_test_*` database name, checks that it differs from `DB_NAME`, and drops only the generated test database. It generates temporary passwords and a signing secret for tests.

On PowerShell, use `$env:OPSPILOT_TEST_USE_DEV_CLUSTER = '1'` for the current session. A missing test connection fails the integration command with a setup message. A cluster that restricts database creation or deletion needs separate test credentials.

## Manual checklist

1. Seed Atlas, run both servers, and sign in with the chosen admin account. Check that dashboard metrics match the incident and service lists.
2. Register a new account. As a viewer, check that records are readable and management actions are unavailable.
3. Promote the viewer to engineer. Sign in as that user, create an incident, assign it to an engineer, and move it through Investigating to Resolved. Add resolution notes and confirm the activity entry.
4. As admin, add and edit a service, test a duplicate, and delete a disposable service. Search and filter services by environment and health.
5. As admin, add a demonstration deployment and a simulated resource. Check the deployment table, inventory summary, filtering, and detail pages.
6. Add enough records to paginate a list. Try a search with no matches and an invalid detail URL. Confirm the UI reports empty and error states.
7. Reload an authenticated page, sign out, and attempt to revisit the protected address. Confirm the login page opens.
8. Restart the API, sign in, and confirm records and activity are still present. At desktop and mobile widths, check the navigation, forms, and horizontal table scroll.
