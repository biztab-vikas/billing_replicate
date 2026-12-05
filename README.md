# iTASK frontend

Responsive iTASK workspace built with React, TypeScript, and Vite. The screens follow the supplied BIZTAB UX deck, role JSON, and feature matrix. Sign-in and role lookup use the iTASK FastAPI backend; project, task, and other workspace records continue to use frontend mock data.

## Run locally

For the shared Ubuntu Droplet, see [dev deployment and GitHub Actions setup](deploy/dev/README.md).

Requirements: Node.js 20.11+ or 22+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To create and preview a production build:

```bash
npm run build
npm run preview
```

## Run with Docker

Requirements: Docker Desktop with Docker Compose enabled.

From the repository root, run:

```bash
docker compose up --build
```

Open `http://localhost:8080`. The Compose setup starts the frontend, FastAPI backend, and PostgreSQL database; the backend seeds its test accounts on startup. To stop the containers, press `Ctrl+C`, then run `docker compose down`. The database is kept in a Docker volume between runs.

This configuration is for local development only. It uses a local test database password and the backend's email-only test login, not production authentication.

Quality checks:

```bash
npm run lint
npm run build
```

## Included

- Owner, Contributor, and Reviewer role switcher populated from `src/data/transactionData/iTaskDashboard_v1.json`.
- Separate Owner portfolio, Reviewer queue, and Contributor delivery dashboards.
- The main dashboard has no sidebar. On module screens, a three-line button in the top bar opens a drawer with expandable feature folders and transaction subfolders built from the JSON hierarchy. The drawer list scrolls independently from the page.
- The always-on comment rail is removed. Review and feedback workflows remain available through their role modules.
- Responsive dashboard, project tracker, task tracker, activity, submission, evidence, feedback, notification, review, team, and report screens.
- Search, status filters, pagination, progress/status changes, comments, and create/submit/review forms.
- Role selection is stored for the current browser tab; collapsible sidebar state is stored in local storage.
- Role/module/transaction-specific screen data in `src/transactionsdata/`. Each transaction instance has its own `<transaction-code>.json`; the app reads the selected transaction's data through `src/transactions/transactionData/registry.ts`. Shared starting records are initialized from the corresponding JSON files in `src/data/initialData.ts`.
- Original brief, PPT, and screenshots in `public/reference/` for design traceability.

## Backend connection

The login page submits the backend's BDOC `POST /api/auth/login` request. Run the FastAPI backend and PostgreSQL database on `127.0.0.1:8000`; the Vite development server proxies `/api` there by default. Set `VITE_API_BASE_URL` in `.env` only when the backend uses another origin. The backend README documents database setup and seeded test accounts.

This backend currently checks a registered email and returns assigned roles; it does not verify passwords or issue a token/session. The browser stores the selected role for the current tab only. This is a local testing flow, not production authentication. Workspace data operations other than login remain mock/in-memory.

## Project structure

```text
src/
  app/                 App orchestration, shared types, and helpers
  components/
    layout/            Shared top navigation and role-aware sidebar
    ui/                Shared form controls
    modals/            Shared modal shell; feature form fields stay in feature folders
  data/
    initialData.ts     Initial app state imported from transaction JSON
    transactionData/   Role/module/transaction access configuration
  transactions/
    transactionData/   JSON registry and transaction data lookup
    transactionRouter.ts
    ...                Form-to-model transaction handlers
  transactionsdata/
    <role>/<module>/   Separate <transaction-code>.json files
                       e.g. CON/MPR/VMP/VMP.json
                       
  features/
    activity/           Activity screen, form fields, and types
    dashboard/          Role dashboards
    documents/          Documents and evidence screen
    feedback/           Feedback screen
    notifications/      Notifications screen
    profile/            Profile form fields
    projects/           Project screens, form fields, and types
    reports/            Report screens
    reviews/            Review screen, form fields, workflow, and types
    submissions/        Submission screen, form fields, and types
    tasks/              Task screens, form fields, and types
    team/               Team tracker screen
    workspace/          Shared feature page shell and screen dispatcher
  transactions/         Transaction data, form-to-model handlers, and screen routing
    activity/           Daily activity transaction
    profile/            Profile update transaction
    projects/           Project create transaction
    reviews/            Review decision transaction
    submissions/        Submission transaction
    tasks/              Task create transaction
  services/
    resources/          Per-resource API adapters (projects, tasks, etc.)
                       api.ts is the replaceable backend transport boundary
  styles/               Responsive workspace styling
public/reference/       Supplied UX deck, screenshots, and feature matrix
```

`main.tsx` is the browser entry point. `App.tsx` coordinates role state, navigation, and URL routes. Module dashboards use `/modules/<role>/<module>`; transaction screens use `/transactions/<role>/<module>/<transaction>`. Browser back and forward restore those routes. Screen components remain in `features/<feature>/`, and each transaction's data lives in `src/transactionsdata/<role>/<module>/<code>/<code>.json`; repeated codes under different roles or modules therefore remain separate. `src/transactions/transactionData/registry.ts` resolves the selected transaction JSON. Transaction handlers convert form input into feature data models, while `services/resources/` isolates backend operations by resource. Replace the mock adapter in `services/api.ts` with agreed backend calls when the API contract is ready. The visual components, labels, and styles were kept as they were during this organization.
