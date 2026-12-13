# Package Tracker — Phase 2 (Podman) & Phase 3 (OpenShift)

> **Phase 3 (OpenShift Deployment, S2I & OpenShift Pipeline):** See [`openshift/README.md`](./openshift/README.md) for the Phase 3 YAML manifests, `oc` CLI instructions, Source-to-Image (S2I) setup, and OpenShift Pipeline (Tekton) setup.

## 1. Project Overview

Package Tracker is a containerized application consisting of three main services:

- **Database:** MySQL 8.0 for persistent data storage.
- **Backend:** Go application providing the REST API.
- **Frontend:** Angular application served using Nginx.

The application is deployed using Podman containers and orchestrated using Podman Compose.

## 2. Project Structure

```text
OpenShift_Project_Phase2/
├── backend/
│   ├── Containerfile
│   └── ...
├── database/
│   ├── Containerfile
│   ├── init.sql
│   └── ...
├── frontend/
│   ├── Containerfile
│   ├── nginx.conf
│   └── ...
├── secrets/
│   └── README.md
├── docs/
│   └── screenshots/
├── compose.yaml
├── manual-deploy.sh
├── push.sh
├── MANUAL.md
├── README.md
├── repo-link.txt
└── .gitignore
```

## 3. Prerequisites

- Windows 11 / Linux
- Podman
- Podman Machine (Windows)
- Podman Compose
- Docker Hub account

Verify installation:

```bash
podman --version
podman compose version
podman info
```

## 4. Architecture and Configuration

The application uses three services:

| Service | Technology | Port |
|---|---|---|
| db | MySQL 8.0 | 3306 |
| backend | Go / Gin | 8000 |
| frontend | Angular / Nginx | 8080 |

**Network:** `app-net`

**Database volume:** `db-data`

**Database name:** `package_tracker`

The backend connects to MySQL using the service hostname `db`.

The frontend communicates with the backend through Nginx reverse proxy configuration.

### Secrets

The following Podman secrets are required:

- `db_user`
- `db_password`
- `jwt_secret`

The database and backend services receive the required secrets through `/run/secrets/`.

See `secrets/README.md` for secret creation instructions.

Do not commit actual secret values or credentials.

## 5. Running the Application with Podman Compose

First, make sure the required Podman secrets have been created.

Build and start all services:

```bash
podman compose up -d --build
```

Check service status:

```bash
podman compose ps
```

View logs:

```bash
podman compose logs -f
```

Access the application:

- Frontend: http://localhost:8080
- Backend health endpoint: http://localhost:8000/health

Stop the application:

```bash
podman compose down
```

The database volume is preserved when using `podman compose down`.

To remove the database volume as well:

```bash
podman compose down -v
```

**Warning:** Removing the volume deletes persisted database data.

## 6. Database Persistence

The MySQL database uses a named volume:

```yaml
volumes:
  - db-data:/var/lib/mysql
```

Persistence was verified by:

1. Starting the application with Podman Compose.
2. Confirming the database tables exist.
3. Running `podman compose down`.
4. Starting the services again.
5. Checking the database tables after restarting.

The following tables were present after restarting:

- `users`
- `orders`
- `order_status_history`

This confirms that database data survives container recreation.

## 7. Manual Deployment

The project also includes:

```text
manual-deploy.sh
```

This script demonstrates how to deploy the database, backend, and frontend containers individually without Compose.

See `MANUAL.md` for detailed manual deployment and integration instructions.

## 8. Docker Hub Images

All application images are published under the Docker Hub account `amrkarem66`.

| Service | Docker Hub Repository | Tags |
|---|---|---|
| Database | [package-tracker-db](https://hub.docker.com/r/amrkarem66/package-tracker-db) | `1.0`, `latest` |
| Backend | [package-tracker-backend](https://hub.docker.com/r/amrkarem66/package-tracker-backend) | `1.0`, `latest` |
| Frontend | [package-tracker-frontend](https://hub.docker.com/r/amrkarem66/package-tracker-frontend) | `1.0`, `latest` |

### Image Sizes

Approximate local image sizes:

| Image | Size |
|---|---:|
| Backend | 30.4 MB |
| Frontend | 50 MB |
| Database | 818 MB |

### Building and Pushing Images

The `push.sh` script builds, tags, and pushes all three images.

Run it using Bash:

```bash
bash push.sh
```

You must authenticate with Docker Hub when prompted.

## 9. Evidence and Screenshots

Project screenshots and evidence should be placed in the `docs/screenshots/` directory.

Recommended evidence:

- Podman Compose services running.
- Database health status.
- Backend health endpoint response.
- Frontend running in the browser.
- Database tables before and after container recreation.
- Docker Hub repositories and image tags.

## 10. Repository

GitHub repository:

https://github.com/MarwanT25/OpenShift_Project_Phase2

## 11. Security Notes

- Never commit actual passwords, access tokens, or JWT secrets.
- Use Podman secrets for sensitive configuration.
- Keep local environment files and credential files out of Git.
- Use `.env.example` files only for non-sensitive configuration examples.
