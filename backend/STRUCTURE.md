## Backend 结构与职责说明（Go + ConnectRPC + Echo）

本后端采用分层架构：API 路由层 -> 服务层（业务逻辑） -> 仓储层（数据访问，内存） -> 模型层（领域模型）。RPC 接口基于 ConnectRPC 与 Protobuf 定义；同时提供少量 REST/JSON 辅助接口，便于前端直接使用。

### 目录总览

- `main.go`: 应用入口。初始化 Echo、安装中间件、构建服务实例、注册 ConnectRPC 与 REST 路由并启动服务。
- `api/`: 路由层与适配。包含用户 REST 接口与用户 RPC 风格 JSON 接口、补充的投票状态查询 HTTP 路由。
- `services/`: 业务服务层。`VoteService` 实现 Connect 的服务接口；`UserService` 提供用户创建与查询逻辑；包含并发与一致性相关的单元测试。
- `repositories/`: 仓储层，负责内存数据的并发安全读写（使用 `sync.RWMutex`）。
- `models/`: 领域模型（投票、选项、提交记录、用户）。
- `proto/`: Protobuf 定义与由 `protoc` 生成的 Go 代码、Connect 适配代码。
- `generate_proto.bat` / `Makefile`: 生成与构建脚本。

---

### 应用入口

- `main.go`
  - 初始化 Echo 与中间件：`Logger`、`Recover`、`CORS`。
  - 实例化服务：`VoteService`、`UserService`。
  - 通过 `votev1connect.NewVoteServiceHandler(voteService)` 获取 ConnectRPC 处理器，并在 Echo 中注册：
    - 基路径 `path` 与 `path+"*"`，以及显式常量路径 `"/votesystem.v1.VoteService/*"`，确保路由精准命中。
  - 注册用户模块的 REST 路由与 RPC 风格 JSON 路由：
    - `api.NewUserHTTPHandler(userService).RegisterRoutes(e)`
    - `api.RegisterUserRPC(e, userService)`
  - 注册投票附加 HTTP 路由（用户投票状态查询）：`api.RegisterExtraVoteRoutes(e, voteService)`
  - 启动端口：`:8080`

---

### 路由层（api/）

- `api/user_handler.go`（用户 REST）

  - 路由：
    - `POST /users` 创建用户（请求体：`{ userName }`）。
    - `GET /users` 列出用户。
  - 处理流程：绑定/校验请求 -> 调用 `UserService` -> 映射 HTTP 状态码与 JSON 响应。

- `api/user_rpc_handler.go`（用户 RPC 风格 JSON）

  - 路由（对齐 proto 的 HTTP JSON 形态，便于前端统一调用风格）：
    - `POST /votesystem.v1.UserService/CreateUser`
    - `POST /votesystem.v1.UserService/ListUsers`
  - 入参/出参结构与字段命名遵循 proto 的 JSON 映射。

- `api/vote_handler.go`（投票附加 HTTP）
  - 路由：
    - `POST /votesystem.v1.VoteService/GetUserVoteStatus` → 入参 `{ voterId }`，返回指定用户的 `voteId -> optionId` 映射。
  - 说明：核心投票接口由 ConnectRPC 自动生成并通过 `main.go` 注册；此处仅提供额外的便捷查询。

---

### 服务层（services/）

- `services/vote_service.go`（实现 Connect RPC 接口）

  - 构造：`NewVoteService()` 内部持有 `VoteRepository`。
  - 核心方法（签名遵循 Connect：`context + *connect.Request[T] -> *connect.Response[U]`）：
    - `CreateVote`：校验标题、最少两选项；创建 `Vote` 与 `VoteOption`；持久化到仓储。
    - `GetVotes`：从仓储读取全部投票，提供简单分页（默认 `page=1, pageSize=10`）。
    - `GetVote`：根据 `vote_id` 读取；未命中返回 `NotFound`。
    - `SubmitVote`：调用仓储层 `AtomicSubmitVote` 实现原子校验与更新（未找到/已过期/重复投/非法选项等），并以业务语义返回。
    - `GetVoteResults`：返回投票与总票数。
    - `GetUserVoteStatus`：便捷查询某用户已投映射（供 HTTP 附加路由使用）。
  - 工具方法：`convertVoteToProto` 将领域模型转换为 proto 消息。

