# iTask: Dev deployment and automation guide

This guide explains how to set up the existing iTask **dev** environment on a new DigitalOcean Ubuntu Droplet and how a push to GitHub deploys it. It is written for a developer who can use a terminal and Git but has not set up a server before.

**Existing dev system:** repository `biztab/itask`, branch `dev`, URL `https://itask-dev.biztab.ai`, Droplet `64.227.88.234`, GitHub environment `dev`. These are examples of the current setup, not instructions to recreate the existing server. Do not rerun the first-time database or DNS steps against it. For a replacement server, agree on the cutover, backups, access, and DNS change with the team first.

## 1. How the system works

```text
Developer pushes or merges to dev
   -> GitHub Actions builds and tests images
   -> GitHub Container Registry stores web and API images
   -> GitHub Actions connects to the Droplet over SSH
   -> Docker Compose starts the tested images

Browser -> HTTPS -> Caddy on the Droplet
                    -> 127.0.0.1:8080 -> web container (Nginx + React)
                                          -> /api/* -> API container (FastAPI)
                                                        -> db container (PostgreSQL)
```

Docker packages software into images; containers are running instances of those images. Compose coordinates the three containers. The PostgreSQL **volume** holds data outside the database container. Caddy is a service on the host that obtains and renews the HTTPS certificate. Nginx serves the compiled frontend and forwards `/api/` to FastAPI. The browser and API use the same hostname.

**Important access detail:** The current `deploy/dev/Caddyfile` has no password gate. The application login only checks an email address, and role selection is not server-authenticated. Treat the application as publicly accessible unless your organization adds a separately verified access layer. Use test data. Project and task screens currently use mock/in-memory data; the database persists users and roles, not all UI changes.

## 2. What you need

- A DigitalOcean account with permission to create Droplets and configure networking; DNS administrator access for the chosen domain.
- GitHub administrator access to `biztab/itask` to configure the `dev` environment. Developers need repository write access to push or merge, subject to branch protection.
- A workstation with Git, SSH, `ssh-keygen`, and the GitHub CLI (`gh`), and a clone of this repository. Sign in with `gh auth login`; check access with `gh repo view biztab/itask --json viewerPermission`.
- A new Ubuntu 24.04 x86-64 Droplet. A starting size is 2 vCPU / 4 GB RAM; increase it if monitoring shows pressure. GitHub builds images, so the VM does not need to build them.
- An SSH public key for server administration. Keep the private key on the workstation, not in GitHub or the repository. The Actions deploy key below must be separate.

Commands say **workstation** or **Droplet** so you know where to run them. `sudo` commands on the Droplet can be run without `sudo` when signed in as root. Values such as `<DROPLET_IP>` and `<ADMIN_USER>` must be replaced; angle brackets are not typed. For another environment, use its own hostname, VM, secrets, volume, and workflow configuration; the current workflow is specifically for `dev`.

## 3. Create and connect to the Droplet

