## Database Container (Member 1)

### Prerequisites
Create the secrets (`db_user`, `db_password`) as described in `secrets/README.md`, then create the network and volume:

```bash
podman network create app-net || true
podman volume create db-data || true
```

### Build & Run
```bash
podman build -t docker.io/<dockerhub_user>/package-tracker-db:1.0 ./database

podman run -d --name db --network app-net \
  -v db-data:/var/lib/mysql:Z \
  --secret db_user --secret db_password \
  docker.io/<dockerhub_user>/package-tracker-db:1.0
```