package api

import (
	"votesystem/backend/services"
    "net/http"
    "github.com/labstack/echo/v4"
)

// VoteServiceHandler Connect RPC处理器
type VoteServiceHandler struct {
	service *services.VoteService
}

// NewVoteServiceHandler 创建新的处理器
func NewVoteServiceHandler(service *services.VoteService) *VoteServiceHandler {
	return &VoteServiceHandler{
		service: service,
	}
}

// 这里需要实现Connect RPC的处理器方法
// 由于Connect RPC会自动生成处理器，我们只需要确保服务正确注册

// RegisterExtraVoteRoutes 注册额外的HTTP路由，补充用户投票状态查询（便于前端简化逻辑）
func RegisterExtraVoteRoutes(e *echo.Echo, svc *services.VoteService) {
    type userStatusReq struct {
        VoterId string `json:"voterId"`
    }
    type userStatusResp struct {
        Status map[string]string `json:"status"`
    }

    e.POST("/votesystem.v1.VoteService/GetUserVoteStatus", func(c echo.Context) error {
        var req userStatusReq
        if err := c.Bind(&req); err != nil || req.VoterId == "" {
            return c.JSON(http.StatusBadRequest, map[string]string{"message": "invalid request"})
        }
        status := svc.GetUserVoteStatus(c.Request().Context(), req.VoterId)
        return c.JSON(http.StatusOK, userStatusResp{Status: status})
    })
}