1. In DigitalOcean select **Create → Droplets**, Ubuntu 24.04 LTS, x86-64, a suitable region and size, and select your administrator SSH public key. Give it a recognizable name and create it. Record its public IPv4 address.
2. At the Droplet's **Access → Console**, sign in through the DigitalOcean console and run the following. Record the fingerprint for independent verification:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
   ```

3. On the workstation, retrieve the offered public host key and compare its fingerprint to the console. Only proceed if they match. Never accept a changed key without investigating.

   ```bash
   ssh-keyscan -t ed25519 <DROPLET_IP> > ~/.ssh/itask-dev-known-hosts
   ssh-keygen -lf ~/.ssh/itask-dev-known-hosts
   ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
     -o UserKnownHostsFile=~/.ssh/itask-dev-known-hosts \
     -i <ADMIN_PRIVATE_KEY> <ADMIN_USER>@<DROPLET_IP>
   ```

   If the web console is unavailable, compare against a previously trusted SSH session or contact DigitalOcean support. A fingerprint obtained only from the network is not independent verification.

4. Configure DigitalOcean and host firewalls: allow TCP 80 and 443 for HTTPS and certificate validation. Allow SSH TCP 22 only from trusted administrator IPs **and** the deployment runner. GitHub-hosted runners have changing outbound addresses; a self-hosted runner with fixed egress makes a narrow SSH allowlist practical. Do not publish TCP 5432, 8000, or 8080 to the internet. Check SSH connectivity before enabling a restrictive firewall so you do not lock yourself out.

## 4. Install Docker, Compose and Caddy

Run on the **Droplet** (the `docker-compose-v2` package provides `docker compose`):

```bash
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-v2 caddy jq curl openssl
sudo systemctl enable --now docker caddy
docker --version
docker compose version
caddy version
sudo ss -lnt
```

If the Compose plugin is not available on your Ubuntu image, follow the official Docker Engine Ubuntu install instructions: https://docs.docker.com/engine/install/ubuntu/ . Ensure nothing else occupies 80 or 443 before configuring Caddy. Caddy must be able to reach the internet for certificates; DNS must resolve to this server and the certificate challenge must reach Caddy.

## 5. Prepare the deploy account and database

On the **Droplet**, as an administrator, create the account used by GitHub Actions. Docker group membership effectively grants root-level control; restrict this account to trusted automation and protect the GitHub environment.

```bash
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy
sudo install -d -m 700 -o deploy -g deploy /opt/itask-dev
sudo install -d -m 700 -o deploy -g deploy /opt/itask-dev/releases
sudo docker volume create itask-dev-pgdata
```

Create the database password **once**, on a fresh server, as `deploy`:

```bash
sudo -iu deploy
cd /opt/itask-dev
(set -C; umask 077; printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)" > db.env)
exit
```

Keep `db.env` private and back it up securely; do not commit it or display it in logs. Hex characters avoid special-character problems in the database URL. PostgreSQL initializes its password only when the volume is empty. **Do not regenerate `db.env`, delete the volume, or use `docker compose down -v` as a routine redeploy.** Rotating a password on an existing database requires changing PostgreSQL's role password and coordinating the API configuration.

The first successful deployment starts PostgreSQL 16 and the API creates missing tables. This is not a migration system: `create_all` does not update existing columns. Plan and test schema migrations and backups before changing existing models. The API starts with `SEED_ON_STARTUP=false` in Compose, avoiding repeated role resets.

## 6. Set up DNS and HTTPS

1. At the authoritative DNS provider for `biztab.ai`, create an **A** record: name `itask-dev`, IPv4 address `<DROPLET_IP>`. For the current Droplet this is `64.227.88.234`. Resolve any conflicting CNAME or stale AAAA record. If Cloudflare proxying is used, verify its origin points to the VM and set SSL/TLS to **Full (strict)** after the origin certificate is valid. DNS-only can simplify initial certificate troubleshooting. Allow propagation before testing.
2. Copy `deploy/dev/Caddyfile` from the repository to `/etc/caddy/itask-dev.caddy` on the Droplet. For a different hostname, edit the first line of that copied file. The repository's file points to `itask-dev.biztab.ai` and forwards to loopback port 8080.
3. Add `import /etc/caddy/itask-dev.caddy` **once**, at the top level of `/etc/caddy/Caddyfile`. Preserve any other configured sites. On the Droplet:

   ```bash
   sudo caddy validate --config /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   sudo systemctl status caddy --no-pager
   ```

   Caddy obtains and renews a public HTTPS certificate. Check logs with `sudo journalctl -u caddy -n 100 --no-pager`. The frontend may return an error until the first deployment completes. HTTPS encrypts traffic but does not authenticate users; add an independently configured access gate if the environment needs to be private.

## 7. Connect GitHub Actions to the Droplet

The repository workflow is `.github/workflows/dev.yml`. On a push to `dev`, it builds images, starts a temporary PostgreSQL and both application containers on the runner, checks `/` and `/api/health`, and pushes images to GitHub Container Registry (GHCR). It then sends image digests and Compose configuration to the Droplet over SSH, starts containers, checks health, and updates `/opt/itask-dev/current`. Deployments are serialized. The build is not a full application test suite and the workflow does not run automatically for pull requests before merge.

### 7.1 Create and install a dedicated deployment key

On the **workstation**, use a new filename; if this key already exists, do not overwrite it:

```bash
ssh-keygen -t ed25519 -N '' -C itask-dev-actions -f ~/.ssh/itask-dev-actions
```

Install **only the public key** on the Droplet. From a workstation with verified administrative SSH access:

```bash
(printf 'restrict '; cat ~/.ssh/itask-dev-actions.pub) | \
  ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
    -o UserKnownHostsFile=~/.ssh/itask-dev-known-hosts \
    -i <ADMIN_PRIVATE_KEY> <ADMIN_USER>@<DROPLET_IP> \
    'sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh && sudo tee -a /home/deploy/.ssh/authorized_keys >/dev/null && sudo chown deploy:deploy /home/deploy/.ssh/authorized_keys && sudo chmod 600 /home/deploy/.ssh/authorized_keys'
