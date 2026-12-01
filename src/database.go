package api

import (
	"fmt"
	"os"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func OpenDB() (*gorm.DB, error) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "host=localhost user=gorm password=gorm dbname=gorm port=5432 sslmode=disable TimeZone=Europe/Paris"
	}
	return gorm.Open(postgres.Open(dsn), &gorm.Config{TranslateError: true})
}

func InitializeDatabase(db *gorm.DB) error {
	if err := db.AutoMigrate(&Artist{}, &Concert{}, &Venue{}); err != nil {
		return fmt.Errorf("migration impossible : %w", err)
	}
	if err := seed(db); err != nil {
		return fmt.Errorf("insertion des données impossible : %w", err)
	}
	return nil
}

func seed(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var count int64
		if err := tx.Model(&Artist{}).Count(&count).Error; err != nil || count > 0 {
			return err
		}
		artists := []Artist{
			{Name: "la Rvclette", Genre: "rap"},
			{Name: "SCHess", Genre: "pop"},
		}
		if err := tx.Create(&artists).Error; err != nil {
			return err
		}
		concerts := []Concert{
			{Date: "2027-02-15", ArtistID: artists[0].ID},
			{Date: "2027-05-13", ArtistID: artists[1].ID},
			{Date: "2027-04-01", ArtistID: artists[0].ID},
		}
		if err := tx.Create(&concerts).Error; err != nil {
			return err
		}
		venues := []Venue{
			{City: "Paris", Country: "France"},
			{City: "London", Country: "UK"},
			{City: "Nantes", Country: "France"},
		}
		return tx.Create(&venues).Error
	})
}
