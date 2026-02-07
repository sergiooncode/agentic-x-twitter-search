.PHONY: help up down restart logs build clean ps shell-prisma shell-redis shell-app shell-mcp prisma-generate prisma-migrate prisma-studio start-mcp stop-mcp logs-mcp

# Default target
.DEFAULT_GOAL := help

# Docker Compose file
COMPOSE_FILE := docker-compose.yml

help: ## Show this help message
	@echo "Available commands:"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'

up: ## Start all services in detached mode
	docker compose -f $(COMPOSE_FILE) up -d
	@echo "Services started. Use 'make logs' to view logs."

up-build: ## Build and start all services
	docker compose -f $(COMPOSE_FILE) up -d --build

down: ## Stop all services
	docker compose -f $(COMPOSE_FILE) down

down-volumes: ## Stop all services and remove volumes
	docker compose -f $(COMPOSE_FILE) down -v

restart: ## Restart all services
	docker compose -f $(COMPOSE_FILE) restart

logs: ## View logs from all services
	docker compose -f $(COMPOSE_FILE) logs -f

logs-app: ## View logs from app service only
	docker compose -f $(COMPOSE_FILE) logs -f app

logs-postgres: ## View logs from postgres service only
	docker compose -f $(COMPOSE_FILE) logs -f postgres

logs-redis: ## View logs from redis service only
	docker compose -f $(COMPOSE_FILE) logs -f redis

logs-mcp: ## View logs from mcp service only
	docker compose -f $(COMPOSE_FILE) logs -f mcp

build: ## Build all services
	docker compose -f $(COMPOSE_FILE) build

build-no-cache: ## Build all services without cache
	docker compose -f $(COMPOSE_FILE) build --no-cache

ps: ## Show status of all services
	docker compose -f $(COMPOSE_FILE) ps

clean: ## Stop services and remove containers, networks (keeps volumes)
	docker compose -f $(COMPOSE_FILE) down

clean-all: ## Stop services and remove containers, networks, and volumes
	docker compose -f $(COMPOSE_FILE) down -v
	@echo "All services and volumes removed."

# Database commands
prisma-generate: ## Generate Prisma client
	docker compose -f $(COMPOSE_FILE) exec app npm run prisma:generate

prisma-migrate: ## Run Prisma migrations
	docker compose -f $(COMPOSE_FILE) exec app npm run prisma:migrate

prisma-studio: ## Open Prisma Studio (requires port forwarding)
	docker compose -f $(COMPOSE_FILE) exec -d app npm run prisma:studio
	@echo "Prisma Studio started. Access at http://localhost:5555"

# Shell access
shell-app: ## Open shell in app container
	docker compose -f $(COMPOSE_FILE) exec app sh

shell-postgres: ## Open psql shell in postgres container
	docker compose -f $(COMPOSE_FILE) exec postgres psql -U twitter_search_user -d twitter_search_db

shell-redis: ## Open redis-cli in redis container
	docker compose -f $(COMPOSE_FILE) exec redis redis-cli

shell-mcp: ## Open shell in mcp container
	docker compose -f $(COMPOSE_FILE) exec mcp sh

# Service-specific commands
start-postgres: ## Start only postgres service
	docker compose -f $(COMPOSE_FILE) up -d postgres

start-redis: ## Start only redis service
	docker compose -f $(COMPOSE_FILE) up -d redis

start-app: ## Start only app service (requires postgres and redis)
	docker compose -f $(COMPOSE_FILE) up -d app

start-mcp: ## Start only mcp service (mock mode default)
	docker compose -f $(COMPOSE_FILE) up -d mcp

stop-postgres: ## Stop postgres service
	docker compose -f $(COMPOSE_FILE) stop postgres

stop-redis: ## Stop redis service
	docker compose -f $(COMPOSE_FILE) stop redis

stop-app: ## Stop app service
	docker compose -f $(COMPOSE_FILE) stop app

stop-mcp: ## Stop mcp service
	docker compose -f $(COMPOSE_FILE) stop mcp

# Health checks
health: ## Check health of all services
	@echo "Checking service health..."
	@docker compose -f $(COMPOSE_FILE) ps
	@echo "\nPostgres:"
	@docker compose -f $(COMPOSE_FILE) exec -T postgres pg_isready -U twitter_search_user -d twitter_search_db || echo "  ❌ Postgres not ready"
	@echo "Redis:"
	@docker compose -f $(COMPOSE_FILE) exec -T redis redis-cli ping || echo "  ❌ Redis not ready"

# Development helpers
dev: up ## Start all services for development
	@echo "Development environment ready!"
	@echo "  Postgres: localhost:5432"
	@echo "  Redis: localhost:6379"
	@echo "  App: localhost:3000"

reset: down-volumes up-build ## Reset everything: remove volumes, rebuild, and start
	@echo "Environment reset complete!"

