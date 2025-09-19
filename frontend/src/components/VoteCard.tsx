"use client";

import { useState, useMemo, useEffect } from "react";
import { Vote } from "@/stores/voteStore";
import { format } from "date-fns";
import { useVoteStore } from "@/stores/voteStore";
import { useUserStore } from "@/stores/userStore";

interface VoteCardProps {
  vote: Vote;
  deleteMode?: boolean;
  selected?: boolean;
  onSelectChange?: (checked: boolean) => void;
}

export default function VoteCard({
  vote,
  deleteMode = false,
  selected = false,
  onSelectChange,
}: VoteCardProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAlreadyVotedOpen, setIsAlreadyVotedOpen] = useState(false);
  const { submitVote, userStatus, statusForUserId, fetchUserVoteStatus } =
    useVoteStore();
  const { currentUser } = useUserStore();

  const isExpired = new Date(vote.expiresAt) < new Date();
  const totalVotes = vote.options.reduce(
    (sum, option) => sum + option.count,
    0
  );

  const votedOptionId = useMemo(
    () => userStatus[vote.id] || null,
    [userStatus, vote.id]
  );
  const hasVoted =
    !!votedOptionId && currentUser && statusForUserId === currentUser.userId;

  // Sync local selection on user/status change
  useEffect(() => {
    if (!currentUser) {
      setSelectedOption(null);
      return;
    }
    if (statusForUserId !== currentUser.userId) {
      // status belongs to another user, clear selection until fetched
      setSelectedOption(null);
      return;
    }
    if (votedOptionId) {
      setSelectedOption(votedOptionId);
    } else {
      setSelectedOption(null);
    }
  }, [currentUser, statusForUserId, votedOptionId]);

  const handleVote = async () => {
    if (!selectedOption) return;

    if (!currentUser) {
      alert("请先在右上角选择一个用户后再投票");
      return;
    }

    const voterId = currentUser.userId;

    try {
      await submitVote(vote.id, selectedOption, voterId);
    } catch (error) {
      console.error("Failed to submit vote:", error);
      const message = ((error as Error)?.message || "").toLowerCase();
      const isAlreadyVoted =
        message.includes("already voted") ||
        message.includes("has voted") ||
        message.includes("duplicate") ||
        message.includes("已投") ||
        message.includes("重复");
      if (isAlreadyVoted) {
        setIsAlreadyVotedOpen(true);
        try {
          await fetchUserVoteStatus(voterId);
        } catch (_) {}
      } else {
        alert((error as Error).message || "提交失败");
      }
    }
  };

  const getPercentage = (count: number) => {
    if (totalVotes === 0) return 0;
    return Math.round((count / totalVotes) * 100);
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
      <div className="mb-4">
        <div className="flex items-start gap-3">
          {deleteMode && (
            <input
              type="checkbox"
              className="mt-1 w-4 h-4 text-red-600"
              checked={selected}
              onChange={(e) => onSelectChange?.(e.target.checked)}
            />
          )}
          <h3 className="text-xl font-semibold text-gray-900 mb-2 flex-1">
            {vote.title}
          </h3>
        </div>
        {vote.description && (
          <p className="text-gray-600 text-sm mb-3">{vote.description}</p>
        )}

        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>
            Created: {format(new Date(vote.createdAt), "MMM dd, yyyy")}
          </span>
          <span className={isExpired ? "text-red-500" : "text-green-500"}>
            {isExpired
              ? "Expired"
              : `Expires: ${format(new Date(vote.expiresAt), "MMM dd, yyyy")}`}
          </span>
        </div>
      </div>

      {!deleteMode && (
        <div className="space-y-3">
          {vote.options.map((option) => (
            <div key={option.id} className="space-y-2">
              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name={`vote_${vote.id}`}
                  value={option.id}
                  checked={
                    hasVoted
                      ? votedOptionId === option.id
                      : selectedOption === option.id
                  }
                  onChange={(e) => setSelectedOption(e.target.value)}
                  disabled={hasVoted || isExpired}
                  className="w-4 h-4 text-primary-600"
                />
                <span className="flex-1 text-gray-700">{option.text}</span>
                <span className="text-sm text-gray-500">
                  {option.count} votes ({getPercentage(option.count)}%)
                </span>
              </label>

              {hasVoted && (
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${getPercentage(option.count)}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!deleteMode && (
        <div className="mt-6 flex items-center justify-between">
          <span className="text-sm text-gray-500">
            Total votes: {totalVotes}
          </span>

          {!hasVoted && !isExpired && (
            <button
              onClick={handleVote}
              disabled={!selectedOption || !currentUser}
              className="bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-lg transition-colors"
              title={!currentUser ? "请选择用户后再投票" : undefined}
            >
              Vote
            </button>
          )}

          {hasVoted && (
            <span className="text-green-600 font-medium text-sm">
              ✓ Vote submitted
            </span>
          )}
        </div>
      )}

      {isAlreadyVotedOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="flex justify-between items-center border-b px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">提示</h2>
              <button
                onClick={() => setIsAlreadyVotedOpen(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-gray-800">
                您已对该投票投过票，不能重复投票。
              </p>
              {hasVoted && (
                <p className="text-sm text-gray-600">
                  已选择的选项：
                  <span className="ml-1 font-medium text-gray-900">
                    {vote.options.find((o) => o.id === votedOptionId)?.text ||
                      ""}
                  </span>
                </p>
              )}
              <div className="mt-4 flex justify-end gap-3">
                <button
                  onClick={() => setIsAlreadyVotedOpen(false)}
                  className="bg-primary-600 hover:bg-primary-700 text-white font-medium py-2 px-5 rounded-lg transition-colors"
                >
                  我知道了
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
