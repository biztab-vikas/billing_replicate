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

## 4. Check logs and stop

From the repository root:

```bash
docker compose --env-file .env.local-docker -f compose.local.yaml ps
docker compose --env-file .env.local-docker -f compose.local.yaml logs --tail=100 api
docker compose --env-file .env.local-docker -f compose.local.yaml logs --tail=100 web
docker compose --env-file .env.local-docker -f compose.local.yaml logs --tail=100 db
docker compose --env-file .env.local-docker -f compose.local.yaml down
```

Alternatively, stop the services with `./stop-local.sh`, or stop, rebuild and start them again with `./restart-local.sh`. For a non-default port, use the same `LOCAL_PORT` when restarting, for example `LOCAL_PORT=8090 ./restart-local.sh`.

Stopping removes the containers and network, but keeps the database volume. Run `bash start-local.sh` to start again. Do not add `-v` or delete the volume unless you deliberately want to erase local database data. Do not delete or regenerate `.env.local-docker` while keeping the volume: PostgreSQL retains the original password. If the file is lost, restore it or recover/reset the database password deliberately.

## 5. Troubleshooting

- **Docker unavailable:** Start Docker Desktop/the Docker service, and confirm your user has permission to run `docker info`.
- **Port already allocated:** Stop the other application or start with a different `LOCAL_PORT` as shown above.
- **Build fails:** Check internet access for Docker Hub and package registries; inspect the error in the terminal. The frontend build may take a few minutes initially.
- **API/database unhealthy:** Run the log commands above. If the password file is missing but the volume exists, restore the original file rather than creating a new password.
- **No test login after an interrupted first start:** Run `bash start-local.sh` again; it seeds only when there are no users. For an existing database, the seed is not reapplied automatically.

To import a SQL dump, first back up the local database and verify the dump's PostgreSQL compatibility. Importing a dump can replace existing data; confirm the target and restore strategy before doing so.
