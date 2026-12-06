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
## Backend Container (Member 2)

### Prerequisites
Secrets `db_user`, `db_password` (see `secrets/README.md`) plus the JWT secret:

```bash
printf 'ChangeMe_Jwt_Secret_123' | podman secret create jwt_secret -
```

The DB container (`db`) must be running on `app-net`.

### Build & Run
```bash
podman build -t docker.io/<dockerhub_user>/package-tracker-backend:1.0 ./backend

podman run -d --name backend --network app-net -p 8000:8000 \
  -e DB_HOST=db -e DB_PORT=3306 -e DB_NAME=package_tracker \
  --secret db_user --secret db_password --secret jwt_secret \
  docker.io/<dockerhub_user>/package-tracker-backend:1.0
```

### Integration verification
```bash
curl http://localhost:8000/health
curl -X POST http://localhost:8000/api/auth/register -H 'Content-Type: application/json' \
  -d '{"name":"Test User","email":"test@example.com","phone":"01012345678","password":"Test@12345"}'
TOKEN=$(curl -s -X POST http://localhost:8000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"test@example.com","password":"Test@12345"}' | sed -E 's/.*"token":"([^"]+)".*/\1/')
curl -X POST http://localhost:8000/api/orders -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"pickup_location":"Cairo","dropoff_location":"Giza","package_details":"Box","delivery_time":"2026-12-20T14:00"}'
curl http://localhost:8000/api/orders/my-orders -H "Authorization: Bearer $TOKEN"
curl http://localhost:8080/api/orders/my-orders -H "Authorization: Bearer $TOKEN"   # through frontend proxy
podman exec db sh -c 'mysql -u"$(cat /run/secrets/db_user)" -p"$(cat /run/secrets/db_password)" package_tracker -e "SELECT id,email,role FROM users; SELECT id,status FROM orders;"'
podman logs backend
podman exec backend getent hosts db
podman exec backend id
podman history docker.io/<dockerhub_user>/package-tracker-backend:1.0
```
## Frontend Container (Member 3)

### Prerequisites
The DB (`db`) and backend (`backend`) containers must be running on `app-net` (see the sections above). The frontend needs the container name `backend` to exist on the network, because nginx forwards `/api/` requests to `http://backend:8000`.

### Build & Run
```bash
podman build -t docker.io/<dockerhub_user>/package-tracker-frontend:1.0 ./frontend

podman run -d --name frontend --network app-net -p 8080:8080 \
  docker.io/<dockerhub_user>/package-tracker-frontend:1.0
```

How it works:
- Multi-stage build: Node 22 builds the Angular app, then the result is served by `nginx-unprivileged` (non-root, port 8080).
- The Angular code calls the relative URL `/api/...`, so the browser never needs to know the backend address.
- `nginx.conf` serves the static files and proxies `/api/` to `backend:8000` through `app-net`.

### Frontend verification
```bash
podman exec frontend id
podman images | grep frontend
curl http://localhost:8080/api/orders/my-orders   # reaches the backend through nginx (401 = backend answered)
```
Open http://localhost:8080, register a user and log in.

(Screenshots: login page, `podman exec frontend id`, image size.)

---

## Manual Deployment, Without Compose (Member 3)

### Prerequisites
- Podman installed and running (`podman machine start` on Windows/Mac)
- Secrets created: `db_user`, `db_password`, `jwt_secret` (see `secrets/README.md` and the sections above)
- Images built: `package-tracker-db:1.0`, `package-tracker-backend:1.0`, `package-tracker-frontend:1.0`

### Run everything with one script
```bash
chmod +x manual-deploy.sh
./manual-deploy.sh
```

### What the script does
1. `podman network create app-net`: a private network so containers reach each other by name (`db`, `backend`).
2. `podman volume create db-data`: persistent storage for the database.
3. Starts `db`: volume mounted at `/var/lib/mysql`, credentials injected with `--secret` (files in `/run/secrets/`).
4. Waits until MySQL answers `mysqladmin ping`.
5. Starts `backend`: port 8000, env vars `DB_HOST=db`, `DB_PORT=3306`, `DB_NAME=package_tracker`, secrets `db_user`, `db_password`, `jwt_secret`.
6. Starts `frontend`: port 8080, proxies `/api/` to `backend:8000`.

### Verification
```bash
podman ps
podman network inspect app-net
podman logs backend
curl http://localhost:8000/health
```
Open http://localhost:8080, register a user and log in.

(Screenshots: `podman ps`, backend logs, working UI.)

### Cleanup
```bash
podman rm -f frontend backend db
podman network rm app-net
```
**Warning:** `podman volume rm db-data` permanently deletes all database data.

![Frontend login page](screenshots/frontend-login.png)
![Frontend runs as non-root](screenshots/frontend-id.png)
![Frontend image size](screenshots/frontend-size.png)
![All containers running](screenshots/podman-ps.png)
![Working UI](screenshots/ui.png)