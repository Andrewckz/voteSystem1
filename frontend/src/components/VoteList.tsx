"use client";

import { Vote } from "@/stores/voteStore";
import VoteCard from "./VoteCard";

interface VoteListProps {
  votes: Vote[];
  deleteMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string, checked: boolean) => void;
}

export default function VoteList({
  votes,
  deleteMode = false,
  selectedIds,
  onToggleSelect,
}: VoteListProps) {
  if (votes.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-gray-500 text-lg mb-4">No votes available</div>
        <p className="text-gray-400">Create your first vote to get started!</p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {votes.map((vote) => (
        <VoteCard
          key={vote.id}
          vote={vote}
          deleteMode={deleteMode}
          selected={selectedIds?.has(vote.id)}
          onSelectChange={(checked) => onToggleSelect?.(vote.id, checked)}
        />
      ))}
    </div>
  );
}
