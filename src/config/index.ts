import dotenv from 'dotenv';
dotenv.config();

export default {
    port: process.env.PORT || 3000,
    db: {
        user: process.env.DB_USER || 'admin',
        host: process.env.DB_HOST || 'localhost',
        database: process.env.DB_NAME || 'marketsync',
        password: process.env.DB_PASSWORD || 'password',
        port: parseInt(process.env.DB_PORT || '5432', 10),
    },
    telegram: {
        token: process.env.TELEGRAM_TOKEN || '',
        adminChatId: process.env.TELEGRAM_ADMIN_CHAT_ID || '',
    },
    google: {
        projectId: process.env.GOOGLE_PROJECT_ID || '',
        keyFile: process.env.GOOGLE_KEY_FILE || '',
        bigQueryDataset: process.env.BIGQUERY_DATASET || 'marketsync_analytics'
    }
};
