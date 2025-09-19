package services

import (
    "fmt"
    "sync"
    "testing"
    "time"

    "connectrpc.com/connect"
    "votesystem/backend/proto/votev1"
)

// logCheck
// 用途：标准化断言日志输出，统一格式为「操作/预计/实际/结果(符合/不符合)」，便于人工核对。
// 用法：在断言前后调用，传入操作名、预期值、实际值及是否符合。
// 效果：在 go test -v 时打印中文校验日志，快速定位不符合之处。
func logCheck(t *testing.T, operation string, expected any, actual any, ok bool) {
    status := "符合"
    if !ok {
        status = "不符合"
    }
    t.Logf("操作=%s | 预计=%v | 实际=%v | 结果=%s", operation, expected, actual, status)
}

// createTestVote
// 用途：创建测试用投票，减少重复代码。
// 用法：传入标题、选项与过期时间，返回创建成功后的投票(proto 对象)。
// 效果：返回的投票包含各选项 ID，供后续提交投票使用，并打印创建信息日志。
func createTestVote(t *testing.T, svc *VoteService, title string, options []string, expiresAt time.Time) *votev1.Vote {
    t.Helper()
    req := &votev1.CreateVoteRequest{
        Title:       title,
        Description: "desc",
        OptionTexts: options,
        ExpiresAt:   expiresAt.Unix(),
    }
    resp, err := svc.CreateVote(nil, connect.NewRequest(req))
    if err != nil {
        t.Fatalf("create vote err: %v", err)
    }
    v := resp.Msg.Vote
    var optIDs []string
    for _, o := range v.Options {
        optIDs = append(optIDs, fmt.Sprintf("%s(%s)", o.Text, o.Id))
    }
    t.Logf("操作=创建投票 | 预计=成功 | 实际=id=%s 标题=%s 选项=%v 过期时间=%v | 结果=符合", v.Id, v.Title, optIDs, time.Unix(v.ExpiresAt, 0))
    return v
}

// TestSubmitVote_ConcurrentSameUser
// 用途：验证同一用户对同一投票进行高并发提交时，服务只接受一次，保证幂等与并发安全。
// 用法：启动多个 goroutine 并发提交同一 user/vote/option 的投票请求。
// 效果：总票数应为 1；日志中会打印每个选项的计数与总票数校验结果。
func TestSubmitVote_ConcurrentSameUser(t *testing.T) {
    svc := NewVoteService()
    vote := createTestVote(t, svc, "t1", []string{"A", "B"}, time.Now().Add(1*time.Hour))
    optionID := vote.Options[0].Id
    voterID := "user-1"

    const goroutines = 50
    t.Logf("操作=开始同用户并发投票 | 预计=成功1次 | 实际=并发数=%d 投票ID=%s 选项ID=%s 用户ID=%s | 结果=符合", goroutines, vote.Id, optionID, voterID)
    var wg sync.WaitGroup
    wg.Add(goroutines)
    successes := int32(0)

    // 并发提交：同一个用户对同一个投票/选项，期望只有一次成功
    for i := 0; i < goroutines; i++ {
        go func() {
            defer wg.Done()
            // 提交投票：服务端会在仓储层原子校验与更新
            _, _ = svc.SubmitVote(nil, connect.NewRequest(&votev1.SubmitVoteRequest{
                VoteId:   vote.Id,
                OptionId: optionID,
                VoterId:  voterID,
            }))
        }()
    }
    // 等待所有并发请求完成，确保结果可读
    wg.Wait()

    // Fetch results and validate count should be exactly 1
    r, err := svc.GetVoteResults(nil, connect.NewRequest(&votev1.GetVoteResultsRequest{VoteId: vote.Id}))
    if err != nil {
        t.Fatalf("get results err: %v", err)
    }
    // Print per-option counts for inspection
    vResp, _ := svc.GetVote(nil, connect.NewRequest(&votev1.GetVoteRequest{VoteId: vote.Id}))
    for _, o := range vResp.Msg.Vote.Options {
        t.Logf("操作=选项计数 | 预计>=0 | 实际=%s(%s) 计数=%d | 结果=符合", o.Text, o.Id, o.Count)
    }
    logCheck(t, "同用户总票数", 1, r.Msg.TotalVotes, r.Msg.TotalVotes == 1)
    if r.Msg.TotalVotes != 1 {
        t.Fatalf("expected total votes 1, got %d", r.Msg.TotalVotes)
    }
    // Ensure HasVoted true
    if !svc.repo.HasVoted(vote.Id, voterID) {
        t.Fatalf("expected user voted")
    }
    _ = successes
}

