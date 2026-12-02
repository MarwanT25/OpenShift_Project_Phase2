package handlers

import (
	"database/sql"
	"net/http"
	"strconv"
	"strings"
	"time"

	"package-tracker/models"

	"github.com/gin-gonic/gin"
)

type OrderHandler struct {
	DB *sql.DB
}

type createOrderRequest struct {
	PickupLocation  string `json:"pickup_location"`
	DropoffLocation string `json:"dropoff_location"`
	PackageDetails  string `json:"package_details"`
	DeliveryTime    string `json:"delivery_time"`
}

// CreateOrder creates a new order for the logged-in customer.
func (h *OrderHandler) CreateOrder(c *gin.Context) {
	var req createOrderRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}

	req.PickupLocation = strings.TrimSpace(req.PickupLocation)
	req.DropoffLocation = strings.TrimSpace(req.DropoffLocation)
	req.PackageDetails = strings.TrimSpace(req.PackageDetails)

	if req.PickupLocation == "" || req.DropoffLocation == "" ||
		req.PackageDetails == "" || req.DeliveryTime == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "all fields are required"})
		return
	}

	if len(req.PickupLocation) > 255 || len(req.DropoffLocation) > 255 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "location must be at most 255 characters"})
		return
	}

	// Accept the datetime-local format sent by Angular.
	deliveryTime, err := time.ParseInLocation(
		"2006-01-02T15:04",
		req.DeliveryTime,
		time.Local,
	)

	if err != nil {
		// Also accept a full RFC3339 timestamp.
		deliveryTime, err = time.Parse(time.RFC3339, req.DeliveryTime)
	}

	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid delivery time"})
		return
	}

	if !deliveryTime.After(time.Now()) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "delivery time must be in the future"})
		return
	}

	userID := c.GetInt("user_id")

	tx, err := h.DB.Begin()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not create order"})
		return
	}
	defer tx.Rollback()

	result, err := tx.Exec(`
		INSERT INTO orders
		(user_id, pickup_location, dropoff_location, package_details, delivery_time, status)
		VALUES (?, ?, ?, ?, ?, 'pending')
	`,
		userID,
		req.PickupLocation,
		req.DropoffLocation,
		req.PackageDetails,
		deliveryTime,
	)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not save order"})
		return
	}

	orderID, err := result.LastInsertId()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not read order ID"})
		return
	}

	_, err = tx.Exec(`
		INSERT INTO order_status_history (order_id, status, changed_by)
		VALUES (?, 'pending', ?)
	`, orderID, userID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not save order history"})
		return
	}

	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not complete order creation"})
		return
	}

	var order models.Order
	err = h.DB.QueryRow(`
		SELECT id, user_id, courier_id, pickup_location, dropoff_location,
		       package_details, delivery_time, status, created_at, updated_at
		FROM orders
		WHERE id = ?
	`, orderID).Scan(
		&order.ID,
		&order.UserID,
		&order.CourierID,
		&order.PickupLocation,
		&order.DropoffLocation,
		&order.PackageDetails,
		&order.DeliveryTime,
		&order.Status,
		&order.CreatedAt,
		&order.UpdatedAt,
	)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "order created but could not be retrieved"})
		return
	}

	c.JSON(http.StatusCreated, order)
}

// GetMyOrders returns only orders belonging to the logged-in customer.
func (h *OrderHandler) GetMyOrders(c *gin.Context) {
	userID := c.GetInt("user_id")

	rows, err := h.DB.Query(`
		SELECT id, user_id, courier_id, pickup_location, dropoff_location,
		       package_details, delivery_time, status, created_at, updated_at
		FROM orders
		WHERE user_id = ?
		ORDER BY created_at DESC
	`, userID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not retrieve orders"})
		return
	}
	defer rows.Close()

	orders := []models.Order{}

	for rows.Next() {
		var order models.Order

		err := rows.Scan(
			&order.ID,
			&order.UserID,
			&order.CourierID,
			&order.PickupLocation,
			&order.DropoffLocation,
			&order.PackageDetails,
			&order.DeliveryTime,
			&order.Status,
			&order.CreatedAt,
			&order.UpdatedAt,
		)

		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "could not read orders"})
			return
		}

		orders = append(orders, order)
	}

	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not read orders"})
		return
	}

	c.JSON(http.StatusOK, orders)
}

