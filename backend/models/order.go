package models

import "time"

type Order struct {
	ID              int       `json:"id"`
	UserID          int       `json:"user_id"`
	CourierID       *int      `json:"courier_id"`
	PickupLocation  string    `json:"pickup_location"`
	DropoffLocation string    `json:"dropoff_location"`
	PackageDetails  string    `json:"package_details"`
	DeliveryTime    time.Time `json:"delivery_time"`
	Status          string    `json:"status"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

type AdminOrder struct {
	Order
	CustomerName  string  `json:"customer_name"`
	CustomerPhone string  `json:"customer_phone"`
	CourierName   *string `json:"courier_name"`
	CourierPhone  *string `json:"courier_phone"`
}
