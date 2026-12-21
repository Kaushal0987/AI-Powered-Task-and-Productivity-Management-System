# AI-Powered Task & Productivity Management System

This project will help users organize tasks, track progress, and generate task descriptions or actionable steps. The current version supports registration, sign-in, and a private dashboard through a React frontend, an Express API, and MongoDB.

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

## Configuration

| Setting | Where to set it | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | `server/.env` | MongoDB connection string. The example uses the local `task_productivity` database. |
| `PORT` | `server/.env` | Optional Express port. Defaults to `3000`. |
| `SESSION_SECRET` | `server/.env` | Random secret used to sign session cookies. Keep it stable across restarts. |
| `API_PROXY_TARGET` | PowerShell environment before starting Vite | Optional proxy target. Defaults to `http://127.0.0.1:3000`. Set it if Express uses a different port. |

Keep credentials in your local `server/.env`. Git ignores that file. Commit only the example with local defaults or placeholders.
