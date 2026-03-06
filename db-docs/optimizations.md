# SQL Optimizations

## Business Scenario

Calculate Customer LTV (Life-Time Value) by taking the total sum of their completed orders, and rank them using window functions to find the top buyers in each month.

### The Bad Query (Slow)

```sql
SELECT 
    c.name,
    EXTRACT(MONTH FROM o.created_at) as order_month,
    (SELECT SUM(total_amount) FROM orders o2 WHERE o2.customer_name = c.name AND o2.status = 'COMPLETED') as ltv
FROM 
    orders o
JOIN 
    (SELECT DISTINCT customer_name as name FROM orders) c ON c.name = o.customer_name
WHERE 
    o.status = 'COMPLETED'
GROUP BY 
    c.name, EXTRACT(MONTH FROM o.created_at);
```

**Why it is slow (as seen in `EXPLAIN ANALYZE`):**

- Correlated subquery `(SELECT SUM(...) ...)` runs for EVERY grouped row.
- `DISTINCT` on a calculated subquery causes a heavy sort/hash aggregate.
- Full table scans since there are no indexes on `customer_name` or `status`.

### The Optimized Query

```sql
-- 1. Create necessary indexes
CREATE INDEX idx_orders_status_customer ON orders(status, customer_name, created_at);

-- 2. Refactored using Window Functions and CTE
WITH MonthlyStats AS (
    SELECT 
        customer_name,
        DATE_TRUNC('month', created_at) AS order_month,
        SUM(total_amount) AS month_total,
        SUM(SUM(total_amount)) OVER (PARTITION BY customer_name) AS total_ltv
    FROM 
        orders
    WHERE 
        status = 'COMPLETED'
    GROUP BY 
        customer_name, DATE_TRUNC('month', created_at)
)
SELECT 
    customer_name,
    order_month,
    month_total,
    total_ltv,
    RANK() OVER (PARTITION BY order_month ORDER BY month_total DESC) as month_rank
FROM 
    MonthlyStats
ORDER BY 
    order_month DESC, month_rank ASC;
```

**Why it is fast:**

- Computes aggregates efficiently in a single pass using `GROUP BY` and Window functions (`SUM(...) OVER(...)`).
- Uses the composite index `idx_orders_status_customer` to quickly filter by `status = 'COMPLETED'` and group by `customer_name`.
- Ranking is applied in a second pass over the aggregated data via `RANK() OVER(...)`.
