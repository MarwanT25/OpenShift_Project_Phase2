package handlers

import (
	"database/sql"
	"net/http"
	"strconv"
	"strings"

	"package-tracker/models"

	"github.com/gin-gonic/gin"
)

type AdminHandler struct {
	DB *sql.DB
}

var validOrderStatuses = map[string]bool{
	"pending":    true,
	"assigned":   true,
	"accepted":   true,
	"declined":   true,
	"picked_up":  true,
	"in_transit": true,
	"delivered":  true,
	"cancelled":  true,
}

var courierRequiredStatuses = map[string]bool{
	"assigned":   true,
	"accepted":   true,
	"declined":   true,
	"picked_up":  true,
	"in_transit": true,
	"delivered":  true,
}

// GetAllOrders returns all orders across the system along with customer and courier details.
// Supports optional ?courier_id=<id> query parameter to filter orders assigned to a specific courier.
func (h *AdminHandler) GetAllOrders(c *gin.Context) {
	baseQuery := `
		SELECT o.id, o.user_id, o.courier_id, o.pickup_location, o.dropoff_location,
		       o.package_details, o.delivery_time, o.status, o.created_at, o.updated_at,
		       u.name, u.phone, c.name, c.phone
		FROM orders o
		JOIN users u ON u.id = o.user_id
		LEFT JOIN users c ON c.id = o.courier_id
	`

	var (
		rows *sql.Rows
		err  error
	)

	if courierParam := strings.TrimSpace(c.Query("courier_id")); courierParam != "" {
		courierID, parseErr := strconv.Atoi(courierParam)
		if parseErr != nil || courierID <= 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid courier_id filter"})
			return
		}
		rows, err = h.DB.Query(baseQuery+" WHERE o.courier_id = ? ORDER BY o.created_at DESC", courierID)
	} else {
		rows, err = h.DB.Query(baseQuery + " ORDER BY o.created_at DESC")
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not retrieve orders"})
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

// GetCouriers returns all users with role 'courier' for the assignment dropdown.
func (h *AdminHandler) GetCouriers(c *gin.Context) {
	rows, err := h.DB.Query(`
		SELECT id, name, email, phone
		FROM users
		WHERE role = 'courier'
		ORDER BY id ASC
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not retrieve couriers"})
		return
	}
	defer rows.Close()

	couriers := []models.Courier{}

	for rows.Next() {
		var courier models.Courier
		if err := rows.Scan(&courier.ID, &courier.Name, &courier.Email, &courier.Phone); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "could not read couriers"})
			return
		}
		couriers = append(couriers, courier)
	}

	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not read couriers"})
		return
	}

	c.JSON(http.StatusOK, couriers)
}

// GetCourierOrders returns all orders assigned to a specific courier ID.
func (h *AdminHandler) GetCourierOrders(c *gin.Context) {
	courierID, err := strconv.Atoi(c.Param("id"))
	if err != nil || courierID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid courier ID"})
		return
	}

	var role string
	err = h.DB.QueryRow("SELECT role FROM users WHERE id = ?", courierID).Scan(&role)
	if err == sql.ErrNoRows || role != "courier" {
		c.JSON(http.StatusNotFound, gin.H{"error": "courier not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not verify courier"})
		return
	}

	rows, err := h.DB.Query(`
		SELECT o.id, o.user_id, o.courier_id, o.pickup_location, o.dropoff_location,
		       o.package_details, o.delivery_time, o.status, o.created_at, o.updated_at,
		       u.name, u.phone, c.name, c.phone
		FROM orders o
		JOIN users u ON u.id = o.user_id
		LEFT JOIN users c ON c.id = o.courier_id
		WHERE o.courier_id = ?
		ORDER BY o.created_at DESC
	`, courierID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not retrieve courier orders"})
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
			c.JSON(http.StatusInternalServerError, gin.H{"error": "could not read courier orders"})
			return
		}
		orders = append(orders, order)
	}

	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not read courier orders"})
		return
	}

	c.JSON(http.StatusOK, orders)
}

// AssignOrder assigns or reassigns a courier to an active order and sets its status to 'assigned'.
func (h *AdminHandler) AssignOrder(c *gin.Context) {
	adminID := c.GetInt("user_id")

	orderID, err := strconv.Atoi(c.Param("id"))
	if err != nil || orderID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order ID"})
		return
	}

	var req struct {
		CourierID int `json:"courier_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.CourierID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "valid courier_id is required"})
		return
	}

	tx, err := h.DB.Begin()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not start transaction"})
		return
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow("SELECT role FROM users WHERE id = ?", req.CourierID).Scan(&role)
	if err == sql.ErrNoRows || role != "courier" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "selected user is not a valid courier"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not verify courier"})
		return
	}

	var currentStatus string
	var existingCourierID sql.NullInt64
	err = tx.QueryRow("SELECT status, courier_id FROM orders WHERE id = ? FOR UPDATE", orderID).
		Scan(&currentStatus, &existingCourierID)
	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not retrieve order"})
		return
	}

	if currentStatus == "delivered" || currentStatus == "cancelled" {
		c.JSON(http.StatusConflict, gin.H{"error": "cannot assign courier to a delivered or cancelled order"})
		return
	}

	if existingCourierID.Valid && int(existingCourierID.Int64) == req.CourierID && currentStatus != "declined" {
		c.JSON(http.StatusConflict, gin.H{"error": "order is already assigned to this courier"})
		return
	}

	_, err = tx.Exec(`
		UPDATE orders
		SET courier_id = ?, status = 'assigned'
		WHERE id = ?
	`, req.CourierID, orderID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not assign courier"})
		return
	}

	_, err = tx.Exec(`
		INSERT INTO order_status_history (order_id, status, changed_by)
		VALUES (?, 'assigned', ?)
	`, orderID, adminID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not save order history"})
		return
	}

	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not complete assignment"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":    "courier assigned successfully",
		"order_id":   orderID,
		"courier_id": req.CourierID,
		"status":     "assigned",
	})
}

