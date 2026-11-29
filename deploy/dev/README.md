# Single-Droplet dev deployment

Use an x86-64 Ubuntu 24.04 Droplet. Install [Docker Engine and the Compose plugin](https://docs.docker.com/engine/install/ubuntu/), `jq`, `curl` and `openssl`. Enable Docker on boot. Give a dedicated `deploy` account Docker access (equivalent to root); use a separate key for Actions. Keep SSH key-only. Port 22 must be reachable by your deployment runner and administrators. For a source-IP-restricted firewall, use a runner with static egress and allow that address. Do not open 8080, 8000 or 5432.

## Bootstrap once on the Droplet

As an administrator, create `/opt/itask-dev` owned by the deploy user (`sudo install -d -m 700 -o deploy -g deploy /opt/itask-dev`). Then as `deploy`:

```bash
docker volume create itask-dev-pgdata
cd /opt/itask-dev
(set -C; umask 077; printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)" > db.env)
```

Do not regenerate this file during updates: PostgreSQL initializes the password only for an empty volume. Actions supplies a short-lived package-read token over SSH; no permanent GHCR credential is required on the Droplet.

## GitHub setup

For this Droplet use `deploy@64.227.88.234` as `DEV_SSH_DEST`. Generate a new Actions-only key on your workstation (`ssh-keygen -t ed25519 -N '' -f ~/.ssh/itask-dev-actions` using an unused filename). Install the `.pub` half for `deploy`, then upload the private half directly to the environment secret: `gh secret set DEV_SSH_KEY --repo biztab/itask --env dev < ~/.ssh/itask-dev-actions`. Do not reuse the root login key. For `DEV_KNOWN_HOSTS`, use the IP, a space, and the full public host key from the trusted DigitalOcean console (not just the SHA256 fingerprint).

Protect `dev` and review workflow changes. Create a GitHub Environment called `dev`, limited to that branch. Set environment variables `DEV_SSH_DEST` (e.g. `deploy@dev.example.com`) and `DEV_KNOWN_HOSTS` (the hostname followed by the public host key from `/etc/ssh/ssh_host_ed25519_key.pub`, verified via the Droplet console). Set environment secret `DEV_SSH_KEY` to the dedicated private deploy key; install only its public half in `deploy`'s `authorized_keys`. Allow the repository's workflow to publish GHCR packages.

Push to `dev`. Actions builds both images, runs all three containers on the runner, checks the frontend and database-backed API, then publishes and deploys by digest. Each release has its own directory; `current` points to the last release that passed host health checks. If activation fails after containers changed, explicitly reactivate the previous good release with `bash /opt/itask-dev/current/activate.sh`. For a later rollback run the same script in the desired prior release directory. This rolls back images/config, not database schema or data.

Check the **Deploy dev** workflow in GitHub Actions for the pushed commit to confirm that both the build and deployment jobs succeed.

## First login and access

The API creates missing tables on startup. To initialize the repo's test users once after the first deployment:

```bash
cd /opt/itask-dev/current
docker compose --env-file /opt/itask-dev/db.env --env-file images.env exec -T api python -c 'from app.seed import seed_initial_data; seed_initial_data()'
```

Re-running the seed resets the configured users' roles. The service does not automatically run schema migrations; plan migrations before changing existing columns. Project/task data is still frontend mock data.

Give developers individual SSH accounts/keys without Docker privileges. From a workstation run `ssh -N -L 8080:127.0.0.1:8080 USER@DROPLET` and open http://localhost:8080. Authentication inside the app only checks email, so keep this tunnel or another authenticated perimeter.

## Serve the team at https://dev.biztab.ai

1. At the authoritative DNS provider for `biztab.ai`, add an A record `dev` → `64.227.88.234` (DNS only). Remove any conflicting CNAME or stale AAAA for that name. Permit inbound TCP 80 and 443 in the DigitalOcean and OS firewalls for HTTPS and certificate issuance. Keep 8080 bound to localhost.
2. Install Caddy 2.8+ as an Ubuntu system service. Verify 80/443 are available first. Using `caddy hash-password` interactively, generate a bcrypt hash for each teammate. As root, create `/etc/caddy/itask-dev.users` containing one `username bcrypt_hash` line per user; use ownership `root:caddy` and mode `0640`. Deliver passwords privately. This authenticates every path, including `/api`.
3. Install the supplied `deploy/dev/Caddyfile` as `/etc/caddy/itask-dev.caddy`. Import it **once at the top level** of `/etc/caddy/Caddyfile` with `import /etc/caddy/itask-dev.caddy`. Preserve any existing sites. Run `sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy`. Caddy obtains and renews the TLS certificate automatically. Configure this proxy once; branch pushes only replace app containers.
4. Check `curl -I https://dev.biztab.ai/` returns 401, then run `curl -fsS -u YOUR_USERNAME https://dev.biztab.ai/api/health` (prompts for password) and confirm `Database: connected` in the JSON. Each successful push or merged PR into `dev` activates the tested release behind this same URL.

## Database backup

The external volume survives container recreation, not Droplet loss. From `current`, use `docker compose --env-file /opt/itask-dev/db.env --env-file images.env exec -T db pg_dump -U itask -Fc itask > itask.dump` in a private directory or redirect to a protected backup path. Schedule encrypted off-host copies and test `pg_restore` into a disposable database before relying on this environment for important data.
