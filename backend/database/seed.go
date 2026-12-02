package database

import (
	"database/sql"
	"log"

	"golang.org/x/crypto/bcrypt"
)

func Seed(db *sql.DB) {
	accounts := []struct{ name, email, phone, pass, role string }{
		{"Admin", "admin@tracker.com", "01000000000", "Admin@123", "admin"},
		{"Courier One", "courier1@tracker.com", "01000000001", "Courier@123", "courier"},
		{"Courier Two", "courier2@tracker.com", "01000000002", "Courier@123", "courier"},
	}
	for _, a := range accounts {
		hash, err := bcrypt.GenerateFromPassword([]byte(a.pass), bcrypt.DefaultCost)
		if err != nil {
			log.Println("seed error:", err)
			continue
		}
		_, err = db.Exec(
			"INSERT IGNORE INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)",
			a.name, a.email, a.phone, string(hash), a.role)
		if err != nil {
			log.Println("seed error:", err)
		}
	}
}
