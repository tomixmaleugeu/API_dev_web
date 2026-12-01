package main

import (
	"log"

	"conso/internal/api"
)

func main() {
	db, err := api.OpenDB()
	if err != nil {
		log.Fatal("connexion impossible : ", err)
	}
	if err := api.InitializeDatabase(db); err != nil {
		log.Fatal(err)
	}
	app, err := api.NewApp(db)
	if err != nil {
		log.Fatal(err)
	}
	log.Fatal(app.Listen(":3000"))
}
