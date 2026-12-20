# Development Plan

## AI-Powered Task & Productivity Management System

Build a responsive web app where users can register, sign in, manage their own tasks, see their progress, and use AI to draft descriptions or break work into actionable steps.

The workspace is empty, so this plan assumes a greenfield, single-user-per-account MVP. Team workspaces, reminders, and calendar integrations are outside the scope of this release.

## 1. Architecture

| Layer | Choice | Responsibility |
| --- | --- | --- |
| Frontend | React with Vite and React Router | Registration, login, dashboard, task forms, filters, and AI suggestions |
| Backend | Node.js and Express | REST API, authentication, validation, ownership checks, task queries, and AI integration |
| Database | MongoDB with Mongoose | User accounts, sessions, and tasks |
| AI | Server-side provider adapter with a deterministic mock | Generate a draft description or a short list of steps through the same API contract |

Use one Git repository with `client/` and `server/`. In production, serve the frontend and API under one origin. During development, proxy `/api` from Vite to Express so the browser uses the same request paths in both environments.

| Directory | Contents |
| --- | --- |
| `client/src/pages/` | Login, registration, and dashboard pages |
| `client/src/features/` | Task and AI workflows, including feature-specific components |
| `client/src/components/` | Shared controls, dialogs, and loading, empty, and error states |
| `client/src/api/` | Shared API client and request error handling |
| `server/src/routes/` | Express route definitions |
| `server/src/middleware/` | Session authentication, validation, and error handling |
| `server/src/models/` | Mongoose schemas and indexes |
| `server/src/services/` | Task queries, statistics, and AI provider adapters |

## 2. Data and behavior

| Record | Fields and rules |
| --- | --- |
| User | Unique normalized email, password hash, IANA time zone, and timestamps. Default the time zone from the browser at registration and allow a user to set it manually if detection fails. |
| Task | Required owner ID and title. Optional description, category label, and due date. Priority is low, medium, or high. Status is to do, in progress, or done. Include timestamps. Default new tasks to medium priority and to do. |
| Session | Store server-side sessions in MongoDB with an expiry. Keep only the session identifier in the browser cookie. |

- A user can own many tasks. Set the owner from the authenticated session. Scope every task read, update, delete, and aggregate query by owner. Use the same 404 response for missing tasks and tasks owned by another account.
- Treat categories as a single optional label per task. Trim and normalize labels for matching, and build the filter options from the user's saved tasks.
- Store deadlines as date-only values in `YYYY-MM-DD` format. A task is overdue when its deadline is before today's date in the account's time zone and its status is open. A task due today becomes overdue the next day.
- Search task titles and descriptions. Combine search with status, priority, and category filters. Support sorting by due date, priority, and last updated. Put undated tasks last in due-date sorts and add an ID tie-breaker for stable pagination.
- Show account-wide totals, counts by status, overdue count, and completion percentage calculated as done divided by total. Display 0% when there are zero tasks. Label the summary so users can distinguish it from the filtered task list.
- Index normalized email uniquely and start task indexes with owner ID for the default list order and status-based queries. Review further indexes against real query patterns.

## 3. API contract

| Method and route | Behavior |
| --- | --- |
| `POST /api/auth/register` | Validate input, create an account, and start a session |
| `POST /api/auth/login` | Validate credentials and start a new session |
| `GET /api/auth/me` | Return the signed-in profile for dashboard initialization |
| `POST /api/auth/logout` | Invalidate the session and clear the cookie |
| `GET /api/tasks` | Return a paginated list with validated search, filter, and sort parameters |
| `POST /api/tasks` | Create a task for the signed-in user |
| `GET /api/tasks/:id` | Fetch one task owned by the signed-in user |
| `PATCH /api/tasks/:id` | Update only allowed fields on an owned task |
| `DELETE /api/tasks/:id` | Delete an owned task |
| `GET /api/tasks/stats` | Return account-wide dashboard counts and completion percentage |
| `GET /api/tasks/categories` | Return category options derived from the user's saved tasks |
| `POST /api/ai/suggestions` | Generate a description or a list of steps from bounded task draft input |