// UpdateOrderStatus allows an admin to override an order's status.
func (h *AdminHandler) UpdateOrderStatus(c *gin.Context) {
	adminID := c.GetInt("user_id")

	orderID, err := strconv.Atoi(c.Param("id"))
	if err != nil || orderID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order ID"})
		return
	}

	var req struct {
		Status string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}

	req.Status = strings.TrimSpace(req.Status)
	if !validOrderStatuses[req.Status] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order status"})
		return
	}

	tx, err := h.DB.Begin()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not start transaction"})
		return
	}
	defer tx.Rollback()

	var currentStatus string
	var courierID sql.NullInt64
	err = tx.QueryRow("SELECT status, courier_id FROM orders WHERE id = ? FOR UPDATE", orderID).
		Scan(&currentStatus, &courierID)
	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not retrieve order"})
		return
	}

	if courierRequiredStatuses[req.Status] && !courierID.Valid {
		c.JSON(http.StatusConflict, gin.H{
			"error": "assign a courier before setting status to " + req.Status,
		})
		return
	}

	if req.Status == "pending" {
		_, err = tx.Exec("UPDATE orders SET status = 'pending', courier_id = NULL WHERE id = ?", orderID)
	} else {
		_, err = tx.Exec("UPDATE orders SET status = ? WHERE id = ?", req.Status, orderID)
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not update order status"})
		return
	}

	if currentStatus != req.Status {
		_, err = tx.Exec(`
			INSERT INTO order_status_history (order_id, status, changed_by)
			VALUES (?, ?, ?)
		`, orderID, req.Status, adminID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "could not save order history"})
			return
		}
	}

	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not complete status update"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":  "order status updated successfully",
		"order_id": orderID,
		"status":   req.Status,
	})
}

// DeleteOrder deletes an order by ID (cascading to order_status_history).
func (h *AdminHandler) DeleteOrder(c *gin.Context) {
	orderID, err := strconv.Atoi(c.Param("id"))
	if err != nil || orderID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order ID"})
		return
	}

	result, err := h.DB.Exec("DELETE FROM orders WHERE id = ?", orderID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not delete order"})
		return
	}

	affected, err := result.RowsAffected()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not verify deletion"})
		return
	}

	if affected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":  "order deleted successfully",
		"order_id": orderID,
	})
}