- `services/user_service.go`

  - 负责用户创建与列表：
    - `CreateUser(name)`：去空白、长度校验、重名校验，生成 UUID 后写入仓储。
    - `ListUsers()`：读取全部用户。

- `services/vote_service_test.go`
  - 并发与一致性测试：
    - 同用户高并发对同一投票仅计一次。
    - 多用户并发对同一选项计数等于用户数。
    - 并发读取用户投票状态一致性。

---

### 仓储层（repositories/）

- `repositories/vote_repository.go`

  - 内存结构：`votes`（voteId→Vote）、`submissions`（voteId:voterId→VoteSubmission）。
  - 并发控制：`sync.RWMutex`。
  - 读写方法：`CreateVote`、`GetVote`、`GetAllVotes`、`UpdateVote`、`RecordVoteSubmission`、`HasVoted`、`GetVoteSubmissions`、`GetSubmission`、`ListSubmissionsByVoter`。
  - 关键原子方法：`AtomicSubmitVote(voteID, optionID, voterID)` 在单锁下完成：存在/过期校验 → 重复投校验 → 递增选项计数 → 写提交记录；返回 `(success, message, error)`。

- `repositories/user_repository.go`
  - 内存结构：`users`（userId→User）。
  - 方法：`CreateUser`、`ListUsers`、`ExistsByName`（重名校验）。

---

### 模型层（models/）

- `models/vote.go`

  - `Vote`：`id/title/description/options/created_at/expires_at/is_active`。
  - `VoteOption`：`id/text/count`。
  - `VoteSubmission`：`vote_id/option_id/voter_id/voted_at`。
  - 行为：`IsExpired()`、`GetTotalVotes()`。

- `models/user.go`
  - `User`：`user_id/user_name`。

---

### Protobuf 与 Connect（proto/）

- 定义文件：`proto/vote.proto`

  - 服务：`VoteService`（CreateVote/GetVotes/GetVote/SubmitVote/GetVoteResults）、`UserService`（CreateUser/ListUsers）。
  - 消息：`Vote`、`VoteOption`、`CreateVoteRequest/Response`、`GetVotesRequest/Response`、`GetVoteRequest/Response`、`SubmitVoteRequest/Response`、`GetVoteResultsRequest/Response`、`User` 及用户相关请求响应。
  - `option go_package = "votesystem/backend/proto/votev1"`。

- 生成产物：

  - `proto/votev1/`：由 `protoc-gen-go` 生成的消息与服务元信息。
  - `proto/votev1connect/`：由 `protoc-gen-connect-go` 生成的 HTTP 处理器与客户端（`NewVoteServiceHandler`、`NewVoteServiceClient`）。

- 生成脚本：
  - `generate_proto.bat`（Windows）：安装生成器并生成至对应包（messages→`votev1`，connect stubs→`votev1connect`）。
  - `Makefile`：包含 `proto`（示例，grpc 生成行对当前项目可忽略）、`run/build/test/dev` 等常用命令。

---

### 运行与测试

- 运行：

  - PowerShell: `go run main.go`
  - 或 `make run`

- 单元测试：
  - `go test ./...` 或 `make test`

---

### 典型调用路径

- ConnectRPC：前端/客户端 → `votev1connect` 路由 → `services.VoteService`（业务） → `repositories.VoteRepository`（并发安全内存存储） → `models`。
- 用户 REST：前端 → `api.UserHTTPHandler` → `services.UserService` → `repositories.UserRepository` → `models`。

---

### 扩展指引

1. 新增接口（以投票为例）：

   - 在 `proto/vote.proto` 增加 RPC 与消息 → 运行 `generate_proto.bat` → 在 `services/VoteService` 实现新方法 → `main.go` 已通过 `NewVoteServiceHandler` 自动挂载。

2. 新增 REST 辅助路由：

   - 在 `api/` 新建 handler，注入相应 service，`RegisterRoutes` 中挂载到 Echo。

3. 数据持久化替换：

   - 在 `repositories/` 新建实现（例如使用数据库），保留相同接口并在 `services` 中替换注入，确保业务层无感知。

4. 并发与一致性：
   - 参考 `vote_service_test.go` 的并发用例与仓储层 `AtomicSubmitVote` 的原子逻辑，保持单写锁覆盖检查与写入的事务性。