Register the literal task routes before the ID route. Use consistent success and error payloads, with field-level validation errors where applicable. Use 400 for invalid input, 401 for a missing or expired session, 404 for unavailable tasks, 409 for a duplicate account, and 429 when a rate limit is reached. Return actionable error messages and keep internal details in server logs.

Hash passwords with a maintained password-hashing library. Use an HTTP-only session cookie with SameSite protection and Secure enabled in production. Rotate the session identifier at sign-in, protect state-changing routes against CSRF, and rate-limit authentication and AI requests. Validate request bodies, IDs, and query parameters on the server, including field lengths, date validity, enum values, and page-size limits.

## 4. AI workflow

1. Offer **Draft description** and **Break into steps** in the task editor. Send the selected mode with the task title and any relevant text from the form.
2. Validate the request on the server. Use a bounded provider timeout and validate that the response contains a description or a list of actionable steps.
3. Show a pending state and disable duplicate submissions. On failure, keep the current task draft and offer a retry.
4. Preview the suggestion with an option to apply or dismiss it. Applying steps inserts an editable checklist into the task description for this MVP. Save only when the user submits the task form.
5. Use `AI_MODE=mock` for a reproducible local demo without credentials. Use `AI_MODE=provider` to enable the external API. Require the provider key in that mode and surface provider failures through the standard error response.

## 5. Implementation milestones

| Milestone | Work | Acceptance criteria |
| --- | --- | --- |
| 1. Foundation | Initialize Git, scaffold the client and server, connect MongoDB, and add environment examples, dev scripts, formatting, and linting. | A fresh clone can start both services using the documented commands and example configuration. |
| 2. Accounts and access | Add user and session models, registration and login APIs, auth screens, protected dashboard routing, and logout. | A user can register, sign in, reload the dashboard with an active session, and sign out. Guests and expired sessions cannot access private endpoints. |
| 3. Task management | Build the task schema, ownership-scoped CRUD endpoints, list and form components, and deletion confirmation. Implement priority, status, categories, and deadlines. | Users can create, view, edit, and delete their tasks on mobile and desktop. A second account cannot read, modify, or delete the first account's tasks. |
| 4. Search and progress | Add combined filters, search, sorting, pagination, category options, and progress cards. Refresh the list and summary after mutations, including when the last task on a page is deleted. | The list returns the expected results for combined filters. Progress and overdue counts match known test data after creation, updates, and deletion. |
| 5. AI assistance | Implement the mock adapter first, connect the preview and apply flow, and add the provider adapter if credentials are available. | Both AI actions work in mock mode without a key. Timeout, invalid response, and rate-limit states preserve the task draft. Exercise the provider flow if credentials are available. |
| 6. Release verification | Run API and UI checks, review keyboard and mobile interactions, verify the production build, and complete the README. | The demo works from a fresh clone. Authentication, task management, statistics, and AI pass the checks below. |

Keep Git commits focused on working increments, such as `chore: scaffold client and API`, `feat: add session-based authentication`, and `feat: add AI task suggestions`. Commit the lockfile and environment examples. Ignore local environment files and generated output.

## 6. Verification and handoff

- **API integration checks** cover registration, duplicate email, invalid login, session expiry, cross-account task access, invalid task inputs, combined filters, sorting, pagination, statistics, and both AI modes using controlled provider responses.
- **Dashboard checks** cover the full account and task flow, filter combinations with zero results, empty dashboards, network errors, responsive layouts, keyboard operation, and AI preview, apply, dismiss, and retry.
- **Date checks** cover due today, yesterday, no deadline, completed overdue tasks, and date rollover in the stored account time zone.
- **Configuration checks** cover missing required settings, server-only secrets, and successful startup in mock mode with no API key.
- **README** includes prerequisites, install and start commands, MongoDB setup, features, technologies, architecture, core data model, API summary, environment variables, tests, and major technical decisions. Document `MONGODB_URI`, `SESSION_SECRET`, `PORT`, `AI_MODE`, and provider credentials and model settings where applicable.

The release is ready when a new user can follow the README, start the app in mock mode, register, manage tasks, find them with filters, see accurate progress, and apply an AI suggestion to a task.
