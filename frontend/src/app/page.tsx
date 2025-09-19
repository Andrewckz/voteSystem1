"use client";

import { useState, useEffect } from "react";
import VoteList from "@/components/VoteList";
import CreateVoteForm from "@/components/CreateVoteForm";
import StatsModal from "@/components/StatsModal";
import { useVoteStore } from "@/stores/voteStore";
import { useUserStore } from "@/stores/userStore";

export default function Home() {
  const { votes, fetchVotes, deleteVotes, loading, fetchUserVoteStatus } =
    useVoteStore();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [isCreateUserOpen, setIsCreateUserOpen] = useState(false);
  const [isManageUserOpen, setIsManageUserOpen] = useState(false);
  const [newUserName, setNewUserName] = useState("");

  const { users, currentUser, addUser, switchUser, fetchUsers } =
    useUserStore();

  useEffect(() => {
    fetchVotes();
    fetchUsers();
  }, [fetchVotes, fetchUsers]);

  useEffect(() => {
    if (currentUser) {
      fetchUserVoteStatus(currentUser.userId);
    }
  }, [currentUser, fetchUserVoteStatus]);

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const startDelete = () => {
    setIsDeleteMode(true);
    setSelectedIds(new Set());
  };

  const cancelDelete = () => {
    setIsDeleteMode(false);
    setSelectedIds(new Set());
  };

  const confirmDelete = async () => {
    if (selectedIds.size === 0) return cancelDelete();
    await deleteVotes(Array.from(selectedIds));
    cancelDelete();
  };

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Vote System</h1>
          <p className="text-gray-600">
            Create and participate in polls with real-time results
          </p>
        </header>

        <div className="mb-6 bg-white rounded-lg shadow p-4 flex flex-wrap items-center gap-3">
          {!isDeleteMode ? (
            <>
              <button
                onClick={() => setIsCreateOpen(true)}
                className="bg-primary-600 hover:bg-primary-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
              >
                Create
              </button>
              <button
                onClick={startDelete}
                className="bg-red-50 text-red-600 hover:bg-red-100 font-medium py-2 px-4 rounded-lg transition-colors"
              >
                Delete
              </button>
              <button
                onClick={() => setIsStatsOpen(true)}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors"
              >
                Stats
              </button>
              <div className="ml-auto flex items-center gap-2">
                <span className="text-sm text-gray-500">
                  {currentUser
                    ? `当前用户：${currentUser.userName}`
                    : "未选择用户"}
                </span>
                <button
                  onClick={() => setIsCreateUserOpen(true)}
                  className="bg-primary-50 text-primary-700 hover:bg-primary-100 font-medium py-2 px-3 rounded-lg transition-colors"
                >
                  创建
                </button>
                <button
                  onClick={() => setIsManageUserOpen(true)}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2 px-3 rounded-lg transition-colors"
                >
                  管理
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                onClick={confirmDelete}
                disabled={loading}
                className="bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white font-medium py-2 px-4 rounded-lg transition-colors"
              >
                Confirm Delete ({selectedIds.size})
              </button>
              <button
                onClick={cancelDelete}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors"
              >
                Cancel
              </button>
            </>
          )}
        </div>

        {isCreateOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl mx-4">
              <div className="flex justify-between items-center border-b px-6 py-4">
                <h2 className="text-xl font-semibold text-gray-900">
                  Create New Vote
                </h2>
                <button
                  onClick={() => setIsCreateOpen(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  ✕
                </button>
              </div>
              <div className="p-6">
                <CreateVoteForm onClose={() => setIsCreateOpen(false)} />
              </div>
            </div>
          </div>
        )}

        {isStatsOpen && (
          <StatsModal votes={votes} onClose={() => setIsStatsOpen(false)} />
        )}

        <VoteList
          votes={votes}
          deleteMode={isDeleteMode}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
        />

        {isCreateUserOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
              <div className="flex justify-between items-center border-b px-6 py-4">
                <h2 className="text-xl font-semibold text-gray-900">
                  创建用户
                </h2>
                <button
                  onClick={() => setIsCreateUserOpen(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  ✕
                </button>
              </div>
              <div className="p-6 space-y-4">
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  maxLength={10}
                  placeholder="请输入名字（最多10个字符）"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-black"
                />
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => setIsCreateUserOpen(false)}
                    className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium"
                  >
                    取消
                  </button>
                  <button
                    onClick={async () => {
                      const { ok, message } = await addUser(newUserName);
                      if (!ok) {
                        alert(message || "创建失败");
                        return;
                      }
                      setNewUserName("");
                      setIsCreateUserOpen(false);
                    }}
                    className="bg-primary-600 hover:bg-primary-700 text-white font-medium py-2 px-6 rounded-lg transition-colors"
                  >
                    确认
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {isManageUserOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
              <div className="flex justify-between items-center border-b px-6 py-4">
                <h2 className="text-xl font-semibold text-gray-900">
                  管理用户
                </h2>
                <button
                  onClick={() => setIsManageUserOpen(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  ✕
                </button>
              </div>
              <div className="p-2 max-h-[60vh] overflow-y-auto">
                {users.length === 0 ? (
                  <div className="p-6 text-gray-500 text-center">
                    暂无用户，请先创建
                  </div>
                ) : (
                  <ul className="divide-y">
                    {users.map((u) => (
                      <li
                        key={u.userId}
                        className="flex items-center justify-between px-4 py-3 hover:bg-gray-50"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-gray-900">{u.userName}</span>
                          {currentUser?.userId === u.userId && (
                            <span className="text-xs text-primary-700 bg-primary-50 px-2 py-0.5 rounded">
                              当前
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => {
                            switchUser(u.userId);
                            setIsManageUserOpen(false);
                          }}
                          className="text-primary-700 hover:text-primary-800 text-sm font-medium"
                        >
                          切换
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
