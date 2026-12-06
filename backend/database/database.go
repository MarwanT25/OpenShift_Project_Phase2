package database

import (
	"database/sql"
	"fmt"
	"log"
	"time"

	_ "github.com/go-sql-driver/mysql"
	"package-tracker/config"
)

func Connect(c config.Config) (*sql.DB, error) {
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?parseTime=true",
		c.DBUser, c.DBPass, c.DBHost, c.DBPort, c.DBName)
	db, err := sql.Open("mysql", dsn)
	if err != nil {
		return nil, err
	}
	// Retry so the backend survives starting before MySQL is ready.
	const attempts = 60
	for i := 1; i <= attempts; i++ {
		if err = db.Ping(); err == nil {
			return db, nil
		}
		log.Printf("DB not ready (attempt %d/%d): %v", i, attempts, err)
		time.Sleep(2 * time.Second)
	}
	return nil, err
}
