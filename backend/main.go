package main

import (
    "log"
    "net/http"

    "github.com/labstack/echo/v4"
    "github.com/labstack/echo/v4/middleware"
    "votesystem/backend/api"
    "votesystem/backend/proto/votev1connect"
    "votesystem/backend/services"
)

func main() {
	// 初始化Echo实例
	e := echo.New()

	// 中间件配置
	e.Use(middleware.Logger())
	e.Use(middleware.Recover())
	e.Use(middleware.CORS())

	// 初始化服务
	voteService := services.NewVoteService()

    // 创建Connect处理器
    path, handler := votev1connect.NewVoteServiceHandler(voteService)
    // 用户服务（服务内存存储，通过 REST 暴露）
    userService := services.NewUserService()

    // 包一层日志，排查路径是否正确命中
    loggingHandler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        log.Printf("[CONNECT] %s %s", r.Method, r.URL.Path)
        handler.ServeHTTP(w, r)
    })

    // 注册路由
	e.GET("/", func(c echo.Context) error {
		return c.JSON(http.StatusOK, map[string]string{
			"message": "Vote System Backend API",
			"version": "1.0.0",
		})
	})

    // Connect RPC路由: 同时注册基路径与通配，以确保子路径匹配
    e.Any(path, echo.WrapHandler(loggingHandler))
    e.Any(path+"*", echo.WrapHandler(loggingHandler))
    // 显式注册常量路径，避免任何 path 拼接差异
    e.Any("/votesystem.v1.VoteService/*", echo.WrapHandler(loggingHandler))

    // 注册用户HTTP简易REST（方便前端直接 fetch）
    userHTTP := api.NewUserHTTPHandler(userService)
    userHTTP.RegisterRoutes(e)

    // 注册与 VoteService 相同风格的 RPC JSON 路由
    api.RegisterUserRPC(e, userService)

    // 注册补充的投票相关HTTP路由（用户投票状态查询）
    api.RegisterExtraVoteRoutes(e, voteService)

	// 启动服务器
	log.Println("Starting server on :8080")
	if err := e.Start(":8080"); err != nil {
		log.Fatal("Failed to start server:", err)
	}
}
