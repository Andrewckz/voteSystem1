import { create } from "zustand";

export interface User {
  userId: string;
  userName: string;
}

interface UserStoreState {
  users: User[];
  currentUser: User | null;
  error: string | null;
  addUser: (nameInput: string) => Promise<{ ok: boolean; message?: string }>;
  switchUser: (userId: string) => void;
  listUsers: () => Promise<User[]>;
  fetchUsers: () => Promise<void>;
}

// Normalize name per requirements: trim only; case-sensitive uniqueness
function normalizeNameForUniq(name: string): string {
  return name.trim();
}

export const useUserStore = create<UserStoreState>((set, get) => ({
  users: [],
  currentUser: null,
  error: null,

  fetchUsers: async () => {
    try {
      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL ||
        process.env.BACKEND_URL ||
        "http://localhost:8080";
      const res = await fetch(
        `${backendUrl}/votesystem.v1.UserService/ListUsers`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );
      if (!res.ok) throw new Error(await res.text());
      const payload = (await res.json()) as { users?: User[] };
      const users = Array.isArray(payload?.users) ? payload.users : [];
      set({ users });
    } catch (e) {
      set({ error: "获取用户失败" });
    }
  },

  addUser: async (nameInput: string) => {
    const name = normalizeNameForUniq(nameInput);
    if (!name) {
      set({ error: "请输入有效的名字" });
      return { ok: false, message: "请输入有效的名字" };
    }
    if (name.length > 10) {
      set({ error: "名字不能超过10个字符" });
      return { ok: false, message: "名字不能超过10个字符" };
    }

    try {
      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL ||
        process.env.BACKEND_URL ||
        "http://localhost:8080";
      const res = await fetch(
        `${backendUrl}/votesystem.v1.UserService/CreateUser`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userName: name }),
        }
      );
      if (!res.ok) {
        let msg = "创建失败";
        try {
          const data = await res.json();
          if (data && typeof data.message === "string") msg = data.message;
        } catch (_) {
          const t = await res.text();
          if (t) msg = t;
        }
        return { ok: false, message: msg };
      }
      try {
        const payload = (await res.json()) as { user?: User };
        const user = payload.user as User;
        set((state) => ({
          users: [...state.users, user],
          currentUser: user,
          error: null,
        }));
        return { ok: true };
      } catch (_) {
        // 后端若返回空体或非JSON，但已成功创建，做一次兜底刷新
        await get().fetchUsers();
        const created = get().users.find((u) => u.userName === name) || null;
        if (created) {
          set({ currentUser: created, error: null });
          return { ok: true };
        }
        return { ok: false, message: "创建成功但解析响应失败" };
      }
    } catch (e) {
      set({ error: "创建失败" });
      return { ok: false, message: "创建失败" };
    }
  },

  switchUser: (userId: string) => {
    const user = get().users.find((u) => u.userId === userId) || null;
    set({ currentUser: user });
  },

  listUsers: async () => {
    await get().fetchUsers();
    return get().users;
  },
}));
