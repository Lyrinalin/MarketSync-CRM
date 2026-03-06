# MarketSync Analytics & CRM

*Read this in [English](README.en.md) | [Русский](README.md) | [中文](README.zh.md)*

MarketSync Analytics & CRM is an automated mini-CRM system connecting Google Sheets, marketplaces, a PostgreSQL database, and analytics in Google BigQuery/Looker Studio. The system is designed for order processing, status synchronization by managers via Google Sheets, and sending aggregated daily statistics to the data warehouse.

## Business Goal

Provide a smooth data pipeline: Orders (Marketplace) -> DB (PostgreSQL) -> Manager Interface (Google Sheets) -> Analytics (BigQuery & Looker Studio). The system also ensures the reliability of background tasks (e.g., inventory synchronization, reviews parsing) with automatic alerting to Telegram in case of failures (errors).

## System Architecture

```mermaid
graph TD;
    A[Marketplace Webhook] -->|POST /api/orders| B(Node.js REST API);
    C[Google Sheets CRM] -->|GAS onEdit / status changed| B;
    C -->|GAS Menu / Sync Inventory| B;
    
    B -->|Read/Write| D[(PostgreSQL)];
    
    E[Cron Jobs Runner] -->|Poll 'pending' jobs| D;
    E -.->|Simulate API Errors| F[Telegram Bot Alert];
    F -->|/restart_job <id>| E;
    
    G[Daily BigQuery Sync Cron] -->|Fetch daily sales| D;
    G -->|Push metrics| H[(Google BigQuery)];
    H --> I[Looker Studio Dashboard];
```

## Functional Modules

1. **Core REST API & DB (Node.js + PostgreSQL)**:
   - Endpoints for creating orders, synchronizing inventory, and changing status.
   - Migrations (file `db-docs/migrations/001_init.sql`).
   - SQL optimizations and complex queries (LTV) are described in `db-docs/optimizations.md` with `EXPLAIN ANALYZE` examples.

2. **Google Sheets Frontend (GAS)**:
   - The code `google-apps-script/Code.gs` contains logic for creating a custom menu and an `onEdit` trigger to send the order assembly status back to the server.

3. **Background Jobs & Telegram Bot**:
   - Background tasks system (Cron polls the DB every 30 seconds).
   - "INVENTORY_SYNC" and "PARSE_REVIEWS" jobs simulate intermittent errors.
   - When a task fails, the error is written to `logs/error.log` (Winston) and sent to Telegram.
   - Supports the `/restart_job <id>` command for administrators to resume tasks.

4. **Analytics (BigQuery & Looker Studio)**:
   - A daily Cron (23:55) aggregates daily sales and pushes them to BigQuery.
   - The Looker Studio dashboard connects to BigQuery (mockup screenshot in documentation).

## Installation and Setup (Local Development)

### 1. Prerequisites

- Docker & Docker Compose
- Node.js v18+
- Telegram Bot Token (from BotFather)
- Google Cloud Service Account JSON (for BigQuery)

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Configuration

Create a `.env` file in the root of the project based on these variables:

```env
PORT=3000

# DB Settings (for local docker)
DB_USER=admin
DB_PASSWORD=password
DB_NAME=marketsync
DB_HOST=localhost
DB_PORT=5432

# Telegram
TELEGRAM_TOKEN=your_token
TELEGRAM_ADMIN_CHAT_ID=your_chat_id

# Google BigQuery
GOOGLE_PROJECT_ID=my-project-id
GOOGLE_KEY_FILE=./service-account.json
BIGQUERY_DATASET=marketsync_analytics
```

### 4. Start the Database

```bash
docker-compose up -d
```

Docker will automatically apply migrations from the `db-docs/migrations/` folder.

### 5. Start the Server

```bash
npm run build
npm start
# Or for development:
# npx nodemon
```

## Database Optimizations (SQL)

To review an example of optimizing a heavy query (calculating Customer LTV and ranking using window functions), see the `db-docs/optimizations.md` file.

## Example Looker Studio Dashboard

*(After setting up the BigQuery -> Looker Studio integration, you can visualize `daily_sales`)*
![Looker Studio Mockup](https://dummyimage.com/800x400/004466/ffffff&text=Looker+Studio+Dashboard+-+Daily+Revenue)
