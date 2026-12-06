
#!/usr/bin/env bash
set -euo pipefail

DOCKERHUB_USER="amrkarem66"
PROJECT="package-tracker"
REGISTRY="docker.io"

echo "Logging in to Docker Hub..."
podman login "$REGISTRY" -u "$DOCKERHUB_USER"

echo "Building images..."
podman build -t "$REGISTRY/$DOCKERHUB_USER/$PROJECT-db:1.0" -f database/Containerfile database
podman build -t "$REGISTRY/$DOCKERHUB_USER/$PROJECT-backend:1.0" -f backend/Containerfile backend
podman build -t "$REGISTRY/$DOCKERHUB_USER/$PROJECT-frontend:1.0" -f frontend/Containerfile frontend

echo "Tagging images..."
for service in db backend frontend; do
    podman tag "$REGISTRY/$DOCKERHUB_USER/$PROJECT-$service:1.0" \
               "$REGISTRY/$DOCKERHUB_USER/$PROJECT-$service:latest"
done

echo "Pushing images..."
for service in db backend frontend; do
    podman push "$REGISTRY/$DOCKERHUB_USER/$PROJECT-$service:1.0"
    podman push "$REGISTRY/$DOCKERHUB_USER/$PROJECT-$service:latest"
done

echo "All images built, tagged, and pushed successfully!"
