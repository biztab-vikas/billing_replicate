# iTask QA setup on a separate DigitalOcean Droplet

This guide walks through creating a fresh QA environment on its **own Ubuntu Droplet**, with database `itask_qa`, URL `https://qa.biztab.ai`, and automatic deployment when code is pushed or merged into the GitHub `qa` branch. It uses the same design as dev: GitHub Actions, Docker Compose, PostgreSQL, Nginx and Caddy.

**This is a guide, not an already deployed environment.** The commands and files below create a new QA setup; they do not change the existing dev Droplet, dev database, dev workflow or `itask-dev.biztab.ai`.

## 1. What you will build

```text
Push or merge to GitHub qa branch
  -> GitHub Actions builds and tests QA images
  -> GitHub Container Registry stores QA images
  -> Actions connects to the QA Droplet over SSH
  -> Docker Compose deploys the QA containers

Browser -> https://qa.biztab.ai -> Caddy on the QA Droplet
  -> localhost:8080 -> QA frontend container (Nginx + React)
  -> /api/          -> QA API container (FastAPI)
  ->                -> QA PostgreSQL container -> itask_qa database
```

QA uses its own Droplet, SSH deploy key and account, database password, Docker volume, GitHub environment, images and releases. The same GitHub repository holds the code. GitHub builds the images, so the server only runs them.

**Access limitation:** The current app's login checks an email address but does not verify identity. The Caddy configuration below provides HTTPS, not user authentication. Before using sensitive data, add and verify an identity-aware access layer protecting the entire site and `/api/`. Until then, treat QA as public and use test data. Most project/task UI data is currently mock or in-memory; PostgreSQL does not persist all UI changes.

## 2. Prerequisites

You need:

1. DigitalOcean access to create a Droplet and configure its firewall.
2. DNS access for `biztab.ai`.
3. GitHub admin access to `biztab/itask` for the initial environment setup. Developers need appropriate repository access to push or merge to `qa`.
4. A workstation with Git, SSH, `ssh-keygen`, and GitHub CLI (`gh`). Clone the repository and run `gh auth login` as an administrator.
5. An administrator SSH key for the new server. Generate a **different** Actions key for QA below. Never reuse dev passwords or deploy keys.

Commands identify where they run: **workstation** means your computer; **QA Droplet** means the new server. Replace `<QA_IP>`, `<ADMIN_USER>`, and `<ADMIN_KEY>` with your actual values and omit the angle brackets. This guide assumes a new `qa` branch; agree with the team which commit should be promoted to QA.

## 3. Create the QA Droplet

