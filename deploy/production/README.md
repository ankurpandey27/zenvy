# Zenvy Production Deploy (Docker)

This deploy layout runs:

- `zenvy-api` (NestJS API)
- `zenvy-mongodb` (MongoDB)
- `zenvy-redis` (Redis cache/queue)

## 1) Prepare server

- Ubuntu 22.04+ or any Linux VM
- Docker + Docker Compose plugin installed
- Open firewall for `4100` (or expose via reverse proxy)

## 2) Configure env

```bash
cd deploy/production
cp .env.production.example .env.production
```

Update:

- `JWT_SECRET`
- `ADMIN_PASSWORD`
- `CORS_ORIGINS`

## 3) Build and run

From repo root:

```bash
docker compose -f deploy/production/docker-compose.prod.yml --env-file deploy/production/.env.production up -d --build
```

## 4) Verify

```bash
curl http://127.0.0.1:4100/api/v1/health
```

Expected:

```json
{"ok":true,"service":"zenvy-api"}
```

## 5) Expose publicly (recommended)

Use Nginx/Caddy with HTTPS and proxy to `http://127.0.0.1:4100`.
