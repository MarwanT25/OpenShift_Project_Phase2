package routes

import (
	"database/sql"
	"net/http"

	"package-tracker/config"
	"package-tracker/handlers"
	"package-tracker/middleware"

	"github.com/gin-gonic/gin"
)

func Setup(r *gin.Engine, db *sql.DB, cfg config.Config) {
	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	auth := &handlers.AuthHandler{DB: db, Secret: cfg.JWTSecret}
	orderHandler := &handlers.OrderHandler{DB: db}
	adminHandler := &handlers.AdminHandler{DB: db}

	api := r.Group("/api")

	api.POST("/auth/register", auth.Register)
	api.POST("/auth/login", auth.Login)

	protected := api.Group("")
	protected.Use(middleware.AuthRequired(cfg.JWTSecret))

	protected.GET("/me", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"user_id": c.GetInt("user_id"),
			"role":    c.GetString("role"),
		})
	})

	protected.GET("/admin/ping", middleware.RoleRequired("admin"), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "admin access ok"})
	})

	// Customer order routes
	customerOrders := protected.Group("/orders")
	customerOrders.Use(middleware.RoleRequired("user"))

	customerOrders.POST("", orderHandler.CreateOrder)
	customerOrders.GET("/my-orders", orderHandler.GetMyOrders)
	customerOrders.GET("/:id", orderHandler.GetOrderDetails)
	customerOrders.PATCH("/:id/cancel", orderHandler.CancelOrder)

	// Courier order routes
	courierOrders := protected.Group("/courier/orders")
	courierOrders.Use(middleware.RoleRequired("courier"))

	courierOrders.GET("", orderHandler.GetAssignedOrders)
	courierOrders.PATCH("/:id/accept", orderHandler.AcceptOrder)
	courierOrders.PATCH("/:id/decline", orderHandler.DeclineOrder)
	courierOrders.PATCH("/:id/status", orderHandler.UpdateOrderStatus)

	// Admin order and courier assignment routes
	admin := protected.Group("/admin")
	admin.Use(middleware.RoleRequired("admin"))

	admin.GET("/orders", adminHandler.GetAllOrders)
	admin.GET("/couriers", adminHandler.GetCouriers)
	admin.GET("/couriers/:id/orders", adminHandler.GetCourierOrders)
	admin.PATCH("/orders/:id/assign", adminHandler.AssignOrder)
	admin.PATCH("/orders/:id/status", adminHandler.UpdateOrderStatus)
	admin.DELETE("/orders/:id", adminHandler.DeleteOrder)
}
