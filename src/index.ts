import express from 'express';
import cors from 'cors';
import config from './config';
import logger from './services/logger';
import { setupTelegramBot } from './services/telegram';
import { initCronJobs } from './services/jobs';
import ordersRouter from './routes/orders';
import inventoryRouter from './routes/inventory';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/orders', ordersRouter);
app.use('/api/inventory', inventoryRouter);

app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

// Setup bot and cron
setupTelegramBot().catch(err => logger.error('Failed to setup Telegram Bot', err));
initCronJobs();

app.listen(config.port, () => {
    logger.info(`Server is running on port ${config.port}`);
});
