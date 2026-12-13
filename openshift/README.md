# Package Tracking System – OpenShift Deployment (Phase 3)

## 1. Project Overview

This project deploys the Package Tracking System on Red Hat OpenShift using Kubernetes and OpenShift resources.

The application consists of three main components:

- **Frontend:** Angular application served using Nginx (port `8080`, reverse-proxying `/api/` to `http://backend:8000`).
- **Backend:** Go application using the Gin framework (port `8000`).
- **Database:** MySQL 8.0 database for storing application data (port `3306`, backed by a `PersistentVolumeClaim`).

This folder supports **three deployment methods**:

1. **Standard Deployment (Core Phase 3):** Deploys pre-built container images from Docker Hub using `oc apply`.
2. **Bonus 1 – OpenShift Source-to-Image (S2I):** Builds and deploys the backend and frontend directly from GitHub source code using OpenShift `BuildConfig`s and `ImageStream`s (`openshift/s2i/`).
3. **Bonus 2 – OpenShift Pipeline (Tekton):** Automates Git clone, container image builds (`buildah`), internal registry push, and cluster deployment (`openshift-client`) in a single CI/CD `Pipeline` (`openshift/pipeline/`).

---

## 2. Required Tools & Prerequisites

- **Red Hat OpenShift cluster** (e.g., Red Hat OpenShift Developer Sandbox)
- **OpenShift CLI (`oc`)** installed and authenticated (`oc login`)
- **OpenShift Pipelines Operator** (required for Bonus 2; pre-installed in the OpenShift Developer Sandbox)
- **Tekton CLI (`tkn`)** *(optional, for streaming PipelineRun logs from the terminal)*
- **Git** (to push any repository changes before triggering S2I or Pipeline builds)

Verify your CLI and cluster connection:

```bash
oc version
oc whoami
```

---

## 3. Architecture

The application follows a three-tier architecture:

1. Users access the Angular frontend publicly through an HTTPS **OpenShift Route** (`tls.termination: edge`).
2. Nginx in the frontend forwards `/api/` requests to the Go backend through the internal **`backend` Service** (`ClusterIP`, port `8000`).
3. The backend connects to MySQL through the internal **`mysql` Service** (`ClusterIP`, port `3306`).

---

## 4. Docker Images (Standard Deployment)

The standard deployment uses the following images from Docker Hub:

| Component | Image |
|---|---|
| Frontend | `docker.io/amrkarem66/package-tracker-frontend:1.0` |
| Backend | `docker.io/amrkarem66/package-tracker-backend:1.0` |
| Database | `docker.io/amrkarem66/package-tracker-db:1.0` |

---

## 5. OpenShift Resources

### Core Resources

| Resource | Name | Purpose |
|---|---|---|
| Deployment | `mysql` | Runs MySQL 8.0 |
| Service | `mysql` | Internal database access (port `3306`) |
| PersistentVolumeClaim | `mysql-pvc` | Persistent database storage (`1Gi`, `ReadWriteOnce`, `gp3`) |
| Deployment | `backend` | Runs the Go backend |
| Service | `backend` | Internal backend access (port `8000`) |
| Deployment | `frontend` | Runs Angular and Nginx |
| Service | `frontend` | Internal frontend access (port `8080`) |
| Route | `frontend` | Exposes the frontend publicly over HTTPS |
| Secret | `package-tracker-secrets` | Stores database credentials and JWT secret |

### Bonus Resources

| Bonus | Directory | Resources |
|---|---|---|
| Bonus 1 (S2I) | `openshift/s2i/` | `ImageStream`s (`backend-s2i`, `frontend-builder`, `frontend-s2i`), `BuildConfig`s (`backend-s2i`, `frontend-builder`, `frontend-s2i`), trigger-enabled `Deployment`s, plus `.s2i/bin/` scripts and Nginx config |
| Bonus 2 (Pipeline) | `openshift/pipeline/` | `ImageStream`s (`package-tracker-backend`, `package-tracker-frontend`), `Pipeline` (`package-tracker-pipeline`), `PipelineRun` (`pipelinerun.yaml`) |

---

## 6. Storage & Secrets

### Storage

A `PersistentVolumeClaim` named `mysql-pvc` provides persistent storage for MySQL:

- Storage Class: `gp3`
- Storage Size: `1Gi`
- Access Mode: `ReadWriteOnce`

### Secrets

