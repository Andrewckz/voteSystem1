package repositories

import (
    "fmt"
    "sync"
    "votesystem/backend/models"
)

// VoteRepository 投票数据访问层
type VoteRepository struct {
	votes        map[string]*models.Vote
	submissions  map[string]*models.VoteSubmission
	mu           sync.RWMutex
}

// NewVoteRepository 创建新的投票仓储实例
func NewVoteRepository() *VoteRepository {
	return &VoteRepository{
		votes:       make(map[string]*models.Vote),
		submissions: make(map[string]*models.VoteSubmission),
	}
}

// CreateVote 创建投票
func (r *VoteRepository) CreateVote(vote *models.Vote) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	
	r.votes[vote.ID] = vote
	return nil
}

// GetVote 根据ID获取投票
func (r *VoteRepository) GetVote(id string) (*models.Vote, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	
	vote, exists := r.votes[id]
	return vote, exists
}

// GetAllVotes 获取所有投票
func (r *VoteRepository) GetAllVotes() []*models.Vote {
	r.mu.RLock()
	defer r.mu.RUnlock()
	
	votes := make([]*models.Vote, 0, len(r.votes))
	for _, vote := range r.votes {
		votes = append(votes, vote)
	}
	return votes
}

// UpdateVote 更新投票
func (r *VoteRepository) UpdateVote(vote *models.Vote) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	
	r.votes[vote.ID] = vote
	return nil
}

// RecordVoteSubmission 记录投票提交
func (r *VoteRepository) RecordVoteSubmission(submission *models.VoteSubmission) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	
	key := submission.VoteID + ":" + submission.VoterID
	r.submissions[key] = submission
	return nil
}

// HasVoted 检查用户是否已投票
func (r *VoteRepository) HasVoted(voteID, voterID string) bool {
	r.mu.RLock()
	defer r.mu.RUnlock()
	
	key := voteID + ":" + voterID
	_, exists := r.submissions[key]
	return exists
}

// GetVoteSubmissions 获取投票的所有提交记录
func (r *VoteRepository) GetVoteSubmissions(voteID string) []*models.VoteSubmission {
	r.mu.RLock()
	defer r.mu.RUnlock()
	
	var submissions []*models.VoteSubmission
	for _, submission := range r.submissions {
		if submission.VoteID == voteID {
			submissions = append(submissions, submission)
		}
	}
	return submissions
}

// GetSubmission 获取某个用户对某个投票的提交
func (r *VoteRepository) GetSubmission(voteID, voterID string) (*models.VoteSubmission, bool) {
    r.mu.RLock()
    defer r.mu.RUnlock()

    key := voteID + ":" + voterID
    sub, ok := r.submissions[key]
    return sub, ok
}

// ListSubmissionsByVoter 列出某个用户的所有投票提交
func (r *VoteRepository) ListSubmissionsByVoter(voterID string) []*models.VoteSubmission {
    r.mu.RLock()
    defer r.mu.RUnlock()

    list := make([]*models.VoteSubmission, 0)
    for _, sub := range r.submissions {
        if sub.VoterID == voterID {
            list = append(list, sub)
        }
    }
    return list
}

// AtomicSubmitVote 在单个写锁下原子完成投票提交：
// 1) 校验投票存在与是否过期
// 2) 校验用户是否已投票
// 3) 递增选项计数并写入提交记录
// 返回 (success, message, error)。error 仅用于内部错误；业务失败通过 success=false+message 表达。
func (r *VoteRepository) AtomicSubmitVote(voteID, optionID, voterID string) (bool, string, error) {
    r.mu.Lock()
    defer r.mu.Unlock()

    vote, exists := r.votes[voteID]
    if !exists {
        return false, "vote not found", nil
    }

    if vote.IsExpired() {
        return false, "Vote has expired", nil
    }

    key := voteID + ":" + voterID
    if _, ok := r.submissions[key]; ok {
        return false, "You have already voted", nil
    }

    var optionFound bool
    for i := range vote.Options {
        if vote.Options[i].ID == optionID {
            vote.Options[i].Count++
            optionFound = true
            break
        }
    }
    if !optionFound {
        return false, "invalid option", nil
    }

    // 持久化回内存存储
    r.votes[vote.ID] = vote

    submission := &models.VoteSubmission{
        VoteID:   voteID,
        OptionID: optionID,
        VoterID:  voterID,
        VotedAt:  vote.CreatedAt, // 实际时间由服务层决定，这里占位避免零值；不影响并发语义
    }
    // 使用真实时间更合理，但仓储层不依赖 time 以便易测；由上层覆盖更好
    if submission.VotedAt.IsZero() {
        // 如果上层未设置，将其设置为 vote.CreatedAt 之外的占位，避免零值
        submission.VotedAt = vote.CreatedAt
    }
    r.submissions[key] = submission

    // 额外一致性检查（防御）
    if _, ok := r.votes[voteID]; !ok {
        return false, "internal error: vote missing after update", fmt.Errorf("vote %s missing after update", voteID)
    }

    return true, "Vote submitted successfully", nil
}