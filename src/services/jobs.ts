import cron from 'node-cron';
import db from '../db';
import logger from './logger';
import { sendAdminAlert } from './telegram';
import { syncWithBigQuery } from './bigquery';

const runPendingJobs = async () => {
    try {
        // Fetch up to 5 pending jobs
        const res = await db.query(`
            UPDATE background_jobs 
            SET status = 'processing', updated_at = NOW() 
            WHERE id IN (
                SELECT id FROM background_jobs WHERE status = 'pending' LIMIT 5 FOR UPDATE SKIP LOCKED
            )
            RETURNING *
        `);

        for (const job of res.rows) {
            try {
                if (job.job_type === 'INVENTORY_SYNC') {
                    // Simulate inventory sync with 40% chance of failure (as requested)
                    if (Math.random() < 0.4) {
                        throw new Error('Timeout connecting to inventory API');
                    }
                    setTimeout(async () => {
                        await db.query(`UPDATE background_jobs SET status = 'completed', updated_at = NOW() WHERE id = $1`, [job.id]);
                        logger.info(`Job ${job.id} (INVENTORY_SYNC) completed successfully`);
                    }, 2000);
                } else if (job.job_type === 'PARSE_REVIEWS') {
                    // Simulate parsing reviews
                    if (Math.random() < 0.4) {
                        throw new Error('CAPTCHA blocked request during scraping');
                    }
                    await db.query(`UPDATE background_jobs SET status = 'completed', updated_at = NOW() WHERE id = $1`, [job.id]);
                } else {
                    await db.query(`UPDATE background_jobs SET status = 'completed', updated_at = NOW() WHERE id = $1`, [job.id]);
                }
            } catch (error: any) {
                // Keep status processing? The requirements say: "remains in processing status in the db" but an alert is sent.
                const errorText = error.message || 'Unknown error';
                logger.error(`Job ${job.id} failed`, { error: errorText, stack: error.stack });
                
                await db.query(`UPDATE background_jobs SET error_text = $1, updated_at = NOW() WHERE id = $2`, [errorText, job.id]);
                // Send telegram alert
                sendAdminAlert(`Внимание, джоб №${job.id} завис (тип ${job.job_type}). Текст ошибки: ${errorText}\n\nДля перезапуска введите: /restart_job ${job.id}`);
            }
        }
    } catch (error) {
        logger.error('Error in job runner', error);
    }
};

export const initCronJobs = () => {
    // Run background jobs processor every 30 seconds
    cron.schedule('*/30 * * * * *', () => {
        runPendingJobs();
    });

    // Run BigQuery Aggregation at 23:55 every day
    cron.schedule('55 23 * * *', async () => {
        logger.info('Running daily BigQuery export');
        try {
            await syncWithBigQuery();
        } catch (err) {
            logger.error('Daily BigQuery export failed', err);
            sendAdminAlert('Daily BigQuery export failed: ' + (err as Error).message);
        }
    });

    // Enqueue parse reviews job periodically (every 5 minutes for demonstration)
    cron.schedule('*/5 * * * *', async () => {
        await db.query(`INSERT INTO background_jobs (job_type) VALUES ('PARSE_REVIEWS')`);
    });

    logger.info('Cron jobs initialized');
};
