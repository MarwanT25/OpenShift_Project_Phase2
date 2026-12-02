
ALTER TABLE orders
MODIFY COLUMN status ENUM(
    'pending',
    'assigned',
    'accepted',
    'declined',
    'picked_up',
    'in_transit',
    'delivered',
    'cancelled'
) NOT NULL DEFAULT 'pending';