```

The command appends to `authorized_keys`; do not repeat it unnecessarily. Test without accepting an unverified key:

```bash
ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
  -o UserKnownHostsFile=~/.ssh/itask-dev-known-hosts \
  -i ~/.ssh/itask-dev-actions deploy@<DROPLET_IP> 'docker compose version'
```

Protect the private key and restrict who can edit workflows and GitHub environment secrets. The key and Docker access are powerful; `restrict` disables SSH forwarding and related features, but does not restrict commands.

### 7.2 Create the GitHub environment

As a repository administrator, open GitHub → `biztab/itask` → **Settings → Environments → New environment**, name it `dev`, and restrict deployment branches to `dev`. Leave required reviewers disabled if every push should deploy automatically. Set:

- Environment variable `DEV_SSH_DEST`: `deploy@<DROPLET_IP>`; current value `deploy@64.227.88.234`.
- Environment variable `DEV_KNOWN_HOSTS`: the complete verified line from `~/.ssh/itask-dev-known-hosts` for that IP (not just the fingerprint).
- Environment secret `DEV_SSH_KEY`: the contents of `~/.ssh/itask-dev-actions` (the **private** deploy key). Never add it to Git.

Alternatively run these on the **workstation**, after signing in to `gh` as an administrator and creating the environment:

```bash
gh variable set DEV_SSH_DEST -R biztab/itask -e dev --body 'deploy@<DROPLET_IP>'
gh variable set DEV_KNOWN_HOSTS -R biztab/itask -e dev < ~/.ssh/itask-dev-known-hosts
gh secret set DEV_SSH_KEY -R biztab/itask -e dev < ~/.ssh/itask-dev-actions
```

Enable GitHub Actions and permit the workflow's `GITHUB_TOKEN` to publish/read GHCR packages. Packages must be linked to the repository and grant its Actions access. The workflow uses a short-lived token for registry authentication; it creates temporary Docker credentials on the server and removes them afterward. Developers do not need the admin account or Droplet keys to deploy.

## 8. First deployment and everyday changes

1. Make sure the workflow and deployment files exist on the GitHub `dev` branch. Push approved changes to `dev`, or merge an approved pull request into it. A push triggers **Deploy dev**; it may also be run manually from the GitHub Actions tab using `dev`.
2. Open **GitHub → Actions → Deploy dev → latest run**. Both `build` and `deploy` must be green. Click a failed step to see logs. The displayed commit SHA identifies the release.
3. After the first successful deployment, check on the **Droplet**:

   ```bash
   cd /opt/itask-dev/current
   docker compose --env-file /opt/itask-dev/db.env --env-file images.env ps
   curl -fsS http://127.0.0.1:8080/api/health
   ```

4. From your workstation, open `https://itask-dev.biztab.ai/` and check `https://itask-dev.biztab.ai/api/health`. The JSON should report `Database: connected`. If a separate access gate has been configured, authenticate through it first.
5. On a **new empty** database only, you can initialize the bundled test users once:

   ```bash
   cd /opt/itask-dev/current
   docker compose --env-file /opt/itask-dev/db.env --env-file images.env \
     exec -T api python -c 'from app.seed import seed_initial_data; seed_initial_data()'
   ```

   The seed can overwrite configured users' role assignments. Do not rerun it on a database with important role changes. Use the approved dump restore process instead when real dev data must be imported.

After setup, developers make changes locally, commit, and push or merge to `dev`; no SSH step is required. The workflow deploys only after its build and health checks pass. A failed deployment can leave new containers running even though `current` still points to the last healthy release: inspect and roll back explicitly as described below.