Sensitive values are stored in an OpenShift `Secret` named `package-tracker-secrets`:

- `db-user`
- `db-password`
- `mysql-root-password`
- `jwt-secret`

Never commit real credentials to GitHub. Create the Secret directly in your OpenShift project (do **not** apply `mysql/secret-template.yaml` with placeholder values):

```bash
oc create secret generic package-tracker-secrets \
  --from-literal=db-user=tracker \
  --from-literal=db-password='<YOUR_DB_PASSWORD>' \
  --from-literal=mysql-root-password='<YOUR_MYSQL_ROOT_PASSWORD>' \
  --from-literal=jwt-secret='<YOUR_JWT_SECRET>'
```

---

## 7. Standard Deployment Instructions (`oc` CLI)

Log in to your OpenShift cluster (copy the login command from the OpenShift Web Console) and select your project:

```bash
oc login --token=<YOUR_TOKEN> --server=<YOUR_SERVER_URL>
oc project <YOUR_PROJECT_NAME>
```

Move into the `openshift/` directory:

```bash
cd openshift
```

1. Create the `package-tracker-secrets` Secret using the command in Section 6.
2. Apply the database resources:

```bash
oc apply -f mysql/mysql-pvc.yaml
oc apply -f mysql/mysql-service.yaml
oc apply -f mysql/mysql-deployment.yaml
```

3. Apply the backend resources:

```bash
oc apply -f backend/
```

4. Apply the frontend resources:

```bash
oc apply -f frontend/
```

5. Check the deployed resources:

```bash
oc get pods
oc get services
oc get pvc
oc get routes
```

---

## 8. Bonus 1: Deploying with OpenShift Source-to-Image (S2I)

The S2I manifests in `openshift/s2i/` build both the Go backend and Angular frontend directly from GitHub (`https://github.com/MarwanT25/OpenShift_Project_Phase2.git`, branch `main`) inside OpenShift—without pulling pre-built application images from Docker Hub.

### How It Works

- **Backend S2I (`backend-s2i`):**
  - Uses `strategy.type: Source` with the cluster's `openshift/golang:latest` builder and `contextDir: backend`.
  - Runs `backend/.s2i/bin/assemble` (with `GOTOOLCHAIN=auto` to match `go.mod`) and `backend/.s2i/bin/run`.
  - Pushes the built image to `ImageStream/backend-s2i`.
- **Frontend Chained S2I (`frontend-builder` → `frontend-s2i`):**
  1. `frontend-builder` uses `strategy.type: Source` with `openshift/nodejs:latest` and `contextDir: frontend`, running `frontend/.s2i/bin/assemble` (`npm ci` + `npm run build`) to compile the Angular app into `/opt/app-root/src/dist/frontend/browser`.
  2. Once `frontend-builder:latest` finishes, an `ImageChange` trigger automatically starts `frontend-s2i` (`strategy.type: Source` with `openshift/nginx:latest`), which combines the compiled Angular output (`source.images`) with `openshift/s2i/frontend-nginx/nginx.conf` (non-root port `8080`, SPA fallback, `/api/` proxy to `backend:8000`) into `ImageStream/frontend-s2i`.
- **Automatic Rollouts:**
  - `openshift/s2i/backend-deployment.yaml` and `openshift/s2i/frontend-deployment.yaml` use the `image.openshift.io/triggers` annotation so OpenShift automatically updates and restarts Pods whenever an S2I build pushes a new image.

> **Note:** Make sure your latest commits (including `.s2i/bin/*` and `openshift/s2i/`) are pushed to GitHub before starting S2I builds. Also verify your cluster's `nodejs` S2I builder tag (`oc get istag -n openshift | grep nodejs`)—Angular 22 requires Node 22.22.3+ (or 24+); if `nodejs:latest` is older on your cluster, update `name: nodejs:latest` in `openshift/s2i/frontend-builder-buildconfig.yaml` to the newest `nodejs` tag available.

### Steps to Deploy via S2I

From the `openshift/` directory (after logging in and creating `package-tracker-secrets`):

1. Deploy MySQL, Services, and the public Route:

```bash
oc apply -f mysql/mysql-pvc.yaml
oc apply -f mysql/mysql-service.yaml
oc apply -f mysql/mysql-deployment.yaml
oc apply -f backend/backend-service.yaml
oc apply -f frontend/frontend-service.yaml
oc apply -f frontend/frontend-route.yaml
```

