# Prisma Docker Compose Commands

## Prerequisites

Make sure your docker-compose services are running:
```bash
docker compose up -d postgres
```

## Prisma Generate

Generate the Prisma client inside the app container:

```bash
docker compose exec app npm run prisma:generate
```

Or using npx directly:
```bash
docker compose exec app npx prisma generate --schema=./libs/db/prisma/schema.prisma
```

## Prisma Migrate

Run database migrations:

```bash
docker compose exec app npm run prisma:migrate
```

Or using npx directly:
```bash
docker compose exec app npx prisma migrate dev --schema=./libs/db/prisma/schema.prisma --name init-api-request-log
```

## Prisma Studio

Open Prisma Studio to view/edit your database:

```bash
docker compose exec app npm run prisma:studio
```

Or using npx directly:
```bash
docker compose exec app npx prisma studio --schema=./libs/db/prisma/schema.prisma
```

Note: If you need to access Prisma Studio from your host machine, you'll need to expose the port (default 5555) in docker-compose.yml.

## One-time Setup (First Time)

For the first time setup, run these commands in order:

1. **Start the database:**
   ```bash
   docker compose up -d postgres
   ```

2. **Generate Prisma client:**
   ```bash
   docker compose exec app npm run prisma:generate
   ```

3. **Create and run initial migration:**
   ```bash
   docker compose exec app npm run prisma:migrate
   ```

## Quick Reference

| Command | Docker Compose Equivalent |
|---------|---------------------------|
| `npm run prisma:generate` | `docker compose exec app npm run prisma:generate` |
| `npm run prisma:migrate` | `docker compose exec app npm run prisma:migrate` |
| `npx prisma generate` | `docker compose exec app npx prisma generate --schema=./libs/db/prisma/schema.prisma` |
| `npx prisma migrate dev` | `docker compose exec app npx prisma migrate dev --schema=./libs/db/prisma/schema.prisma` |


