package config

import (
	"os"
	"strings"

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
		DBUser:    secret("db_user", "DB_USER", "tracker"),
		DBPass:    secret("db_password", "DB_PASS", ""),
		DBName:    get("DB_NAME", "package_tracker"),
		JWTSecret: secret("jwt_secret", "JWT_SECRET", "dev-secret"),
	}
}

// secret reads /run/secrets/<name> (Podman secret) and trims the trailing
// newline. If the file does not exist it falls back to the env var (local dev only).
func secret(name, envKey, def string) string {
	if b, err := os.ReadFile("/run/secrets/" + name); err == nil {
		if v := strings.TrimRight(string(b), "\r\n"); v != "" {
			return v
		}
	}
	return get(envKey, def)
}

func get(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
