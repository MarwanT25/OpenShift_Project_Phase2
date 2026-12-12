# Package Tracking System – OpenShift Deployment (Phase 3)

## 1. Project Overview

This project deploys the Package Tracking System on Red Hat OpenShift using Kubernetes resources.

The application consists of three main components:

- **Frontend:** Angular application served using Nginx.
- **Backend:** Go application using the Gin framework.
- **Database:** MySQL database for storing application data.

## 2. Architecture

The application follows a three-tier architecture:

1. Users access the Angular frontend through an OpenShift Route.
2. The frontend communicates with the Go backend through an internal OpenShift Service.
3. The backend communicates with the MySQL database through an internal OpenShift Service.

## 3. Docker Images

The deployment uses the following images from Docker Hub:

| Component | Image |
|---|---|
| Frontend | `docker.io/amrkarem66/package-tracker-frontend:1.0` |
| Backend | `docker.io/amrkarem66/package-tracker-backend:1.0` |
| Database | `docker.io/amrkarem66/package-tracker-db:1.0` |

## 4. OpenShift Resources

| Resource | Name | Purpose |
|---|---|---|
| Deployment | mysql | Runs MySQL |
| Service | mysql | Internal database access |
| PersistentVolumeClaim | mysql-pvc | Persistent database storage |
| Deployment | backend | Runs the Go backend |
| Service | backend | Internal backend access |
| Deployment | frontend | Runs Angular and Nginx |
| Service | frontend | Internal frontend access |
| Route | frontend | Exposes the frontend publicly |
| Secret | package-tracker-secrets | Stores sensitive credentials |

## 5. Storage

A PersistentVolumeClaim named `mysql-pvc` is used to provide persistent storage for MySQL.

- Storage Class: `gp3`
- Storage Size: `1Gi`
- Access Mode: `ReadWriteOnce`

## 6. Configuration and Secrets

Sensitive values such as database passwords and the JWT secret are stored in an OpenShift Secret named `package-tracker-secrets`.

The application references Secret keys through environment variables or mounted Secret files.

Actual credentials must never be committed to GitHub.

## 7. Deployment Instructions

Log in to the OpenShift cluster and select the project:

```bash
oc project amrkarem22-dev
```

Create the Secret separately using your own credentials. Do not apply the placeholder Secret template.

Apply the database resources:

```bash
oc apply -f mysql/mysql-pvc.yaml
oc apply -f mysql/mysql-service.yaml
oc apply -f mysql/mysql-deployment.yaml
```

Apply the backend resources:

```bash
oc apply -f backend/
```

Apply the frontend resources:

```bash
oc apply -f frontend/
```

Check the resources:

```bash
oc get pods
oc get services
oc get pvc
oc get routes
```

## 8. Public Access

The frontend is exposed using an OpenShift Route.

The generated Route hostname can be retrieved using:

```bash
oc get route frontend
```

## 9. Verification

The deployment was verified by checking:

- All three application Pods reached the Running state.
- MySQL database and application tables were initialized.
- Backend and frontend Services were created.
- The frontend Route was admitted by the OpenShift router.
- The public frontend endpoint returned HTTP 200 OK.

## 10. Technologies Used

- Red Hat OpenShift
- Kubernetes
- YAML
- Podman
- Docker Hub
- Angular
- Nginx
- Go / Gin
- MySQL