// GetOrderDetails returns one order owned by the logged-in customer.
// GetOrderDetails returns one order owned by the logged-in customer,
// including the courier's name and phone when a courier is assigned.
func (h *OrderHandler) GetOrderDetails(c *gin.Context) {
	userID := c.GetInt("user_id")

	orderID, err := strconv.Atoi(c.Param("id"))
	if err != nil || orderID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order ID"})
		return
	}

	var order models.AdminOrder

	err = h.DB.QueryRow(`
		SELECT o.id, o.user_id, o.courier_id, o.pickup_location, o.dropoff_location,
		       o.package_details, o.delivery_time, o.status, o.created_at, o.updated_at,
		       u.name, u.phone, c.name, c.phone
		FROM orders o
		JOIN users u ON u.id = o.user_id
		LEFT JOIN users c ON c.id = o.courier_id
		WHERE o.id = ? AND o.user_id = ?
	`, orderID, userID).Scan(
		&order.ID,
		&order.UserID,
		&order.CourierID,
		&order.PickupLocation,
		&order.DropoffLocation,
		&order.PackageDetails,
		&order.DeliveryTime,
		&order.Status,
		&order.CreatedAt,
		&order.UpdatedAt,
		&order.CustomerName,
		&order.CustomerPhone,
		&order.CourierName,
		&order.CourierPhone,
	)

	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
		return
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not retrieve order"})
		return
	}

	c.JSON(http.StatusOK, order)
}

// CancelOrder cancels an order only while its status is pending.
func (h *OrderHandler) CancelOrder(c *gin.Context) {
	userID := c.GetInt("user_id")

	orderID, err := strconv.Atoi(c.Param("id"))
	if err != nil || orderID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order ID"})
		return
	}

	tx, err := h.DB.Begin()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not cancel order"})
		return
	}
	defer tx.Rollback()

	result, err := tx.Exec(`
		UPDATE orders
		SET status = 'cancelled'
		WHERE id = ? AND user_id = ? AND status = 'pending'
	`, orderID, userID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not cancel order"})
		return
	}

	affected, err := result.RowsAffected()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not verify cancellation"})
		return
	}

	if affected == 0 {
		var exists int
		err := tx.QueryRow(
			"SELECT COUNT(*) FROM orders WHERE id = ? AND user_id = ?",
			orderID,
			userID,
		).Scan(&exists)

		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "could not verify order"})
			return
		}

		if exists == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
			return
		}

		c.JSON(http.StatusConflict, gin.H{"error": "only pending orders can be cancelled"})
		return
	}

	_, err = tx.Exec(`
		INSERT INTO order_status_history (order_id, status, changed_by)
		VALUES (?, 'cancelled', ?)
	`, orderID, userID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not save cancellation history"})
		return
	}

	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not complete cancellation"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":  "order cancelled successfully",
		"order_id": orderID,
		"status":   "cancelled",
	})
}

// GetAssignedOrders returns orders assigned to the logged-in courier,
// including the customer's name and phone so the courier can contact them.
func (h *OrderHandler) GetAssignedOrders(c *gin.Context) {
	courierID := c.GetInt("user_id")

	rows, err := h.DB.Query(`
		SELECT o.id, o.user_id, o.courier_id, o.pickup_location, o.dropoff_location,
		       o.package_details, o.delivery_time, o.status, o.created_at, o.updated_at,
		       u.name, u.phone, cr.name, cr.phone
		FROM orders o
		JOIN users u ON u.id = o.user_id
		LEFT JOIN users cr ON cr.id = o.courier_id
		WHERE o.courier_id = ?
		ORDER BY o.created_at DESC
	`, courierID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "could not retrieve assigned orders",
		})
		return
	}
	defer rows.Close()

	orders := []models.AdminOrder{}

	for rows.Next() {
		var order models.AdminOrder

		err := rows.Scan(
			&order.ID,
			&order.UserID,
			&order.CourierID,
			&order.PickupLocation,
			&order.DropoffLocation,
			&order.PackageDetails,
			&order.DeliveryTime,
			&order.Status,
			&order.CreatedAt,
			&order.UpdatedAt,
			&order.CustomerName,
			&order.CustomerPhone,
			&order.CourierName,
			&order.CourierPhone,
		)

		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "could not read assigned orders",
			})
			return
		}

		orders = append(orders, order)
	}

	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "could not read assigned orders",
		})
		return
	}

	c.JSON(http.StatusOK, orders)
}

