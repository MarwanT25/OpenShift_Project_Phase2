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
