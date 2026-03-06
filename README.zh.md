# MarketSync Analytics & CRM

*Read this in [English](README.en.md) | [Русский](README.md) | [中文](README.zh.md)*

MarketSync Analytics & CRM 是一个自动化的迷你 CRM 系统，连接了 Google Sheets、电商平台（Marketplaces）、PostgreSQL 数据库以及 Google BigQuery/Looker Studio 中的分析功能。该系统专为订单处理、经理通过 Google 表格同步状态，以及将每日聚合统计数据发送到数据仓库而设计。

## 业务目标

提供流畅的数据管道：订单 (电商平台) -> 数据库 (PostgreSQL) -> 经理界面 (Google Sheets) -> 分析 (BigQuery & Looker Studio)。该系统还能确保后台任务（例如库存同步、评论抓取）的可靠性，并在发生故障（错误）时自动向 Telegram 发送警报。

## 系统架构

```mermaid
graph TD;
    A[Marketplace Webhook] -->|POST /api/orders| B(Node.js REST API);
    C[Google Sheets CRM] -->|GAS onEdit / status changed| B;
    C -->|GAS Menu / Sync Inventory| B;
    
    B -->|读/写| D[(PostgreSQL)];
    
    E[Cron Jobs Runner] -->|Poll 'pending' jobs| D;
    E -.->|Simulate API Errors| F[Telegram Bot Alert];
    F -->|/restart_job <id>| E;
    
    G[Daily BigQuery Sync Cron] -->|Fetch daily sales| D;
    G -->|Push metrics| H[(Google BigQuery)];
    H --> I[Looker Studio Dashboard];
```

## 功能模块

1. **核心 REST API 和数据库 (Node.js + PostgreSQL)**：
   - 用于创建订单、同步库存和更改状态的端点 (Endpoints)。
   - 数据库迁移（文件 `db-docs/migrations/001_init.sql`）。
   - SQL 优化和复杂查询 (LTV) 已在 `db-docs/optimizations.md` 中进行了说明，并附有 `EXPLAIN ANALYZE` 示例。

2. **Google Sheets 前端 (GAS)**：
   - 代码 `google-apps-script/Code.gs` 包含创建自定义菜单以及使用 `onEdit` 触发器将订单组装状态发送回服务器的逻辑。

3. **后台任务 & Telegram 机器人 (Background Jobs & Telegram Bot)**：
   - 后台任务系统（Cron 每 30 秒轮询一次数据库）。
   - "INVENTORY_SYNC" 和 "PARSE_REVIEWS" 任务会模拟间歇性错误。
   - 当任务失败时，错误会被记录到 `logs/error.log` (Winston) 并发送至 Telegram。
   - 支持 `/restart_job <id>` 命令，供管理员恢复任务。

4. **分析 (Analytics - BigQuery & Looker Studio)**：
   - 每日 Cron (23:55) 会聚合当天的销售额，并将其推送到 BigQuery。
   - Looker Studio 仪表板连接到 BigQuery（文档中含有模型截图）。

## 安装和运行 (本地开发)

### 1. 先决条件

- Docker & Docker Compose
- Node.js v18+
- Telegram Bot Token (从 BotFather 获取)
- Google Cloud Service Account JSON (用于 BigQuery)

### 2. 安装依赖项

```bash
npm install
```

### 3. 环境配置

基于以下变量在项目根目录创建一个 `.env` 文件：

```env
PORT=3000

# 数据库设置（用于本地 docker）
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

### 4. 启动数据库

```bash
docker-compose up -d
```

Docker 将自动应用 `db-docs/migrations/` 文件夹中的迁移。

### 5. 启动服务器

```bash
npm run build
npm start
# 或者用于开发：
# npx nodemon
```

## 数据库优化 (SQL)

要查看优化繁重查询（计算客户 LTV 并使用窗口函数进行排名）的示例，请参阅 `db-docs/optimizations.md` 文件。

## Looker Studio 仪表板示例

*(在设置 BigQuery -> Looker Studio 集成后，您可以可视化 `daily_sales`)*
![Looker Studio Mockup](https://dummyimage.com/800x400/004466/ffffff&text=Looker+Studio+Dashboard+-+Daily+Revenue)
