package api

import (
	"context"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/healthcheck"
	"gorm.io/gorm"
)

func NewApp(db *gorm.DB) (*fiber.App, error) {
	sqlDB, err := db.DB()
	if err != nil {
		return nil, err
	}

	app := fiber.New()
	artists := newStore(db, func(artist *Artist, id int) { artist.ID = id })
	concerts := newStore(db, func(concert *Concert, id int) { concert.ID = id })
	venues := newStore(db, func(venue *Venue, id int) { venue.ID = id })

	readiness := healthcheck.Config{Probe: func(fiber.Ctx) bool {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		return sqlDB.PingContext(ctx) == nil
	}}

	app.Get(healthcheck.LivenessEndpoint, healthcheck.New())
	app.Get(healthcheck.ReadinessEndpoint, healthcheck.New(readiness))
	app.Get(healthcheck.StartupEndpoint, healthcheck.New())
	app.Get("/", func(c fiber.Ctx) error {
		return c.SendString("Hello, World!")
	})

	registerRoutes(app, "/artists", artists)
	registerRoutes(app, "/concerts", concerts)
	registerRoutes(app, "/venues", venues)

	app.Use(func(c fiber.Ctx) error {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"erreur":  "Route introuvable",
			"message": "L'API demandée n'existe pas.",
			"chemin":  c.OriginalURL(),
		})
	})

	return app, nil
}