1. In DigitalOcean choose **Create → Droplets**. Select Ubuntu 24.04 LTS, x86-64, a region, and an initial size such as 2 vCPU / 4 GB RAM. Choose your administrator public SSH key and name the Droplet `itask-qa`.
2. Record the new public IPv4 address as `<QA_IP>`. It must be different from the existing dev Droplet.
3. In the new Droplet's DigitalOcean console, run:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
   ```

4. On your **workstation**, collect the offered public host key and compare its fingerprint with the console. Continue only if they match:

   ```bash
   ssh-keyscan -t ed25519 <QA_IP> > ~/.ssh/itask-qa-known-hosts
   ssh-keygen -lf ~/.ssh/itask-qa-known-hosts
   ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
     -o UserKnownHostsFile=~/.ssh/itask-qa-known-hosts \
     -i <ADMIN_KEY> <ADMIN_USER>@<QA_IP>
   ```

   If the console is unavailable, verify through another trusted channel before connecting. Do not accept an unexpected changed key.
5. Allow TCP ports **80 and 443** to the QA Droplet for HTTPS and certificate issuance. Allow TCP **22** for administrators and the Actions runner. GitHub-hosted runners use changing outbound IPs; for a strict source-IP allowlist, use a runner with fixed egress. Do not expose ports 8080, 8000 or 5432. Check SSH access before applying restrictive firewall changes.

## 4. Install server software

On the **QA Droplet**, run:

```bash
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-v2 caddy jq curl openssl
sudo systemctl enable --now docker caddy
docker --version
docker compose version
caddy version
```

If `docker-compose-v2` is unavailable, install Docker Engine and its Compose plugin using https://docs.docker.com/engine/install/ubuntu/. If already signed in as root, omit `sudo`. Use an administrator account for the setup steps; a separate account will run deployments.

## 5. Create a QA deployment account and database volume

On the **QA Droplet**, run:

```bash
sudo adduser --disabled-password --gecos "" deploy-qa
sudo usermod -aG docker deploy-qa
sudo install -d -m 700 -o deploy-qa -g deploy-qa /opt/itask-qa
sudo install -d -m 700 -o deploy-qa -g deploy-qa /opt/itask-qa/releases
sudo docker volume create itask-qa-pgdata
```

Membership of the Docker group effectively grants root access. Restrict the account and the GitHub secret that can use it.

Create the QA database password **once** on the new server:

```bash
sudo -iu deploy-qa
cd /opt/itask-qa
(set -C; umask 077; printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)" > db.env)
exit
```

Keep `/opt/itask-qa/db.env` private and back it up securely. The password is applied when PostgreSQL initializes an empty volume. Never regenerate the file for an existing database without coordinating a PostgreSQL password change. Do not delete `itask-qa-pgdata` during deployment; it contains QA database data.

## 6. Set up DNS and HTTPS

1. At the authoritative DNS provider for `biztab.ai`, add an **A** record: name `qa`, value `<QA_IP>` of the **new QA Droplet**. Leave the `dev` record unchanged. Resolve any conflicting QA CNAME or obsolete AAAA record. If using Cloudflare, DNS-only is simplest for initial setup; if proxying, use Full (strict) once the origin certificate is valid.
2. On the **QA Droplet**, create `/etc/caddy/Caddyfile` with the content below. On a fresh server, preserve the package's original file first. If Caddy already serves other sites on this QA server, add the site block instead of overwriting those sites.

   ```text
   qa.biztab.ai {
       header Cache-Control "private, no-store"
       reverse_proxy 127.0.0.1:8080 {
           header_up -Authorization
       }
   }
   ```

3. Validate and reload Caddy:

   ```bash
   sudo caddy validate --config /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   sudo systemctl status caddy --no-pager
   ```

   Caddy automatically obtains and renews an HTTPS certificate. DNS must resolve correctly and the public ports must reach Caddy. Until the first deployment starts the frontend, the URL can return a gateway error. Check `sudo journalctl -u caddy -n 100 --no-pager` if certificate issuance fails.

## 7. Create the QA Compose files

On your **workstation**, create a feature branch from the agreed QA code. Add `deploy/qa/compose.yaml` with the following content. This uses its own Compose project, external volume and database named `itask_qa`.

```yaml
name: itask-qa
x-defaults: &defaults
  restart: unless-stopped
  logging:
    driver: local
services:
  db:
    <<: *defaults
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: itask_qa
      POSTGRES_USER: itask_qa
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set QA password}
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: [CMD, pg_isready, -U, itask_qa, -d, itask_qa]
      interval: 5s
      timeout: 3s
      retries: 20
  api:
    <<: *defaults
    image: ${API_IMAGE:?Set QA API image}
    environment:
      DATABASE_URL: postgresql+psycopg://itask_qa:${POSTGRES_PASSWORD}@db:5432/itask_qa
      SEED_ON_STARTUP: 'false'
    depends_on:
      db: {condition: service_healthy}
    healthcheck:
      test: [CMD, python, -c, "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=3)"]
      interval: 5s
      timeout: 4s
      retries: 20
  web:
    <<: *defaults
    image: ${WEB_IMAGE:?Set QA web image}
    ports: ['127.0.0.1:8080:80']
    depends_on:
      api: {condition: service_healthy}
volumes:
  pgdata:
    external: true
    name: itask-qa-pgdata
```

The web container serves the frontend and forwards `/api/` to the QA API, using the repository's existing `Dockerfile` and `deploy/dev/nginx.conf`. The API image uses `backend/backend/Dockerfile`. The same application build instructions are used for both environments, but each environment has separate running containers and QA-specific images. PostgreSQL and API ports are not published to the internet.

Add `deploy/qa/activate.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail
root=/opt/itask-qa
release=$(dirname "$(realpath "$0")")
cd "$release"
dc=(docker compose --env-file "$root/db.env" --env-file images.env)
"${dc[@]}" up -d --wait --wait-timeout 120
curl --retry 5 --retry-connrefused -fsS http://127.0.0.1:8080/ -o /dev/null
curl -fsS http://127.0.0.1:8080/api/health | jq -e '.BDOC_Response.Data.Item[0].Database == "connected"'
ln -sfnT "$release" "$root/current"
```

The API creates missing tables at startup but does not migrate existing columns. Plan and test migrations separately. `SEED_ON_STARTUP=false` prevents automatic changes to QA user roles on every deployment.

## 8. Set up the QA Actions SSH key

On the **workstation**, create a new key using an unused filename. Do not overwrite an existing key or reuse the dev key:

```bash
ssh-keygen -t ed25519 -N '' -C itask-qa-actions -f ~/.ssh/itask-qa-actions
```

Install its **public** half on the QA Droplet, using your verified administrator connection:

```bash
(printf 'restrict '; cat ~/.ssh/itask-qa-actions.pub) | \
  ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
    -o UserKnownHostsFile=~/.ssh/itask-qa-known-hosts \
    -i <ADMIN_KEY> <ADMIN_USER>@<QA_IP> \
    'sudo install -d -m 700 -o deploy-qa -g deploy-qa /home/deploy-qa/.ssh && sudo tee -a /home/deploy-qa/.ssh/authorized_keys >/dev/null && sudo chown deploy-qa:deploy-qa /home/deploy-qa/.ssh/authorized_keys && sudo chmod 600 /home/deploy-qa/.ssh/authorized_keys'
