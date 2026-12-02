package main

import (
	"log"

	"package-tracker/config"
	"package-tracker/database"
	"package-tracker/routes"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	cfg := config.Load()

	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatal("DB connection failed: ", err)
	}
	defer db.Close()
	log.Println("Connected to MySQL")

	database.Seed(db)

	r := gin.Default()
	r.Use(cors.New(cors.Config{
		AllowOrigins: []string{"http://localhost:4200"},
		AllowMethods: []string{"GET", "POST", "PUT", "PATCH", "DELETE"},
		AllowHeaders: []string{"Authorization", "Content-Type"},
	}))

	routes.Setup(r, db, cfg)
	r.Run(":" + cfg.Port)
}
