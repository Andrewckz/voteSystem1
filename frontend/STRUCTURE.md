## Frontend 结构与职责说明（Next.js 14 + TypeScript + Tailwind + Zustand）

本前端采用 Next.js App Router（`src/app`），以 Zustand 管理状态，Tailwind 负责样式。通过 REST/JSON 与后端交互，默认后端地址来自 `BACKEND_URL` 环境变量。

### 目录总览

- `package.json`: 脚本与依赖。脚本：`dev/build/start/lint`。
- `next.config.js`: 注入运行时环境变量 `BACKEND_URL`（默认 `http://localhost:8080`）。
- `tailwind.config.js` / `postcss.config.js`: Tailwind 配置与扫描路径、主题色扩展。
- `tsconfig.json`: 严格模式、路径别名 `@/*` 指向 `src/*`。
- `src/app/`: App Router 目录（全局样式、根布局、首页）。
- `src/components/`: UI 组件（表单、列表、卡片、统计弹窗）。
- `src/stores/`: Zustand 状态（投票、用户）。
- `src/types/`: 类型与声明（此处仅 `css.d.ts`）。

---

### 应用入口与页面（src/app/）

- `globals.css`

  - Tailwind 指令与简单主题变量，影响全局样式。

- `layout.tsx`

  - 根布局组件，设置全局字体（`Inter`）与 `<html>/<body>` 包裹，导入 `globals.css`。
  - 导出 `metadata`（标题/描述）。

- `page.tsx`（客户端组件）
  - 页面状态：创建投票弹窗、删除模式、多选勾选、统计弹窗、用户创建/管理弹窗等。
  - 从 `useVoteStore` 读取：`votes/fetchVotes/deleteVotes/loading/fetchUserVoteStatus`。
  - 从 `useUserStore` 读取：`users/currentUser/addUser/switchUser/fetchUsers`。
  - 首次加载拉取投票与用户；切换当前用户后拉取该用户的投票状态映射（`voteId -> optionId`）。
  - 组织页面：操作区（创建/删除/统计/用户管理）+ 列表 `VoteList` + 各类弹窗。

---

### UI 组件（src/components/）

- `CreateVoteForm.tsx`

  - 受控表单：标题、描述、动态选项（至少 2 个）、过期时间。
  - 校验：标题非空、有效选项数 ≥ 2；若未选择当前用户，提示先选择用户。
  - 调用 `useVoteStore.createVote`，传入 `voterId`（来自当前用户）。

- `VoteList.tsx`

  - 接收 `votes`，按网格渲染多个 `VoteCard`；支持删除模式下的勾选回调。

- `VoteCard.tsx`

  - 展示单个投票：标题、描述、创建/过期时间、选项列表、进度条与总票数。
  - 根据 `userStatus` 判定是否已投与所选选项，若已投/已过期禁用交互。
  - 点击提交时调用 `useVoteStore.submitVote`，失败文案包含“已投”时，弹出已投提示并同步用户状态。

- `StatsModal.tsx`
  - 统计弹窗：按投票构建饼图（CSS conic-gradient），显示各选项占比与合计票数。

---

### 状态管理（src/stores/）

- `voteStore.ts`

  - 类型：`Vote/VoteOption`；UI 统一使用毫秒时间戳。
  - 状态：`votes/loading/error`、`userStatus`（当前用户的 `voteId -> optionId` 映射）、`statusForUserId`（标识映射属于哪个用户）。
  - API 调用（均使用 `process.env.BACKEND_URL`，默认 `http://localhost:8080`）：
    - `fetchVotes()` → POST `/votesystem.v1.VoteService/GetVotes`，将后端秒级时间转换为毫秒写入 UI。
    - `createVote(data)` → POST `/votesystem.v1.VoteService/CreateVote`，请求携带 `title/description/optionTexts/expiresAt(秒)`；成功后插入到本地 `votes`。
    - `submitVote(voteId, optionId, voterId)` → POST `/votesystem.v1.VoteService/SubmitVote`；成功后本地自增选项计数，同时若 `statusForUserId === voterId`，更新 `userStatus`。
    - `fetchUserVoteStatus(voterId)` → POST `/votesystem.v1.VoteService/GetUserVoteStatus`，将返回的映射写入 `userStatus` 并记录 `statusForUserId`。
    - `deleteVotes(ids)`：当前为本地删除占位实现（TODO：可改为实际后端删除接口）。

- `userStore.ts`
  - 类型：`User { userId/userName }`。
  - 状态：`users/currentUser/error`。
  - API 调用（优先 `NEXT_PUBLIC_BACKEND_URL`，回退 `BACKEND_URL`）：
    - `fetchUsers()` → POST `/votesystem.v1.UserService/ListUsers`，写入 `users`。
    - `addUser(name)` → POST `/votesystem.v1.UserService/CreateUser`，成功后将创建的用户设为 `currentUser`；若后端空体，兜底重新拉取。
    - `switchUser(userId)`：在本地列表中切换 `currentUser`。

---

### 配置与构建

- `package.json`

  - 依赖：`next@14`、`react@18`、`zustand`、`@connectrpc/*`（目前通过 REST 直接调用）、`date-fns` 等。
  - 脚本：
    - `npm run dev`：本地开发（`http://localhost:3000`）。
    - `npm run build`：构建生产包。
    - `npm start`：启动生产服务。

- `next.config.js`

  - 环境变量：`BACKEND_URL` 可在启动时注入，例如 PowerShell 下：
    - `$env:BACKEND_URL="http://localhost:8080"; npm run dev`

- `tailwind.config.js`

  - 扫描路径涵盖 `src/app`、`src/components` 等；扩展了主题主色 `primary`。

- `tsconfig.json`
  - 严格模式、`paths` 设置 `@/*` 便于从 `src` 根导入模块。

---

### 运行与环境

- 开发：

  - 后端默认 `:8080`；前端 `:3000`。
  - 如需自定义：在启动前设置环境变量 `BACKEND_URL`/`NEXT_PUBLIC_BACKEND_URL`。

- 启动示例（PowerShell）：
  - `$env:BACKEND_URL="http://localhost:8080"; npm run dev`

---

### 数据流与调用路径

- 页面/组件 → Zustand Store（动作） → fetch 后端 REST → 映射响应为前端模型（时间单位转换）→ 更新 Store → UI 响应。
- 用户选择变更 → 拉取该用户的投票状态映射 → `VoteCard` 控制已投/禁用状态与进度条。

---

### 扩展指引

1. 新增页面/路由：在 `src/app/` 新增目录与 `page.tsx`；通过 Store 复用业务逻辑。
2. 新增后端接口：在 Store 中新增对应的动作方法，封装请求/响应映射；组件层只调用 Store。
3. 统一错误与加载：可在 Store 中集中处理，或在组件中使用状态渲染 Loading/Empty/Error。
4. 使用 Connect-Web：如需直接使用 Connect 协议，可基于 `@connectrpc/connect-web` 创建客户端替换当前 REST fetch。
