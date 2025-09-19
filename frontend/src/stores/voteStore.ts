import { create } from "zustand";

export interface VoteOption {
  id: string;
  text: string;
  count: number;
}

export interface Vote {
  id: string;
  title: string;
  description: string;
  options: VoteOption[];
  createdAt: number;
  expiresAt: number;
  isActive: boolean;
  voterId?: string;
}

interface VoteStore {
  votes: Vote[];
  loading: boolean;
  error: string | null;
  fetchVotes: () => Promise<void>;
  createVote: (voteData: CreateVoteData) => Promise<void>;
  submitVote: (
    voteId: string,
    optionId: string,
    voterId: string
  ) => Promise<void>;
  getVoteResults: (voteId: string) => Promise<Vote | null>;
  deleteVotes: (ids: string[]) => Promise<void>;
  // per-user vote status for currently selected user
  userStatus: Record<string, string>; // voteId -> optionId
  statusForUserId: string | null;
  fetchUserVoteStatus: (voterId: string) => Promise<void>;
}

export interface CreateVoteData {
  title: string;
  description: string;
  optionTexts: string[];
  expiresAt: number;
  voterId?: string;
}

export const useVoteStore = create<VoteStore>((set, get) => ({
  votes: [],
  loading: false,
  error: null,
  userStatus: {},
  statusForUserId: null,

  fetchVotes: async () => {
    set({ loading: true, error: null });
    try {
      const backendUrl = process.env.BACKEND_URL || "http://localhost:8080";
      const response = await fetch(
        `${backendUrl}/votesystem.v1.VoteService/GetVotes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ page: 1, pageSize: 50 }),
        }
      );

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const votes = (data?.votes || []) as Array<{
        id: string;
        title: string;
        description: string;
        options: { id: string; text: string; count: number }[];
        createdAt: number; // seconds
        expiresAt: number; // seconds
        isActive: boolean;
      }>;

      const mapped: Vote[] = votes.map((v) => ({
        id: v.id,
        title: v.title,
        description: v.description,
        options: (v.options || []).map((o) => ({
          id: o.id,
          text: o.text ?? "",
          count: typeof o.count === "number" ? o.count : Number(o.count) || 0,
        })),
        // Backend returns seconds; ensure number and convert to ms
        createdAt: Number(v.createdAt) * 1000 || 0,
        expiresAt: Number(v.expiresAt) * 1000 || 0,
        isActive: Boolean(v.isActive),
      }));

      set({ votes: mapped, loading: false });
    } catch (error) {
      set({ error: "Failed to fetch votes", loading: false });
    }
  },

  createVote: async (voteData: CreateVoteData) => {
    set({ loading: true, error: null });
    try {
      const backendUrl = process.env.BACKEND_URL || "http://localhost:8080";
      const response = await fetch(
        `${backendUrl}/votesystem.v1.VoteService/CreateVote`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: voteData.title,
            description: voteData.description,
            optionTexts: voteData.optionTexts,
            // Backend expects seconds; UI uses milliseconds
            expiresAt: Math.floor(voteData.expiresAt / 1000),
          }),
        }
      );

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const created = data?.vote as {
        id: string;
        title: string;
        description: string;
        options: { id: string; text: string; count: number }[] | undefined;
        createdAt: number | string; // seconds
        expiresAt: number | string; // seconds
        isActive: boolean | string | number;
        voterId?: string;
      };

      const newVote: Vote = {
        id: created.id,
        title: created.title,
        description: created.description,
        options: (created.options || []).map((o) => ({
          id: o.id,
          text: o.text ?? "",
          count: typeof o.count === "number" ? o.count : Number(o.count) || 0,
        })),
        // Convert seconds -> milliseconds for UI with coercion
        createdAt: Number(created.createdAt) * 1000 || 0,
        expiresAt: Number(created.expiresAt) * 1000 || 0,
        isActive: Boolean(created.isActive),
        voterId: created.voterId,
      };

      set((state) => ({
        votes: [newVote, ...state.votes],
        loading: false,
      }));
    } catch (error) {
      set({ error: "Failed to create vote", loading: false });
    }
  },

  submitVote: async (voteId: string, optionId: string, voterId: string) => {
    set({ loading: true, error: null });
    try {
      const backendUrl = process.env.BACKEND_URL || "http://localhost:8080";
      const response = await fetch(
        `${backendUrl}/votesystem.v1.VoteService/SubmitVote`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ voteId, optionId, voterId }),
        }
      );

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const success = Boolean(data?.success);
      const message = data?.message as string | undefined;

      if (!success) {
        throw new Error(message || "Submit vote failed");
      }

      set((state) => ({
        votes: state.votes.map((vote) =>
          vote.id === voteId
            ? {
                ...vote,
                options: vote.options.map((option) =>
                  option.id === optionId
                    ? { ...option, count: option.count + 1 }
                    : option
                ),
              }
            : vote
        ),
        // if current status belongs to this voter, mark voted option
        userStatus:
          state.statusForUserId === voterId
            ? { ...state.userStatus, [voteId]: optionId }
            : state.userStatus,
        loading: false,
      }));
    } catch (error) {
      set({
        error: (error as Error).message || "Failed to submit vote",
        loading: false,
      });
      // 将错误继续抛出，便于组件层根据具体错误进行提示（如已投票弹窗）
      throw error;
    }
  },

  getVoteResults: async (voteId: string) => {
    set({ loading: true, error: null });
    try {
      // TODO: 实现实际的API调用
      const vote = get().votes.find((v) => v.id === voteId);
      set({ loading: false });
      return vote || null;
    } catch (error) {
      set({ error: "Failed to get vote results", loading: false });
      return null;
    }
  },

  deleteVotes: async (ids: string[]) => {
    set({ loading: true, error: null });
    try {
      // TODO: 实际 API 调用删除
      set((state) => ({
        votes: state.votes.filter((v) => !ids.includes(v.id)),
        loading: false,
      }));
    } catch (error) {
      set({ error: "Failed to delete votes", loading: false });
    }
  },

  fetchUserVoteStatus: async (voterId: string) => {
    set({ loading: true, error: null });
    try {
      const backendUrl = process.env.BACKEND_URL || "http://localhost:8080";
      const response = await fetch(
        `${backendUrl}/votesystem.v1.VoteService/GetUserVoteStatus`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ voterId }),
        }
      );
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `HTTP ${response.status}`);
      }
      const data = await response.json();
      const status = (data?.status || {}) as Record<string, string>;
      set({ userStatus: status, statusForUserId: voterId, loading: false });
    } catch (error) {
      set({
        error: (error as Error).message || "Failed to load user vote status",
        loading: false,
      });
    }
  },
}));
