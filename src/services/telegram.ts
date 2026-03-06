import { Telegraf } from 'telegraf';
import config from '../config';
import logger from './logger';
import db from '../db';

let bot: Telegraf | null = null;

export const setupTelegramBot = async () => {
    if (!config.telegram.token) {
        logger.warn('Telegram token not provided. Bot is disabled.');
        return;
    }

    bot = new Telegraf(config.telegram.token);

    bot.command('restart_job', async (ctx) => {
        // e.g. /restart_job 45
        const messageParts = ctx.message.text.split(' ');
        if (messageParts.length < 2) {
            return ctx.reply('Please provide a job ID. Usage: /restart_job <id>');
        }

        const jobId = parseInt(messageParts[1], 10);
        if (isNaN(jobId)) {
            return ctx.reply('Invalid job ID.');
        }

        try {
            const res = await db.query(`UPDATE background_jobs SET status = 'pending', retry_count = retry_count + 1 WHERE id = $1 RETURNING *`, [jobId]);
            if (res.rowCount === 0) {
                return ctx.reply(`Job ${jobId} not found.`);
            }
            ctx.reply(`Job ${jobId} status reset to 'pending'. It will be retried shortly.`);
            logger.info(`Admin restarted job ${jobId} via Telegram`);
        } catch (error) {
            logger.error(`Failed to restart job ${jobId} via Telegram`, error);
            ctx.reply('Internal error while trying to restart job.');
        }
    });

    bot.launch();
    logger.info('Telegram bot initialized');

    // Enable graceful stop
    process.once('SIGINT', () => bot?.stop('SIGINT'));
    process.once('SIGTERM', () => bot?.stop('SIGTERM'));
};

export const sendAdminAlert = async (message: string) => {
    if (bot && config.telegram.adminChatId) {
        try {
            await bot.telegram.sendMessage(config.telegram.adminChatId, message);
        } catch (error) {
            logger.error('Failed to send Telegram alert', error);
        }
    } else {
        logger.warn('Cannot send Telegram alert (bot or chat ID not configured): ' + message);
    }
};
