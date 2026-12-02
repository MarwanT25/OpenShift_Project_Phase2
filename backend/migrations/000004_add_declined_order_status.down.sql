
UPDATE orders
SET status = 'pending'
WHERE status = 'declined';

ALTER TABLE orders
MODIFY COLUMN status ENUM(
    'pending',
    'assigned',
    'accepted',
    'picked_up',
    'in_transit',
    'delivered',
    'cancelled'
) NOT NULL DEFAULT 'pending';