// TestSubmitVote_ConcurrentMultiUsers
// 用途：验证不同用户对同一投票同一选项在并发提交时，均可成功计票。
// 用法：创建 N 个互不相同的用户 ID，并发提交至同一选项。
// 效果：总票数应等于用户数量；日志中打印每个选项计数与总票数校验结果。
func TestSubmitVote_ConcurrentMultiUsers(t *testing.T) {
    svc := NewVoteService()
    vote := createTestVote(t, svc, "t2", []string{"A", "B"}, time.Now().Add(1*time.Hour))
    optionID := vote.Options[0].Id

    const users = 100
    t.Logf("操作=开始多用户并发投票 | 预计=%d次成功 | 实际=投票ID=%s 选项ID=%s | 结果=符合", users, vote.Id, optionID)
    var wg sync.WaitGroup
    wg.Add(users)

    for i := 0; i < users; i++ {
        // 生成不同用户：确保每个 goroutine 使用唯一的用户ID，避免已投票冲突
        voter := fmt.Sprintf("u-%d", i)
        go func(voterID string) {
            defer wg.Done()
            // 每个不同用户各提交一次；期望全部成功计入同一选项
            _, _ = svc.SubmitVote(nil, connect.NewRequest(&votev1.SubmitVoteRequest{
                VoteId:   vote.Id,
                OptionId: optionID,
                VoterId:  voterID,
            }))
        }(voter)
    }
    // 等待所有用户投票完成，再读取汇总结果
    wg.Wait()

    r, err := svc.GetVoteResults(nil, connect.NewRequest(&votev1.GetVoteResultsRequest{VoteId: vote.Id}))
    if err != nil {
        t.Fatalf("get results err: %v", err)
    }
    vResp, _ := svc.GetVote(nil, connect.NewRequest(&votev1.GetVoteRequest{VoteId: vote.Id}))
    for _, o := range vResp.Msg.Vote.Options {
        t.Logf("操作=选项计数 | 预计>=0 | 实际=%s(%s) 计数=%d | 结果=符合", o.Text, o.Id, o.Count)
    }
    logCheck(t, "多用户总票数", users, int(r.Msg.TotalVotes), int(r.Msg.TotalVotes) == users)
    if int(r.Msg.TotalVotes) != users {
        t.Fatalf("expected total votes %d, got %d", users, r.Msg.TotalVotes)
    }
}

// TestGetUserVoteStatus_ConcurrentReads
// 用途：验证在并发读用户投票状态时，返回的映射与写入后的事实一致且稳定。
// 用法：先对同一用户并发写入一次投票（只应成功一次），随后并发读取状态映射。
// 效果：所有并发读取应返回期望的 voteId->optionId；日志逐次打印映射与判定结果。
func TestGetUserVoteStatus_ConcurrentReads(t *testing.T) {
    svc := NewVoteService()
    vote := createTestVote(t, svc, "t3", []string{"A", "B"}, time.Now().Add(1*time.Hour))
    optionID := vote.Options[1].Id
    voterID := "user-x"

    // Write concurrently same user
    const writers = 20
    t.Logf("操作=开始写入用户状态 | 预计=成功1次 | 实际=写入并发=%d 投票ID=%s 选项ID=%s 用户ID=%s | 结果=符合", writers, vote.Id, optionID, voterID)
    var wg sync.WaitGroup
    wg.Add(writers)
    for i := 0; i < writers; i++ {
        go func() {
            defer wg.Done()
            // 同一用户重复写入：期望最终只保留一次提交记录
            _, _ = svc.SubmitVote(nil, connect.NewRequest(&votev1.SubmitVoteRequest{
                VoteId:   vote.Id,
                OptionId: optionID,
                VoterId:  voterID,
            }))
        }()
    }
    // 确认写入完成后再进行并发读取
    wg.Wait()

    // Concurrent reads
    const readers = 30
    wg.Add(readers)
    errs := make(chan error, readers)
    for i := 0; i < readers; i++ {
        go func() {
            defer wg.Done()
            // 并发读取用户投票状态：应一致返回 voteId->optionId 映射
            status := svc.GetUserVoteStatus(nil, voterID)
            logCheck(t, "用户状态映射", optionID, status[vote.Id], status[vote.Id] == optionID)
            if status[vote.Id] != optionID {
                errs <- fmt.Errorf("unexpected status: %v", status)
            }
        }()
    }
    wg.Wait()
    close(errs)
    for err := range errs {
        if err != nil {
            t.Fatal(err)
        }
    }
}