```

If the admin user is root and `sudo` is unavailable, omit `sudo` in the remote command. Test the new key:

```bash
ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
  -o UserKnownHostsFile=~/.ssh/itask-qa-known-hosts \
  -i ~/.ssh/itask-qa-actions deploy-qa@<QA_IP> 'docker compose version'
```

The `restrict` prefix disables SSH forwarding but does not restrict commands. Keep the private key secure.

## 9. Configure GitHub QA environment

1. A repository administrator creates a `qa` branch from the agreed commit. In GitHub open **biztab/itask → Settings → Environments → New environment**, name it `qa`, and limit deployment branches to `qa`. Leave required reviewers off for automatic deployment, or enable them if QA releases require approval.
2. Ensure GitHub Actions is enabled and the repository workflow token can publish/read GitHub Container Registry (GHCR) packages. Link the QA packages to the repository and grant its Actions access when required.
3. On the **workstation**, signed in to `gh` as an administrator, run:

   ```bash
   gh variable set QA_SSH_DEST -R biztab/itask -e qa --body 'deploy-qa@<QA_IP>'
   gh variable set QA_KNOWN_HOSTS -R biztab/itask -e qa < ~/.ssh/itask-qa-known-hosts
   gh secret set QA_SSH_KEY -R biztab/itask -e qa < ~/.ssh/itask-qa-actions
   ```

`QA_KNOWN_HOSTS` is the full verified public host-key line; `QA_SSH_KEY` is the QA private deployment key. Never commit secrets or post them in logs. Developers who push or merge code do not need the QA server key.

## 10. Add the QA GitHub Actions workflow

Add `.github/workflows/qa.yml` on the **workstation**. The `qa` branch trigger is independent from dev. It builds QA-specific image names and deploys their digests to the QA Droplet.

```yaml
name: Deploy QA
on:
  push:
    branches: [qa]
  workflow_dispatch:
concurrency:
  group: deploy-qa
  cancel-in-progress: false
permissions:
  contents: read
jobs:
  build:
    if: github.ref == 'refs/heads/qa'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    outputs:
      web: ${{ steps.images.outputs.web }}
      api: ${{ steps.images.outputs.api }}
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - id: images
        run: |
          base="ghcr.io/${GITHUB_REPOSITORY,,}"
          export WEB_IMAGE="$base-qa-web:$GITHUB_SHA" API_IMAGE="$base-qa-api:$GITHUB_SHA"
          docker build -t "$WEB_IMAGE" .
          docker build -t "$API_IMAGE" backend/backend
          export POSTGRES_PASSWORD=$(openssl rand -hex 32)
          docker volume create itask-qa-pgdata
          docker compose -f deploy/qa/compose.yaml up -d --wait --wait-timeout 120
          curl --retry 5 --retry-connrefused -fsS http://localhost:8080/ -o /dev/null
          curl -fsS http://localhost:8080/api/health | jq -e '.BDOC_Response.Data.Item[0].Database == "connected"'
          docker push "$WEB_IMAGE"
          docker push "$API_IMAGE"
          echo "web=$(docker inspect --format '{{index .RepoDigests 0}}' "$WEB_IMAGE")" >> "$GITHUB_OUTPUT"
          echo "api=$(docker inspect --format '{{index .RepoDigests 0}}' "$API_IMAGE")" >> "$GITHUB_OUTPUT"
  deploy:
    needs: build
    permissions:
      contents: read
      packages: read
    environment:
      name: qa
      url: https://qa.biztab.ai
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install tested QA release
        env:
          DEST: ${{ vars.QA_SSH_DEST }}
          KEY: ${{ secrets.QA_SSH_KEY }}
          HOST_KEYS: ${{ vars.QA_KNOWN_HOSTS }}
          WEB_IMAGE: ${{ needs.build.outputs.web }}
          API_IMAGE: ${{ needs.build.outputs.api }}
          GHCR_TOKEN: ${{ github.token }}
        run: |
          umask 077
          mkdir -p ~/.ssh
          printf '%s\n' "$KEY" > ~/.ssh/id_ed25519
          printf '%s\n' "$HOST_KEYS" > ~/.ssh/known_hosts
          opts=(-o BatchMode=yes -o StrictHostKeyChecking=yes)
          release="/opt/itask-qa/releases/$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
          ssh "${opts[@]}" "$DEST" "mkdir -p '$release'"
          printf 'WEB_IMAGE=%s\nAPI_IMAGE=%s\n' "$WEB_IMAGE" "$API_IMAGE" > deploy/qa/images.env
          scp "${opts[@]}" deploy/qa/{compose.yaml,images.env,activate.sh} "$DEST:$release/"
          printf '%s' "$GHCR_TOKEN" | ssh "${opts[@]}" "$DEST" "set -eu; export DOCKER_CONFIG=\$(mktemp -d); trap 'rm -rf -- \"\$DOCKER_CONFIG\"' EXIT; docker login ghcr.io -u '$GITHUB_ACTOR' --password-stdin && bash '$release/activate.sh'"
