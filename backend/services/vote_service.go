package services

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"connectrpc.com/connect"
    "votesystem/backend/models"
    "votesystem/backend/proto/votev1"
	"votesystem/backend/repositories"
)

// VoteService 投票业务逻辑服务
type VoteService struct {
	repo *repositories.VoteRepository
}

// NewVoteService 创建新的投票服务实例
func NewVoteService() *VoteService {
	return &VoteService{
		repo: repositories.NewVoteRepository(),
	}
}

// CreateVote 创建投票
func (s *VoteService) CreateVote(ctx context.Context, req *connect.Request[votev1.CreateVoteRequest]) (*connect.Response[votev1.CreateVoteResponse], error) {
	// 验证请求
	if req.Msg.Title == "" {
		return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("title is required"))
	}
	
	if len(req.Msg.OptionTexts) < 2 {
		return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("at least 2 options are required"))
	}

	// 创建投票选项
	var options []models.VoteOption
	for _, text := range req.Msg.OptionTexts {
		options = append(options, models.VoteOption{
			ID:    uuid.New().String(),
			Text:  text,
			Count: 0,
		})
	}

	// 创建投票
	vote := &models.Vote{
		ID:          uuid.New().String(),
		Title:       req.Msg.Title,
		Description: req.Msg.Description,
		Options:     options,
		CreatedAt:   time.Now(),
		ExpiresAt:   time.Unix(req.Msg.ExpiresAt, 0),
		IsActive:    true,
	}

	// 保存投票
	if err := s.repo.CreateVote(vote); err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}

	// 转换为响应格式
	response := &votev1.CreateVoteResponse{
		Vote: s.convertVoteToProto(vote),
	}

	return connect.NewResponse(response), nil
}

// GetVotes 获取投票列表
func (s *VoteService) GetVotes(ctx context.Context, req *connect.Request[votev1.GetVotesRequest]) (*connect.Response[votev1.GetVotesResponse], error) {
	votes := s.repo.GetAllVotes()
	
	// 简单的分页实现
	page := int(req.Msg.Page)
	pageSize := int(req.Msg.PageSize)
	if pageSize <= 0 {
		pageSize = 10
	}
	if page <= 0 {
		page = 1
	}

	start := (page - 1) * pageSize
	end := start + pageSize

	if start >= len(votes) {
		return connect.NewResponse(&votev1.GetVotesResponse{
			Votes:    []*votev1.Vote{},
			Total:    int32(len(votes)),
			Page:     int32(page),
			PageSize: int32(pageSize),
		}), nil
	}

	if end > len(votes) {
		end = len(votes)
	}

	var protoVotes []*votev1.Vote
	for _, vote := range votes[start:end] {
		protoVotes = append(protoVotes, s.convertVoteToProto(vote))
	}

	return connect.NewResponse(&votev1.GetVotesResponse{
		Votes:    protoVotes,
		Total:    int32(len(votes)),
		Page:     int32(page),
		PageSize: int32(pageSize),
	}), nil
}

// GetVote 获取单个投票详情
func (s *VoteService) GetVote(ctx context.Context, req *connect.Request[votev1.GetVoteRequest]) (*connect.Response[votev1.GetVoteResponse], error) {
	vote, exists := s.repo.GetVote(req.Msg.VoteId)
	if !exists {
		return nil, connect.NewError(connect.CodeNotFound, fmt.Errorf("vote not found"))
	}

	return connect.NewResponse(&votev1.GetVoteResponse{
		Vote: s.convertVoteToProto(vote),
	}), nil
}

// SubmitVote 提交投票
func (s *VoteService) SubmitVote(ctx context.Context, req *connect.Request[votev1.SubmitVoteRequest]) (*connect.Response[votev1.SubmitVoteResponse], error) {
    // 由仓储层提供的原子操作保证并发安全
    success, message, err := s.repo.AtomicSubmitVote(req.Msg.VoteId, req.Msg.OptionId, req.Msg.VoterId)
    if err != nil {
        return nil, connect.NewError(connect.CodeInternal, err)
    }
    // 如果投票不存在，仍返回 NotFound 更语义化
    if message == "vote not found" {
        return nil, connect.NewError(connect.CodeNotFound, fmt.Errorf("vote not found"))
    }

    return connect.NewResponse(&votev1.SubmitVoteResponse{
        Success: success,
        Message: message,
    }), nil
}

// GetVoteResults 获取投票结果
func (s *VoteService) GetVoteResults(ctx context.Context, req *connect.Request[votev1.GetVoteResultsRequest]) (*connect.Response[votev1.GetVoteResultsResponse], error) {
	vote, exists := s.repo.GetVote(req.Msg.VoteId)
	if !exists {
		return nil, connect.NewError(connect.CodeNotFound, fmt.Errorf("vote not found"))
	}

	totalVotes := vote.GetTotalVotes()

	return connect.NewResponse(&votev1.GetVoteResultsResponse{
		Vote:       s.convertVoteToProto(vote),
		TotalVotes: totalVotes,
	}), nil
}

// GetUserVoteStatus 返回指定用户的投票状态列表（vote_id -> option_id）
func (s *VoteService) GetUserVoteStatus(ctx context.Context, voterID string) map[string]string {
    result := make(map[string]string)
    submissions := s.repo.ListSubmissionsByVoter(voterID)
    for _, sub := range submissions {
        result[sub.VoteID] = sub.OptionID
    }
    return result
}

// convertVoteToProto 将模型转换为protobuf格式
func (s *VoteService) convertVoteToProto(vote *models.Vote) *votev1.Vote {
	var options []*votev1.VoteOption
	for _, option := range vote.Options {
		options = append(options, &votev1.VoteOption{
			Id:    option.ID,
			Text:  option.Text,
			Count: option.Count,
		})
	}

	return &votev1.Vote{
		Id:          vote.ID,
		Title:       vote.Title,
		Description: vote.Description,
		Options:     options,
		CreatedAt:   vote.CreatedAt.Unix(),
		ExpiresAt:   vote.ExpiresAt.Unix(),
		IsActive:    vote.IsActive,
	}
}
