package api

import (
    "net/http"

    "github.com/labstack/echo/v4"
    "votesystem/backend/services"
)

// RPC JSON shapes aligned with proto json mapping
type createUserRPCRequest struct {
    UserName string `json:"userName"`
}

type userRPC struct {
    UserId   string `json:"userId"`
    UserName string `json:"userName"`
}

type createUserRPCResponse struct {
    User userRPC `json:"user"`
}

type listUsersRPCResponse struct {
    Users []userRPC `json:"users"`
}

// RegisterUserRPC mounts RPC-style endpoints compatible with proto HTTP JSON
func RegisterUserRPC(e *echo.Echo, svc *services.UserService) {
    e.POST("/votesystem.v1.UserService/CreateUser", func(c echo.Context) error {
        var req createUserRPCRequest
        if err := c.Bind(&req); err != nil {
            return c.JSON(http.StatusBadRequest, map[string]string{"message": "请求格式错误"})
        }
        user, err := svc.CreateUser(req.UserName)
        if err != nil {
            code := http.StatusBadRequest
            if err.Error() == "用户名已存在" { code = http.StatusConflict }
            return c.JSON(code, map[string]string{"message": err.Error()})
        }
        return c.JSON(http.StatusOK, createUserRPCResponse{User: userRPC{UserId: user.UserID, UserName: user.UserName}})
    })

    e.POST("/votesystem.v1.UserService/ListUsers", func(c echo.Context) error {
        // align with RPC style using POST even without body
        users := svc.ListUsers()
        out := make([]userRPC, 0, len(users))
        for _, u := range users {
            out = append(out, userRPC{UserId: u.UserID, UserName: u.UserName})
        }
        return c.JSON(http.StatusOK, listUsersRPCResponse{Users: out})
    })
}


