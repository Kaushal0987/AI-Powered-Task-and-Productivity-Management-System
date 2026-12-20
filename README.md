# AI-Powered Task & Productivity Management System

This project will help users organize tasks, track progress, and generate task descriptions or actionable steps. The current development foundation connects a React frontend, an Express API, and MongoDB. The [development plan](DEVELOPMENT_PLAN.md) covers accounts, task management, progress tracking, and AI suggestions.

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
node --env-file=.env index.js
```

Copy the environment file on first setup. If you already have a `server/.env` file, keep using it. Express waits for MongoDB before listening and prints the database name when it connects.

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

## Configuration

| Setting | Where to set it | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | `server/.env` | MongoDB connection string. The example uses the local `task_productivity` database. |
| `PORT` | `server/.env` | Optional Express port. Defaults to `3000`. |
| `API_PROXY_TARGET` | PowerShell environment before starting Vite | Optional proxy target. Defaults to `http://127.0.0.1:3000`. Set it if Express uses a different port. |

Keep credentials in your local `server/.env`. Git ignores that file. Commit only the example with local defaults or placeholders.