// accept order
func (h *OrderHandler) AcceptOrder(c *gin.Context) {
	courierID := c.GetInt("user_id")

	orderID, err := strconv.Atoi(c.Param("id"))
	if err != nil || orderID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order ID"})
		return
	}

	tx, err := h.DB.Begin()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not accept order"})
		return
	}
	defer tx.Rollback()

	result, err := tx.Exec(`
        UPDATE orders
        SET status = 'accepted'
        WHERE id = ?
          AND courier_id = ?
          AND status = 'assigned'
    `, orderID, courierID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not accept order"})
		return
	}

	affected, err := result.RowsAffected()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not verify acceptance"})
		return
	}

	if affected == 0 {
		c.JSON(http.StatusConflict, gin.H{
			"error": "order is not assigned to you or is not available for acceptance",
		})
		return
	}

	_, err = tx.Exec(`
        INSERT INTO order_status_history (order_id, status, changed_by)
        VALUES (?, 'accepted', ?)
    `, orderID, courierID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not save order history"})
		return
	}

	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not complete acceptance"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":  "order accepted successfully",
		"order_id": orderID,
		"status":   "accepted",
	})
}

// decline order
func (h *OrderHandler) DeclineOrder(c *gin.Context) {
	// Get the logged-in courier ID from the JWT
	courierID := c.GetInt("user_id")

	// Get the order ID from the URL
	orderID, err := strconv.Atoi(c.Param("id"))
	if err != nil || orderID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "invalid order ID",
		})
		return
	}

	// Start a database transaction
	tx, err := h.DB.Begin()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to start transaction",
		})
		return
	}
	defer tx.Rollback()

	// Decline only if this order is assigned to this courier
	// and its current status is 'assigned'
	result, err := tx.Exec(`
        UPDATE orders
        SET status = 'declined'
        WHERE id = ? AND courier_id = ? AND status = 'assigned'
    `, orderID, courierID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to decline order",
		})
		return
	}

	affected, err := result.RowsAffected()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to check updated order",
		})
		return
	}

	if affected == 0 {
		c.JSON(http.StatusConflict, gin.H{
			"error": "order is not assigned to you or is not available for decline",
		})
		return
	}

	// Record the status change in the history table
	_, err = tx.Exec(`
        INSERT INTO order_status_history (order_id, status, changed_by)
        VALUES (?, 'declined', ?)
    `, orderID, courierID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to record order status history",
		})
		return
	}

	// Save both database operations
	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to save transaction",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":  "order declined successfully",
		"order_id": orderID,
		"status":   "declined",
	})
}

// update order status
func (h *OrderHandler) UpdateOrderStatus(c *gin.Context) {
	courierID := c.GetInt("user_id")

	// Get order ID from URL
	orderID, err := strconv.Atoi(c.Param("id"))
	if err != nil || orderID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "invalid order ID",
		})
		return
	}

	// Read requested status from JSON body
	var request struct {
		Status string `json:"status" binding:"required"`
	}

	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "status is required",
		})
		return
	}

	// Start transaction
	tx, err := h.DB.Begin()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to start transaction",
		})
		return
	}
	defer tx.Rollback()

	// Check current order status and lock the row
	var currentStatus string

	err = tx.QueryRow(`
        SELECT status
        FROM orders
        WHERE id = ? AND courier_id = ?
        FOR UPDATE
    `, orderID, courierID).Scan(&currentStatus)

	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "order not found or not assigned to you",
		})
		return
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to retrieve order",
		})
		return
	}

	// Validate allowed status transitions
	allowedTransitions := map[string]string{
		"accepted":   "picked_up",
		"picked_up":  "in_transit",
		"in_transit": "delivered",
	}

	expectedNextStatus, exists := allowedTransitions[currentStatus]

	if !exists || request.Status != expectedNextStatus {
		c.JSON(http.StatusConflict, gin.H{
			"error":            "invalid status transition",
			"current_status":   currentStatus,
			"requested_status": request.Status,
		})
		return
	}

	// Update order status
	_, err = tx.Exec(`
        UPDATE orders
        SET status = ?
        WHERE id = ? AND courier_id = ?
    `, request.Status, orderID, courierID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to update order status",
		})
		return
	}

	// Record status change in history
	_, err = tx.Exec(`
        INSERT INTO order_status_history (order_id, status, changed_by)
        VALUES (?, ?, ?)
    `, orderID, request.Status, courierID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to record status history",
		})
		return
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to save transaction",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":  "order status updated successfully",
		"order_id": orderID,
		"status":   request.Status,
	})
}
