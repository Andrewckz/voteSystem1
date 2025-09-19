package repositories

import (
    "errors"
    "sync"
    "votesystem/backend/models"
)

// UserRepository 用户数据访问层（内存）
type UserRepository struct {
    mu    sync.RWMutex
    users map[string]*models.User
}

func NewUserRepository() *UserRepository {
    return &UserRepository{users: make(map[string]*models.User)}
}

func (r *UserRepository) CreateUser(user *models.User) error {
    r.mu.Lock()
    defer r.mu.Unlock()
    if _, ok := r.users[user.UserID]; ok {
        return errors.New("user id already exists")
    }
    r.users[user.UserID] = user
    return nil
}

func (r *UserRepository) ListUsers() []*models.User {
    r.mu.RLock()
    defer r.mu.RUnlock()
    result := make([]*models.User, 0, len(r.users))
    for _, u := range r.users {
        result = append(result, u)
    }
    return result
}

func (r *UserRepository) ExistsByName(name string) bool {
    r.mu.RLock()
    defer r.mu.RUnlock()
    for _, u := range r.users {
        if u.UserName == name {
            return true
        }
    }
    return false
}


