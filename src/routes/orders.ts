import { Router } from 'express';
import db from '../db';
import logger from '../services/logger';

const router = Router();

// Webhook from marketplace
router.post('/', async (req, res) => {
    const { marketplace_order_id, customer_name, total_amount, items } = req.body;
    try {
        const orderResult = await db.query(
            `INSERT INTO orders (marketplace_order_id, customer_name, total_amount) 
             VALUES ($1, $2, $3) RETURNING id`,
            [marketplace_order_id, customer_name, total_amount]
        );
        const orderId = orderResult.rows[0].id;
        
        for (const item of items) {
            await db.query(
                `INSERT INTO order_items (order_id, product_name, quantity, price) 
                 VALUES ($1, $2, $3, $4)`,
                [orderId, item.product_name, item.quantity, item.price]
            );
        }
        res.status(201).json({ success: true, orderId });
    } catch (error) {
        logger.error('Error creating order', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Sync from Google Sheets (onEdit)
router.post('/:id/status', async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    try {
        await db.query(`UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2`, [status, id]);
        logger.info(`Order ${id} status updated to ${status}`);
        res.json({ success: true });
    } catch (error) {
        logger.error(`Error updating order ${id} status`, error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
