package config

import (
	"os"

	"github.com/joho/godotenv"
)

type Config struct {
	Port, DBHost, DBPort, DBUser, DBPass, DBName, JWTSecret string
}

func Load() Config {
	_ = godotenv.Load()
	return Config{
		Port:      get("PORT", "8080"),
		DBHost:    get("DB_HOST", "localhost"),
		DBPort:    get("DB_PORT", "3306"),
		DBUser:    get("DB_USER", "tracker"),
		DBPass:    get("DB_PASS", ""),
		DBName:    get("DB_NAME", "package_tracker"),
		JWTSecret: get("JWT_SECRET", "dev-secret"),
	}
}

func get(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}