2. Create the S2I `ImageStream`s and `BuildConfig`s (this automatically triggers `backend-s2i` and `frontend-builder`, followed by `frontend-s2i`):

```bash
oc apply -f s2i/backend-imagestream.yaml
oc apply -f s2i/backend-buildconfig.yaml
oc apply -f s2i/frontend-imagestreams.yaml
oc apply -f s2i/frontend-builder-buildconfig.yaml
oc apply -f s2i/frontend-s2i-buildconfig.yaml
```

3. Monitor the S2I builds until all three show `Complete`:

```bash
oc get builds -w
# Inspect logs for any build:
oc logs -f bc/backend-s2i
oc logs -f bc/frontend-builder
oc logs -f bc/frontend-s2i
```

4. Apply the S2I-triggered Deployments:

```bash
oc apply -f s2i/backend-deployment.yaml
oc apply -f s2i/frontend-deployment.yaml
```

5. Verify the rollout and public route:

```bash
oc rollout status deployment/mysql
oc rollout status deployment/backend
oc rollout status deployment/frontend
oc get route frontend
```

To trigger a rebuild manually later (e.g., after pushing code to GitHub):

```bash
oc start-build backend-s2i --follow
oc start-build frontend-builder --follow
```

---

## 9. Bonus 2: Deploying with an OpenShift Pipeline (Tekton)

The Tekton manifests in `openshift/pipeline/` define a 4-stage OpenShift Pipeline (`tekton.dev/v1`) using OpenShift Pipelines' built-in cluster-resolved tasks from the `openshift-pipelines` namespace:

1. **`fetch-repository`** (`git-clone`): Clones the GitHub repository into a shared PVC workspace.
2. **`build-backend`** (`buildah`): Builds `backend/Containerfile` and pushes to the OpenShift internal registry (`image-registry.openshift-image-registry.svc:5000/<namespace>/package-tracker-backend:latest`).
3. **`build-frontend`** (`buildah`, runs after `build-backend` to stay within Developer Sandbox quotas): Builds `frontend/Containerfile` and pushes to the OpenShift internal registry (`package-tracker-frontend:latest`).
4. **`deploy-app`** (`openshift-client`): Verifies `package-tracker-secrets`, applies all `openshift/` manifests (MySQL, Backend, Frontend, Route), updates the Backend and Frontend Deployments to the freshly built internal-registry images, waits for all rollouts to succeed, and prints the public HTTPS Route URL.

### Steps to Run the OpenShift Pipeline

From the `openshift/` directory (after logging in and creating `package-tracker-secrets`):

1. Create the target `ImageStream`s and `Pipeline`:

```bash
oc apply -f pipeline/imagestreams.yaml
oc apply -f pipeline/pipeline.yaml
```

2. Trigger a new `PipelineRun` (uses `generateName`, so use `oc create`, not `oc apply`):

```bash
oc create -f pipeline/pipelinerun.yaml
```

3. Monitor the pipeline progress (via CLI or OpenShift Web Console → **Pipelines**):

```bash
oc get pipelinerun -w
# Or with the Tekton CLI:
tkn pipelinerun logs --last -f
```

4. Verify the running application and Route:

```bash
oc get pods
oc get route frontend
```

---

## 10. Public Access

The frontend is exposed publicly using an OpenShift Route with edge TLS termination. Retrieve the live URL with:

```bash
oc get route frontend -o jsonpath='https://{.spec.host}{"\n"}'
```

---

## 11. Verification

Verify the deployment end-to-end by checking:

- All three application Pods (`mysql`, `backend`, `frontend`) are `Running` and `1/1 Ready`.
- MySQL database and tables (`users`, `orders`, `order_status_history`) are initialized on `mysql-pvc`.
- Internal Services (`mysql`, `backend`, `frontend`) have active endpoints (`oc get endpoints`).
- The `frontend` Route is admitted and returns HTTP `200 OK`.
- Frontend → Backend → MySQL flow works end-to-end (register/login and create/view orders via the public Route URL).

---

## 12. Technologies Used

- Red Hat OpenShift (Deployments, Services, Routes, PVCs, Secrets, ImageStreams, S2I BuildConfigs)
- OpenShift Pipelines (Tekton `v1`, `git-clone`, `buildah`, `openshift-client`)
- Kubernetes & YAML
- Podman & Docker Hub
- Angular & Nginx
- Go / Gin
- MySQL 8.0
