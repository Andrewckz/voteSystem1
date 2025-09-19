package api

import (
    "net/http"
    "log"

    "github.com/labstack/echo/v4"
    "votesystem/backend/services"
)

// UserHTTPHandler 提供基于 Echo 的简单 JSON 接口，服务端内存持久
type UserHTTPHandler struct {
    svc *services.UserService
}

func NewUserHTTPHandler(svc *services.UserService) *UserHTTPHandler {
    return &UserHTTPHandler{svc: svc}
}

type createUserDTO struct {
    UserName string `json:"userName"`
}

type userResp struct {
    UserId   string `json:"userId"`
    UserName string `json:"userName"`
}

func (h *UserHTTPHandler) RegisterRoutes(e *echo.Echo) {
    e.POST("/users", h.createUser)
    e.GET("/users", h.listUsers)
}

func (h *UserHTTPHandler) createUser(c echo.Context) error {
    var dto createUserDTO
    if err := c.Bind(&dto); err != nil {
        log.Printf("[USER][CREATE] bind error: %v", err)
        return c.JSON(http.StatusBadRequest, map[string]string{"message": "请求格式错误"})
    }
    log.Printf("[USER][CREATE] payload userName=%q", dto.UserName)
    user, err := h.svc.CreateUser(dto.UserName)
    if err != nil {
        // 简单映射错误
        code := http.StatusBadRequest
        if err.Error() == "用户名已存在" { code = http.StatusConflict }
        log.Printf("[USER][CREATE] failed: %v", err)
        return c.JSON(code, map[string]string{"message": err.Error()})
    }
    log.Printf("[USER][CREATE] success: id=%s name=%q", user.UserID, user.UserName)
    return c.JSON(http.StatusOK, userResp{UserId: user.UserID, UserName: user.UserName})
}

func (h *UserHTTPHandler) listUsers(c echo.Context) error {
    users := h.svc.ListUsers()
    out := make([]userResp, 0, len(users))
    for _, u := range users {
        out = append(out, userResp{UserId: u.UserID, UserName: u.UserName})
    }
    log.Printf("[USER][LIST] count=%d", len(out))
    return c.JSON(http.StatusOK, out)
}


