# Start iTask locally with Docker Compose

This guide starts the frontend, backend API, and PostgreSQL database on your computer. The local database is independent of DigitalOcean dev and QA.

## 1. Install prerequisites

- Install Docker Desktop (Windows/macOS) or Docker Engine with the Compose plugin (Linux): https://docs.docker.com/get-docker/
- Start Docker Desktop or the Docker service. Confirm `docker compose version` and `docker info` work in a terminal.
- Install Git and OpenSSL. On Windows, run the commands in Git Bash or a Linux shell in WSL with Docker integration enabled.
- Clone the iTask repository and check out the branch you want to run. Open a terminal in the repository root (the directory containing `start-local.sh`).

## 2. Start the app

Run:

```bash
bash start-local.sh
```

The first run downloads base images, builds the frontend and API from the current checkout, generates a private local database password in `.env.local-docker`, and starts all three services. It waits for the API and database health checks and adds test users if the database has no users. Existing roles are not reset on subsequent starts. The password file is ignored by Git; keep it alongside the existing database volume.

Open:

- **Frontend:** http://localhost:8085
- **API and database health:** http://localhost:8085/api/health

The API is accessed through the frontend proxy at `/api/`; it is not published on a separate host port. PostgreSQL is private to the Compose network. Sign in with a seeded test user such as `someswar@biztab.ai`. The current login checks only an email address and is intended for testing. Most project/task data is mock or in-memory and will not be saved to PostgreSQL.

## 3. Start again after code changes

Run `bash start-local.sh` again. It rebuilds the images and recreates containers as needed. This is a production-style local build, so it does **not** hot reload when you edit files. Your local database persists in the `itask-workstation_pgdata` Docker volume.

If port 8085 is already in use, choose another free port for this run:

```bash
LOCAL_PORT=8090 bash start-local.sh
```

Use `http://localhost:8090` instead. Set `LOCAL_PORT=8090` on subsequent Compose commands too, so they reference the same port configuration.

## 4. Stop and restart

From the repository root, stop all three services:

```bash
./stop-local.sh
```

To stop, rebuild the application images, and start all three services again:

```bash
./restart-local.sh
```

For a non-default port, set the port when restarting, for example `LOCAL_PORT=8090 ./restart-local.sh`.

Stopping removes the containers and network, but keeps the database volume. Run `./start-local.sh` to start again. Do not delete the volume unless you deliberately want to erase local database data. Do not delete or regenerate `.env.local-docker` while keeping the volume: PostgreSQL retains the original password. If the file is lost, restore it or recover/reset the database password deliberately.

## 5. Check status and logs

From the repository root:

```bash
docker compose --env-file .env.local-docker -f compose.local.yaml ps
docker compose --env-file .env.local-docker -f compose.local.yaml logs --tail=100 api
docker compose --env-file .env.local-docker -f compose.local.yaml logs --tail=100 web
docker compose --env-file .env.local-docker -f compose.local.yaml logs --tail=100 db
```

## 6. Connect to the local database

The database runs inside the `db` container and is not exposed as a network port on your computer by default. Start the app first with `./start-local.sh`.

### Option A: Connect using the terminal

From the repository root, open the PostgreSQL command prompt:

```bash
docker compose --env-file .env.local-docker -f compose.local.yaml \
  exec db psql -U itask -d itask
```

At the `itask=#` prompt, try:

```sql
SELECT current_database();
\dt
SELECT count(*) FROM users;
\q
```

`\dt` lists tables; `\q` exits PostgreSQL. Commands that change data affect your local database, so take a backup first if you need to preserve its contents.

### Option B: Connect using a database GUI

For a tool such as DBeaver or pgAdmin, temporarily publish PostgreSQL on your computer's loopback interface. Create a file named `compose.local.db-port.yaml` in the repository root containing:

```yaml
services:
  db:
    ports:
      - '127.0.0.1:55432:5432'
```

Then, from the repository root, recreate only the database container with the extra port:

```bash
docker compose --env-file .env.local-docker -f compose.local.yaml \
  -f compose.local.db-port.yaml up -d --no-deps --wait db
```

Use these settings in the GUI:

- **Host:** `127.0.0.1`
- **Port:** `55432` (choose another free host port in the override file if needed)
- **Database:** `itask`
- **Username:** `itask`
- **Password:** the value of `POSTGRES_PASSWORD` in `.env.local-docker`

Keep the password private; do not share the file or commit it. To remove the extra port again, recreate the database container without the override:

```bash
docker compose --env-file .env.local-docker -f compose.local.yaml \
  up -d --no-deps --wait db
```

The database volume remains intact. Starting or restarting with the provided scripts also uses the base Compose file and removes this temporary port mapping. The API may briefly reconnect while the database container is recreated; check http://localhost:8085/api/health afterward.

## 7. Frequently asked questions

### Where is the local database?

PostgreSQL runs in the `db` Docker container on your computer. Its data is stored in the Docker volume `itask-workstation_pgdata`, separate from the DigitalOcean databases. The container must be running to connect.

### Where are the local database credentials?

- **Database:** `itask`
- **Username:** `itask`
- **Password:** the value after `POSTGRES_PASSWORD=` in `.env.local-docker` in the repository root.
- **GUI host and port:** `127.0.0.1:55432` after enabling the temporary port mapping in section 6.

To view the password on your own computer, run `cat .env.local-docker` from the repository root. Keep the file and password private; do not commit or share them.

## 8. Troubleshooting

- **Docker unavailable:** Start Docker Desktop/the Docker service, and confirm your user has permission to run `docker info`.
- **Port already allocated:** Stop the other application or start with a different `LOCAL_PORT` as shown above.
- **Build fails:** Check internet access for Docker Hub and package registries; inspect the error in the terminal. The frontend build may take a few minutes initially.
- **API/database unhealthy:** Run the log commands above. If the password file is missing but the volume exists, restore the original file rather than creating a new password.
- **No test login after an interrupted first start:** Run `bash start-local.sh` again; it seeds only when there are no users. For an existing database, the seed is not reapplied automatically.

To import a SQL dump, first back up the local database and verify the dump's PostgreSQL compatibility. Importing a dump can replace existing data; confirm the target and restore strategy before doing so.
