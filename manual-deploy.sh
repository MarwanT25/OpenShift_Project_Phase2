#!/usr/bin/env bash
set -euo pipefail

USER_NAME=marwantarek25
PROJECT=package-tracker

podman network create app-net || true
podman volume create db-data || true

podman run -d --name db --network app-net \
  -v db-data:/var/lib/mysql:Z \
  --secret db_user --secret db_password \
  docker.io/$USER_NAME/$PROJECT-db:1.0

# Wait until MySQL is really ready
until podman exec db mysqladmin ping -h 127.0.0.1 --silent; do sleep 2; done

podman run -d --name backend --network app-net -p 8000:8000 \
  -e DB_HOST=db -e DB_PORT=3306 -e DB_NAME=package_tracker \
  --secret db_user --secret db_password --secret jwt_secret \
  docker.io/$USER_NAME/$PROJECT-backend:1.0

podman run -d --name frontend --network app-net -p 8080:8080 \
  docker.io/$USER_NAME/$PROJECT-frontend:1.0