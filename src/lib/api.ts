import type {
  User,
  Note,
  Exam,
  QAItem,
  ChatMessage,
  ScheduleAlert,
  Suggestion,
  Report,
  AccountDeletion,
  TimetableData,
  SearchResult,
  ApiResponse,
  PaginatedResponse,
  QuickCaptureItem,
} from "./types";

const API_BASE = "/api";

async function fetchWithAuth<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const session = localStorage.getItem("studyhub_session");
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (session) {
    (headers as Record<string, string>)["Authorization"] = `Bearer ${session}`;
  }

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      return { ok: false, error: data.error || "Request failed", details: data };
    }

    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: "Network error", details: error };
  }
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      fetchWithAuth<{ user: User; session: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),

    register: (email: string, password: string, display_name: string, class_code: string) =>
      fetchWithAuth<{ user: User; session: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password, display_name, class_code }),
      }),

    logout: () =>
      fetchWithAuth<void>("/auth/logout", { method: "POST" }),

    me: () =>
      fetchWithAuth<User>("/auth/me"),

    updateProfile: (data: Partial<User>) =>
      fetchWithAuth<User>("/auth/profile", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),

    deleteAccount: (action: "request" | "cancel" | "status") =>
      fetchWithAuth<AccountDeletion>("/auth/delete-account", {
        method: "POST",
        body: JSON.stringify({ action }),
      }),

    exportData: () =>
      fetchWithAuth<Blob>("/auth/export", {
        method: "GET",
      }),
  },

  notes: {
    list: (classCode: string, subject?: string, page = 1, limit = 50) =>
      fetchWithAuth<PaginatedResponse<Note>>(
        `/notes?class_code=${classCode}${subject ? `&subject=${subject}` : ""}&page=${page}&limit=${limit}`
      ),

    get: (id: string) =>
      fetchWithAuth<Note>(`/notes/${id}`),

    create: (note: Omit<Note, "id" | "created_at" | "updated_at" | "likes_count" | "user_liked">) =>
      fetchWithAuth<Note>("/notes", {
        method: "POST",
        body: JSON.stringify(note),
      }),

    update: (id: string, data: Partial<Note>) =>
      fetchWithAuth<Note>(`/notes/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),

    delete: (id: string) =>
      fetchWithAuth<void>(`/notes/${id}`, { method: "DELETE" }),

    like: (id: string) =>
      fetchWithAuth<{ likes_count: number; user_liked: boolean }>(`/notes/${id}/like`, {
        method: "POST",
      }),

    unlike: (id: string) =>
      fetchWithAuth<{ likes_count: number; user_liked: boolean }>(`/notes/${id}/like`, {
        method: "DELETE",
      }),

    search: (query: string, classCode?: string, limit = 60) =>
      fetchWithAuth<SearchResult[]>(`/notes/search?q=${encodeURIComponent(query)}${classCode ? `&class_code=${classCode}` : ""}&limit=${limit}`),
  },

  exams: {
    list: (classCode: string, subject?: string) =>
      fetchWithAuth<Exam[]>(`/exams?class_code=${classCode}${subject ? `&subject=${subject}` : ""}`),

    get: (id: string) =>
      fetchWithAuth<Exam>(`/exams/${id}`),

    create: (exam: Omit<Exam, "id" | "created_at" | "updated_at">) =>
      fetchWithAuth<Exam>("/exams", {
        method: "POST",
        body: JSON.stringify(exam),
      }),

    update: (id: string, data: Partial<Exam>) =>
      fetchWithAuth<Exam>(`/exams/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),

    delete: (id: string) =>
      fetchWithAuth<void>(`/exams/${id}`, { method: "DELETE" }),

    search: (query: string, classCode?: string, limit = 60) =>
      fetchWithAuth<SearchResult[]>(`/exams/search?q=${encodeURIComponent(query)}${classCode ? `&class_code=${classCode}` : ""}&limit=${limit}`),
  },

  qa: {
    list: (classCode: string, subject?: string) =>
      fetchWithAuth<QAItem[]>(`/qa?class_code=${classCode}${subject ? `&subject=${subject}` : ""}`),

    get: (id: string) =>
      fetchWithAuth<QAItem>(`/qa/${id}`),

    create: (qa: Omit<QAItem, "id" | "created_at" | "updated_at" | "replies">) =>
      fetchWithAuth<QAItem>("/qa", {
        method: "POST",
        body: JSON.stringify(qa),
      }),

    reply: (id: string, content: string) =>
      fetchWithAuth<QAReply>(`/qa/${id}/reply`, {
        method: "POST",
        body: JSON.stringify({ content }),
      }),

    update: (id: string, data: Partial<QAItem>) =>
      fetchWithAuth<QAItem>(`/qa/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),

    delete: (id: string) =>
      fetchWithAuth<void>(`/qa/${id}`, { method: "DELETE" }),

    search: (query: string, classCode?: string, limit = 60) =>
      fetchWithAuth<SearchResult[]>(`/qa/search?q=${encodeURIComponent(query)}${classCode ? `&class_code=${classCode}` : ""}&limit=${limit}`),
  },

  chat: {
    list: (classCode: string, limit = 100, before?: string) =>
      fetchWithAuth<ChatMessage[]>(`/chat?class_code=${classCode}&limit=${limit}${before ? `&before=${before}` : ""}`),

    send: (classCode: string, content: string, impersonateAs?: string) =>
      fetchWithAuth<ChatMessage>("/chat", {
        method: "POST",
        body: JSON.stringify({ class_code: classCode, content, impersonate_as: impersonateAs }),
      }),

    getOnlineUsers: (classCode: string) =>
      fetchWithAuth<{ email: string; name: string; avatar?: string }[]>(`/chat/online?class_code=${classCode}`),
  },

  alerts: {
    list: (classCode: string) =>
      fetchWithAuth<ScheduleAlert[]>(`/alerts?class_code=${classCode}`),

    create: (alert: Omit<ScheduleAlert, "id" | "created_at">) =>
      fetchWithAuth<ScheduleAlert>("/alerts", {
        method: "POST",
        body: JSON.stringify(alert),
      }),

    delete: (id: string) =>
      fetchWithAuth<void>(`/alerts/${id}`, { method: "DELETE" }),

    getChanges: (classCode: string, weekStart: string) =>
      fetchWithAuth<ScheduleAlert[]>(`/alerts/changes?class_code=${classCode}&week_start=${weekStart}`),
  },

  suggestions: {
    list: (classCode?: string) =>
      fetchWithAuth<Suggestion[]>(`/suggestions${classCode ? `?class_code=${classCode}` : ""}`),

    create: (suggestion: Omit<Suggestion, "id" | "created_at" | "votes" | "status">) =>
      fetchWithAuth<Suggestion>("/suggestions", {
        method: "POST",
        body: JSON.stringify(suggestion),
      }),

    vote: (id: string) =>
      fetchWithAuth<{ votes: string[] }>(`/suggestions/${id}/vote`, {
        method: "POST",
      }),

    updateStatus: (id: string, status: Suggestion["status"]) =>
      fetchWithAuth<Suggestion>(`/suggestions/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
  },

  reports: {
    list: () =>
      fetchWithAuth<Report[]>("/reports"),

    create: (report: Omit<Report, "id" | "created_at" | "status">) =>
      fetchWithAuth<Report>("/reports", {
        method: "POST",
        body: JSON.stringify(report),
      }),

    resolve: (id: string, status: "resolved" | "dismissed") =>
      fetchWithAuth<Report>(`/reports/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
  },

  timetable: {
    get: (classCode?: string) =>
      fetchWithAuth<TimetableData>(`/rozvrhy${classCode ? `?class_code=${classCode}` : ""}`),

    exportIcs: (classCode: string, group: string) =>
      fetchWithAuth<Blob>(`/rozvrhy/ics?class_code=${classCode}&group=${group}`),
  },

  search: {
    global: (query: string, classCode?: string, kind?: string, limit = 60) =>
      fetchWithAuth<SearchResult[]>(
        `/search?q=${encodeURIComponent(query)}${classCode ? `&class_code=${classCode}` : ""}${kind ? `&kind=${kind}` : ""}&limit=${limit}`
      ),

    ocrIndex: () =>
      fetchWithAuth<{ indexed: number }>("/search/ocr-index", { method: "POST" }),
  },

  quickCapture: {
    list: () =>
      fetchWithAuth<QuickCaptureItem[]>("/quick-capture"),

    create: (item: Omit<QuickCaptureItem, "id" | "created_at" | "processed">) =>
      fetchWithAuth<QuickCaptureItem>("/quick-capture", {
        method: "POST",
        body: JSON.stringify(item),
      }),

    process: (id: string, type: "note" | "exam", subject: string) =>
      fetchWithAuth<void>(`/quick-capture/${id}/process`, {
        method: "POST",
        body: JSON.stringify({ type, subject }),
      }),

    delete: (id: string) =>
      fetchWithAuth<void>(`/quick-capture/${id}`, { method: "DELETE" }),
  },

  admin: {
    getUsers: () =>
      fetchWithAuth<User[]>("/admin/users"),

    updateUser: (email: string, data: Partial<User>) =>
      fetchWithAuth<User>(`/admin/users/${email}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),

    deleteUser: (email: string) =>
      fetchWithAuth<void>(`/admin/users/${email}`, { method: "DELETE" }),

    getStats: () =>
      fetchWithAuth<{
        users: number;
        notes: number;
        exams: number;
        qa: number;
        chat_messages: number;
        suggestions: number;
      }>("/admin/stats"),

    broadcastMessage: (classCode: string, message: string, sound?: string) =>
      fetchWithAuth<void>("/admin/broadcast", {
        method: "POST",
        body: JSON.stringify({ class_code: classCode, message, sound }),
      }),

    updateConfig: (config: Record<string, unknown>) =>
      fetchWithAuth<void>("/admin/config", {
        method: "PATCH",
        body: JSON.stringify(config),
      }),

    getConfig: () =>
      fetchWithAuth<Record<string, unknown>>("/admin/config"),
  },

  ai: {
    generate: (prompt: string, context?: string, model?: string) =>
      fetchWithAuth<{ text: string }>("/ai/generate", {
        method: "POST",
        body: JSON.stringify({ prompt, context, model }),
      }),

    cheatSheet: (noteIds: string[], subject: string) =>
      fetchWithAuth<{ text: string }>("/ai/cheatsheet", {
        method: "POST",
        body: JSON.stringify({ note_ids: noteIds, subject }),
      }),
  },
};

export async function uploadImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const session = localStorage.getItem("studyhub_session");
  const headers: HeadersInit = {};
  if (session) {
    (headers as Record<string, string>)["Authorization"] = `Bearer ${session}`;
  }

  const response = await fetch(`${API_BASE}/upload`, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    throw new Error("Upload failed");
  }

  const data = await response.json();
  return data.url;
}