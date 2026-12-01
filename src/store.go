package api

import (
	"errors"
	"log"
	"strconv"

	"github.com/gofiber/fiber/v3"
	"gorm.io/gorm"
)

type store[T any] struct {
	db    *gorm.DB
	setID func(*T, int)
}

func newStore[T any](db *gorm.DB, setID func(*T, int)) *store[T] {
	return &store[T]{db: db, setID: setID}
}

func (s *store[T]) list() ([]T, error) {
	out := []T{}
	err := s.db.Order("id").Find(&out).Error
	return out, err
}

func (s *store[T]) create(it T) (T, error) {
	s.setID(&it, 0)
	err := s.db.Create(&it).Error
	return it, err
}

func (s *store[T]) get(id int) (T, error) {
	var it T
	err := s.db.First(&it, id).Error
	return it, err
}

func (s *store[T]) update(id int, it T) (T, error) {
	s.setID(&it, id)
	res := s.db.Model(new(T)).Where("id = ?", id).Select("*").Omit("id").Updates(&it)
	if res.Error == nil && res.RowsAffected == 0 {
		return it, gorm.ErrRecordNotFound
	}
	return it, res.Error
}

func (s *store[T]) delete(id int) error {
	res := s.db.Delete(new(T), id)
	if res.Error == nil && res.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return res.Error
}

func dbError(err error) error {
	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		return fiber.NewError(fiber.StatusNotFound, "not found")
	case errors.Is(err, gorm.ErrForeignKeyViolated):
		return fiber.NewError(fiber.StatusConflict, "foreign key violation")
	case errors.Is(err, gorm.ErrDuplicatedKey):
		return fiber.NewError(fiber.StatusConflict, "duplicated key")
	default:
		log.Println("erreur base de données :", err)
		return fiber.NewError(fiber.StatusInternalServerError, "database error")
	}
}

func registerRoutes[T any](app *fiber.App, path string, s *store[T]) {
	app.Get(path, func(c fiber.Ctx) error {
		items, err := s.list()
		if err != nil {
			return dbError(err)
		}
		return c.JSON(items)
	})

	app.Post(path, func(c fiber.Ctx) error {
		var body T
		if err := c.Bind().Body(&body); err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "invalid body")
		}
		it, err := s.create(body)
		if err != nil {
			return dbError(err)
		}
		return c.Status(fiber.StatusCreated).JSON(it)
	})

	app.Get(path+"/:id", func(c fiber.Ctx) error {
		id, err := strconv.Atoi(c.Params("id"))
		if err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "invalid id")
		}
		it, err := s.get(id)
		if err != nil {
			return dbError(err)
		}
		return c.JSON(it)
	})

	app.Put(path+"/:id", func(c fiber.Ctx) error {
		id, err := strconv.Atoi(c.Params("id"))
		if err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "invalid id")
		}
		var body T
		if err := c.Bind().Body(&body); err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "invalid body")
		}
		it, err := s.update(id, body)
		if err != nil {
			return dbError(err)
		}
		return c.JSON(it)
	})

	app.Patch(path+"/:id", func(c fiber.Ctx) error {
		id, err := strconv.Atoi(c.Params("id"))
		if err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "invalid id")
		}
		it, err := s.get(id)
		if err != nil {
			return dbError(err)
		}
		if err := c.Bind().Body(&it); err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "invalid body")
		}
		it, err = s.update(id, it)
		if err != nil {
			return dbError(err)
		}
		return c.JSON(it)
	})

	app.Delete(path+"/:id", func(c fiber.Ctx) error {
		id, err := strconv.Atoi(c.Params("id"))
		if err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "invalid id")
		}
		if err := s.delete(id); err != nil {
			return dbError(err)
		}
		return c.SendStatus(fiber.StatusNoContent)
	})
}