## 9. Operations, backup and rollback

### Check logs and status

On the **Droplet**, as `deploy` or an administrator with Docker access:

```bash
cd /opt/itask-dev/current
docker compose --env-file /opt/itask-dev/db.env --env-file images.env ps
docker compose --env-file /opt/itask-dev/db.env --env-file images.env logs --tail=100 api
docker compose --env-file /opt/itask-dev/db.env --env-file images.env logs --tail=100 web
docker compose --env-file /opt/itask-dev/db.env --env-file images.env logs --tail=100 db
df -h
```

Avoid posting logs, connection strings, passwords, or dumps publicly. Docker uses rotating `local` logs in the Compose file. Monitor disk space, memory, uptime, certificate renewal, workflow failures and backup failures.

### Back up and test recovery

A volume survives a container replacement but **not necessarily loss of the Droplet**. Create a private dump on the Droplet, then copy it encrypted to separate storage with restricted access, retention, and backup-failure alerts:

```bash
sudo install -d -m 700 /opt/itask-dev/backups
cd /opt/itask-dev/current
sudo sh -c 'umask 077; docker compose --env-file /opt/itask-dev/db.env --env-file images.env exec -T db pg_dump -U itask -Fc itask > /opt/itask-dev/backups/itask-$(date -u +%Y%m%dT%H%M%SZ).dump'
```

The repository does not install an automatic backup schedule. Set one up with your infrastructure administrator and regularly restore a copy into an isolated test database; verify row counts and application behavior. Before importing a SQL dump or doing schema work, take and verify a backup. Restores can overwrite existing data; agree on the target and downtime. PostgreSQL dumps from a newer major version can include unsupported commands: test compatibility on a separate database first, and do not blindly remove statements without understanding them.

### Roll back an application release

Each run is stored in `/opt/itask-dev/releases/<run-id>-<attempt>`. On the **Droplet**, inspect releases and activate the last known good one:

```bash
ls -l /opt/itask-dev/current
ls -lt /opt/itask-dev/releases
bash /opt/itask-dev/releases/<RUN_ID>-<ATTEMPT>/activate.sh
```

The script updates `current` only after health checks. Locally cached image digests permit rollback without the registry; if images were removed and the registry is private, an authorized registry login is needed. Rollback does **not** undo database changes. Check schema compatibility first. Do not prune old images/releases needed for recovery without a retention plan.

## 10. Troubleshooting

- **No deployment after a push:** confirm the push reached `dev`, `.github/workflows/dev.yml` exists on that branch, Actions is enabled, and no environment approval is pending. Check the Actions run and commit SHA.
- **GHCR `denied`:** inspect the failed push/pull step, workflow package permissions, organization package policy, and whether both packages are connected to the repository. Do not paste tokens into logs.
- **SSH failure or host-key mismatch:** confirm `DEV_SSH_DEST`, key and `DEV_KNOWN_HOSTS`, Droplet connectivity and firewall access. Compare the host fingerprint through a trusted console; update the variable only after verifying an intentional host replacement.
- **DNS or TLS error:** check the A record and any AAAA record, firewall ports 80/443, Caddy logs, and Cloudflare SSL mode. Certificate issuance requires a valid path to the origin.
- **502 or failed health check:** inspect Compose status and `api`/`db` logs. Confirm `db.env` matches the initialized volume and check disk space. The health endpoint verifies a database connection.
- **App changes disappear:** most project/task UI data is currently mock or in-memory. The persistent PostgreSQL volume does not yet store those features.

## Reference files

- `Dockerfile` and `.dockerignore`: frontend build and Nginx image.
- `backend/backend/Dockerfile`: FastAPI image; `backend/backend/requirements.txt`: Python dependencies.
- `deploy/dev/nginx.conf`: frontend static files and `/api/` proxy.
- `deploy/dev/compose.yaml`: web, API, PostgreSQL and persistent volume.
- `deploy/dev/Caddyfile`: HTTPS proxy configuration for the host.
- `.github/workflows/dev.yml`: build and deployment pipeline.
- `deploy/dev/activate.sh`: server-side activation and health checks.
- `deploy/dev/README.md`: concise server deployment reference.
