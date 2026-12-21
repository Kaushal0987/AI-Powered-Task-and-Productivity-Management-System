# AI-Powered Task & Productivity Management System

This project will help users organize tasks, track progress, and generate task descriptions or actionable steps. The current version supports registration, sign-in, and creating, viewing, editing, and deleting tasks on a private dashboard.

## Prerequisites

- Node.js 24 and npm
- MongoDB Community Server running locally on port `27017`

On Windows, open **Services** and start **MongoDB Server (MongoDB)** if it is stopped.

## Start the API

From the project root in PowerShell, run:

```powershell
Set-Location .\server
npm.cmd ci
Copy-Item .env.example .env
```

Copy the environment file on first setup. If you already have a `server/.env` file, keep using it. Generate a session secret once and put the output on the `SESSION_SECRET=` line in that file.

```powershell
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Then start Express. It waits for MongoDB before listening.

```powershell
node --env-file=.env index.js
```

## Start the frontend

From the project root in a second PowerShell window, run:

```powershell
Set-Location .\client
npm.cmd ci
npm.cmd run dev
```

Open the local URL Vite prints. It usually uses port `5173`.

## Verify the connection

Open `/api/health` on the Vite URL, for example `http://localhost:5173/api/health`. Vite forwards the request to Express. Express returns HTTP 200 and `{"status":"ok"}` while Mongoose is connected. It returns HTTP 503 and `{"status":"unavailable"}` if the database connection is lost.

## Use an account

Open the Vite home page and register with an email address, a password of 15 to 128 characters, and a time zone. The API stores a salted scrypt hash. Sign in with your account to open `/dashboard`. Reloading the dashboard checks the session with the server. Signing out deletes the session from MongoDB.

| Endpoint | Purpose |
| --- | --- |
| `POST /api/auth/register` | Create an account |
| `POST /api/auth/login` | Create a session and set an HTTP-only cookie |
| `GET /api/auth/me` | Return the signed-in profile or HTTP 401 |
| `POST /api/auth/logout` | Delete the session and clear its cookie |

Send `X-CSRF-Protection: 1` with login and logout requests. The frontend supplies this header. The session cookie requires HTTPS in production. For deployment behind an HTTPS reverse proxy, configure Express to trust that proxy.

## Task API

Task endpoints require a signed-in session. The server assigns new tasks to the signed-in user and scopes all queries and changes to that account.

| Endpoint | Purpose |
| --- | --- |
| `POST /api/tasks` | Create a task and return HTTP 201. Send `X-CSRF-Protection: 1` and a JSON body with a `title`. |
| `GET /api/tasks?page=1&limit=20` | List tasks in most recently updated order. The response includes `tasks` and `pagination` with `page`, `limit`, and `hasNext`. |
| `GET /api/tasks/categories` | List the categories used by the signed-in user's tasks. |
| `PATCH /api/tasks/:id` | Update selected fields on an owned task. Send `X-CSRF-Protection: 1` and at least one editable field. |
| `DELETE /api/tasks/:id` | Delete an owned task and return HTTP 204. Send `X-CSRF-Protection: 1`. |

Editable fields are `title`, `description`, `category`, `dueDate` in `YYYY-MM-DD` format or `null`, `priority` (`low`, `medium`, or `high`), and `status` (`todo`, `in_progress`, or `done`). New tasks default to `medium` and `todo`. The dashboard asks for confirmation before deleting a task.

Combine the `q`, `status`, `priority`, and `category` query parameters to narrow the task list. Each search term must match some text in the title or description, regardless of capitalization or word order. In the dashboard, use **Search** to apply what you typed. Category filtering matches the whole label case-insensitively. Sort with `sort=updatedAt`, `sort=dueDate`, or `sort=priority` and `order=asc` or `order=desc`. Tasks without deadlines appear last in either due-date order.

## Configuration

| Setting | Where to set it | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | `server/.env` | MongoDB connection string. The example uses the local `task_productivity` database. |
| `PORT` | `server/.env` | Optional Express port. Defaults to `3000`. |
| `SESSION_SECRET` | `server/.env` | Random secret used to sign session cookies. Keep it stable across restarts. |
| `API_PROXY_TARGET` | PowerShell environment before starting Vite | Optional proxy target. Defaults to `http://127.0.0.1:3000`. Set it if Express uses a different port. |

Keep credentials in your local `server/.env`. Git ignores that file. Commit only the example with local defaults or placeholders.
