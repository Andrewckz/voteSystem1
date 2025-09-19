package models

import (
	"time"
)

// Vote 投票模型
type Vote struct {
	ID          string       `json:"id"`
	Title       string       `json:"title"`
	Description string       `json:"description"`
	Options     []VoteOption `json:"options"`
	CreatedAt   time.Time    `json:"created_at"`
	ExpiresAt   time.Time    `json:"expires_at"`
	IsActive    bool         `json:"is_active"`
}

// VoteOption 投票选项模型
type VoteOption struct {
	ID    string `json:"id"`
	Text  string `json:"text"`
	Count int32  `json:"count"`
}

// VoteSubmission 投票提交记录
type VoteSubmission struct {
	VoteID   string    `json:"vote_id"`
	OptionID string    `json:"option_id"`
	VoterID  string    `json:"voter_id"`
	VotedAt  time.Time `json:"voted_at"`
}

// IsExpired 检查投票是否已过期
func (v *Vote) IsExpired() bool {
	return time.Now().After(v.ExpiresAt)
}

// GetTotalVotes 获取总投票数
func (v *Vote) GetTotalVotes() int32 {
	var total int32
	for _, option := range v.Options {
		total += option.Count
	}
	return total
}