```

The runner starts a temporary QA database, checks the frontend and `/api/health`, then publishes the images. The deployment job connects to the QA Droplet, uses a short-lived token to pull the images, checks the live stack, and updates `/opt/itask-qa/current`. These are smoke checks, not a full application test suite. Protect workflow changes and the `qa` branch through code review.

## 11. Deploy and verify

1. Commit the three new files (`deploy/qa/compose.yaml`, `deploy/qa/activate.sh`, `.github/workflows/qa.yml`) and open a pull request into `qa`. After review, merge it. Subsequent pushes or merges to `qa` trigger **Deploy QA**. Pushes to `dev` continue to use the existing dev workflow.
2. Open **GitHub → Actions → Deploy QA** and wait for green `build` and `deploy` jobs. If approvals are configured, approve the deployment. Check the run's commit SHA.
3. On the **QA Droplet**, run:

   ```bash
   cd /opt/itask-qa/current
   docker compose --env-file /opt/itask-qa/db.env --env-file images.env ps
   curl -fsS http://127.0.0.1:8080/api/health
   docker compose --env-file /opt/itask-qa/db.env --env-file images.env \
     exec -T db psql -U itask_qa -d itask_qa -c 'SELECT current_database();'
   ```

   The database name should be `itask_qa`; health should report `Database: connected`.
4. Open `https://qa.biztab.ai/` and `https://qa.biztab.ai/api/health` from the workstation. Confirm the certificate is valid. Also confirm the existing dev URL still works.
5. The new QA database has no users initially. If approved, seed the bundled test users **once** on the QA Droplet:

   ```bash
   cd /opt/itask-qa/current
   docker compose --env-file /opt/itask-qa/db.env --env-file images.env \
     exec -T api python -c 'from app.seed import seed_initial_data; seed_initial_data()'
   ```

   Re-running the seed may reset configured users' roles. Do not copy a dev dump into QA without authorization, compatibility testing and a backup.

## 12. Backups, rollback and troubleshooting

- **Back up QA:** A volume survives container replacement, not loss of the Droplet. On the QA Droplet, in a private directory with `umask 077`, run `cd /opt/itask-qa/current` and `docker compose --env-file /opt/itask-qa/db.env --env-file images.env exec -T db pg_dump -U itask_qa -Fc itask_qa > qa.dump`. Encrypt and copy backups off the server, configure a schedule and alerts, and test a restore. The workflow does not schedule backups.
- **View logs:** From `/opt/itask-qa/current`, run `docker compose --env-file /opt/itask-qa/db.env --env-file images.env logs --tail=100 api` (or `web` / `db`). Check `df -h` for disk space.
- **Roll back:** Inspect `/opt/itask-qa/releases/`, then run `bash /opt/itask-qa/releases/<RUN_ID>-<ATTEMPT>/activate.sh` for a known-good release. If a deployment fails, containers may have changed even when `current` still points to the previous release; explicitly reactivate that release. Cached images permit rollback; pulling missing private images requires registry authorization. Rollback does not revert database changes.
- **Workflow not running:** Confirm the workflow exists on `qa`, Actions is enabled, the push reached `qa`, and there is no pending environment approval.
- **GHCR or SSH error:** Check QA package permissions, `QA_SSH_DEST`, verified `QA_KNOWN_HOSTS`, the key installed for `deploy-qa`, and port 22 firewall access. Never put tokens in logs.
- **HTTPS or 502 error:** Check QA DNS, firewall ports 80/443, Caddy logs, Compose status, API/database logs, and the internal health endpoint. Do not modify dev DNS while fixing QA.
- **Protect data:** Never delete the QA volume, regenerate its password file, or restore over its database without authorization and a verified backup.
