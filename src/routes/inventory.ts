import { Router } from 'express';
import db from '../db';
import logger from '../services/logger';

const router = Router();

// Custom menu action from Google Sheets
router.post('/sync', async (req, res) => {
    try {
        // Enqueue a background job for inventory sync
        const result = await db.query(`
            INSERT INTO background_jobs (job_type, status) 
            VALUES ('INVENTORY_SYNC', 'pending') RETURNING id
        `);
        logger.info('Enqueued Inventory Sync job', { jobId: result.rows[0].id });
        res.json({ success: true, message: 'Inventory sync started' });
    } catch (error) {
        logger.error('Error starting inventory sync', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
