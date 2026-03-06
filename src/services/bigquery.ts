import { BigQuery } from '@google-cloud/bigquery';
import config from '../config';
import db from '../db';
import logger from './logger';

let bigquery: BigQuery | null = null;

if (config.google.projectId && config.google.keyFile) {
    bigquery = new BigQuery({
        projectId: config.google.projectId,
        keyFilename: config.google.keyFile,
    });
}

export const syncWithBigQuery = async () => {
    if (!bigquery) {
        logger.warn('BigQuery not configured, skipping daily export.');
        return;
    }

    try {
        // Aggregate daily sales
        const result = await db.query(`
            SELECT 
                DATE(created_at) as report_date,
                COUNT(id) as total_orders,
                SUM(total_amount) as total_revenue
            FROM orders
            WHERE DATE(created_at) = CURRENT_DATE
            GROUP BY DATE(created_at)
        `);

        if (result.rowCount === 0) {
            logger.info('No orders to sync to BigQuery today.');
            return;
        }

        const dataset = bigquery.dataset(config.google.bigQueryDataset);
        const table = dataset.table('daily_sales');

        // Insert rows
        await table.insert(result.rows);
        logger.info(`Successfully synced ${result.rowCount} rows to BigQuery`);
    } catch (error) {
        logger.error('BigQuery sync error', error);
        throw error;
    }
};
