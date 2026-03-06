# MarketSync Analytics & CRM

*Read this in [English](README.en.md) | [Русский](README.md) | [中文](README.zh.md)*

MarketSync Analytics & CRM — это автоматизированная мини-CRM система, связывающая Google Sheets, маркетплейсы, базу данных PostgreSQL и аналитику в Google BigQuery/Looker Studio. Система предназначена для обработки заказов, синхронизации статусов менеджерами через Google Таблицы и отправки агрегированной суточной статистики в хранилище данных.

## Бизнес-цель

Обеспечить плавый пайплайн данных: Заказы (Маркетплейс) -> БД (PostgreSQL) -> Интерфейс Менеджера (Google Sheets) -> Аналитика (BigQuery & Looker Studio). Система также обеспечивает надежность фоновых задач (например, синхронизация остатков, парсинг отзывов) с автоматическим алертингом в Telegram в случае падений (ошибок).

## Архитектура системы

```mermaid
graph TD;
    A[Маркетплейс Webhook] -->|POST /api/orders| B(Node.js REST API);
    C[Google Sheets CRM] -->|GAS onEdit / status changed| B;
    C -->|GAS Menu / Sync Inventory| B;
    
    B -->|Чтение/Запись| D[(PostgreSQL)];
    
    E[Cron Jobs Runner] -->|Poll 'pending' jobs| D;
    E -.->|Simulate API Errors| F[Telegram Bot Alert];
    F -->|/restart_job <id>| E;
    
    G[Daily BigQuery Sync Cron] -->|Fetch daily sales| D;
    G -->|Push metrics| H[(Google BigQuery)];
    H --> I[Looker Studio Dashboard];
```

## Функциональные модули

1. **Core REST API & DB (Node.js + PostgreSQL)**:
   - Эндпоинты для создания заказов, синхронизации остатков и изменения статуса.
   - Миграции (файл `db-docs/migrations/001_init.sql`).
   - SQL оптимизации и сложные запросы (LTV) описаны в `db-docs/optimizations.md` с примерами `EXPLAIN ANALYZE`.

2. **Google Sheets Frontend (GAS)**:
   - Код `google-apps-script/Code.gs` содержит логику для создания кастомного меню и триггера `onEdit` для отправки статуса сборки заказа обратно на сервер.

3. **Background Jobs & Telegram Bot**:
   - Система фоновых задач (Cron опрашивает каждые 30 секунд БД).
   - Джоб "INVENTORY_SYNC" и "PARSE_REVIEWS" имитируют плавающие ошибки.
   - При падении задачи ошибка пишется в `logs/error.log` (Winston) и отправляется в Telegram.
   - Поддерживается команда `/restart_job <id>` для возобновления задачи администратором.

4. **Analytics (BigQuery & Looker Studio)**:
   - Ежедневный Крон (23:55) агрегирует дневные продажи и пушит их в BigQuery.
   - Дашборд в Looker Studio подключается к BigQuery (скриншот-пример в документации).

## Установка и запуск (Local Development)

### 1. Предварительные требования

- Docker & Docker Compose
- Node.js v18+
- Telegram Bot Token (от BotFather)
- Google Cloud Service Account JSON (для BigQuery)

### 2. Установка зависимостей

```bash
npm install
```

### 3. Настройка окружения

Создайте файл `.env` в корне проекта на основе переменных:

```env
PORT=3000

# Настройки DB (для локального докера)
DB_USER=admin
DB_PASSWORD=password
DB_NAME=marketsync
DB_HOST=localhost
DB_PORT=5432

# Telegram
TELEGRAM_TOKEN=ваш_токен
TELEGRAM_ADMIN_CHAT_ID=ваш_chat_id

# Google BigQuery
GOOGLE_PROJECT_ID=my-project-id
GOOGLE_KEY_FILE=./service-account.json
BIGQUERY_DATASET=marketsync_analytics
```

### 4. Запуск Базы Данных

```bash
docker-compose up -d
```

Docker автоматически применит миграции из папки `db-docs/migrations/`.

### 5. Запуск сервера

```bash
npm run build
npm start
# Или для разработки:
# npx nodemon
```

## Оптимизации БД (SQL)

Для ознакомления с примером оптимизации тяжелого запроса (взятие Customer LTV и ранжирование с помощью оконных функций), см. файл `db-docs/optimizations.md`.

## Пример Дашборда Looker Studio

*(После настройки интеграции BigQuery -> Looker Studio, можно визуализировать `daily_sales`)*
![Looker Studio Mockup](https://dummyimage.com/800x400/004466/ffffff&text=Looker+Studio+Dashboard+-+Daily+Revenue)
