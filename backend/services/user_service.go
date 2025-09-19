package services

import (
    "errors"
    "strings"

    "github.com/google/uuid"
    "votesystem/backend/models"
    "votesystem/backend/repositories"
)

// UserService 用户业务逻辑（不依赖 proto，提供内部方法给 REST 层调用）
type UserService struct {
    repo *repositories.UserRepository
}

func NewUserService() *UserService {
    return &UserService{repo: repositories.NewUserRepository()}
}

func (s *UserService) CreateUser(nameInput string) (*models.User, error) {
    name := strings.TrimSpace(nameInput)
    if name == "" {
        return nil, errors.New("请输入有效的名字")
    }
    if len([]rune(name)) > 10 {
        return nil, errors.New("名字不能超过10个字符")
    }
    if s.repo.ExistsByName(name) {
        return nil, errors.New("用户名已存在")
    }
    user := &models.User{UserID: uuid.New().String(), UserName: name}
    if err := s.repo.CreateUser(user); err != nil {
        return nil, err
    }
    return user, nil
}

func (s *UserService) ListUsers() []*models.User {
    return s.repo.ListUsers()
}


