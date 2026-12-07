export interface User {
  id: string;
  email: string;
  display_name: string;
  avatar_url?: string;
  bio?: string;
  class_code: string;
  role: "student" | "admin";
  created_at: string;
  updated_at: string;
  badges?: string[];
}

export interface Profile extends User {
  uploads_count?: number;
  likes_received?: number;
}

export interface Note {
  id: string;
  class_code: string;
  subject: string;
  type: "lecture" | "exercise" | "lab" | "summary" | "other";
  title: string;
  content: string;
  image_data?: string;
  images?: string[];
  ocr_text?: string;
  author_email: string;
  author_name?: string;
  author_avatar?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
  deleted_by?: string;
  likes_count?: number;
  user_liked?: boolean;
}

export interface Exam {
  id: string;
  class_code: string;
  subject: string;
  topic: string;
  exam_date: string;
  description?: string;
  author_email: string;
  author_name?: string;
  author_avatar?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
  deleted_by?: string;
}

export interface QAItem {
  id: string;
  class_code: string;
  subject: string;
  question: string;
  replies: QAReply[];
  author_email: string;
  author_name?: string;
  author_avatar?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
  deleted_by?: string;
}

export interface QAReply {
  id: string;
  content: string;
  author_email: string;
  author_name?: string;
  author_avatar?: string;
  created_at: string;
  is_admin?: boolean;
}

export interface ChatMessage {
  id: string;
  class_code: string;
  content: string;
  author_email: string;
  author_name: string;
  author_avatar?: string;
  created_at: string;
  impersonated_by?: string;
  is_broadcast?: boolean;
}

export interface ScheduleAlert {
  id: string;
  class_code: string;
  day: string;
  slot: number;
  kind: "suplovani" | "zmena_mistnosti" | "odpadlo" | "zmena_ucitele";
  info: string;
  from_subject?: string;
  to_subject?: string;
  teacher?: string;
  room?: string;
  author_email: string;
  author_name?: string;
  created_at: string;
}

export interface Suggestion {
  id: string;
  class_code?: string;
  subject?: string;
  title: string;
  description: string;
  votes: string[];
  author_email: string;
  author_name?: string;
  created_at: string;
  status: "open" | "planned" | "done" | "rejected";
}

export interface Report {
  id: string;
  kind: "note" | "exam" | "qa" | "chat" | "user";
  target_id: string;
  reporter_email: string;
  reason: string;
  status: "pending" | "resolved" | "dismissed";
  resolved_at?: string;
  resolved_by?: string;
  created_at: string;
}

export interface AccountDeletion {
  email: string;
  requested_at: string;
  due_at: string;
  requested_by: string;
  status: "pending" | "cancelled" | "completed";
  completed_at?: string;
}

export interface TimetableSlot {
  code: string;
  teacher?: string;
  room?: string;
  info?: string;
  badge?: string;
  group?: string;
}

export interface TimetableDay {
  [slot: number]: TimetableSlot | null;
}

export interface TimetableGroup {
  [day: string]: TimetableDay;
}

export interface TimetableClass {
  [group: string]: TimetableGroup;
}

export interface TimetableData {
  schedules: Record<string, TimetableClass>;
  actual?: {
    weekStart: string;
    weekLabel: string;
    schedules: Record<string, TimetableClass>;
    details: Record<string, Record<string, Record<string, (string | null)[]>>>;
    changes: Record<string, Record<string, Record<string, Record<number, ScheduleAlert>>>>;
  };
  subjectNames: Record<string, string>;
  generatedAt: string;
  partial?: { code: string; reason: string }[];
}

export interface AppState {
  notes: Note[];
  exams: Exam[];
  qa: QAItem[];
  globalChat: ChatMessage[];
  alerts: ScheduleAlert[];
  suggestions: Suggestion[];
  users: User[];
  timetable: TimetableData | null;
  subjectNames: Record<string, string>;
}

export interface AuthState {
  user: User | null;
  session: string | null;
  isLoading: boolean;
}

export type ViewType = "home" | "info" | "search" | "subject";

export type SubjectTab = "notes" | "exams" | "qa" | "ai" | "inbox";

export type AdminTab = "users" | "reports" | "alerts" | "soundboard" | "stats" | "settings";

export interface QuickCaptureItem {
  id: string;
  type: "note" | "exam" | "task";
  subject?: string;
  content: string;
  created_at: string;
  processed: boolean;
}

export interface AIContext {
  type: "subject" | "notes" | "quick";
  subject?: string;
  noteIds?: string[];
  content?: string;
}

export interface SearchResult {
  kind: "note" | "exam" | "qa";
  id: string;
  payload: Note | Exam | QAItem;
  rank: number;
}

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
  details?: unknown;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface WebSocketMessage {
  type: "chat" | "presence" | "broadcast" | "typing";
  payload: unknown;
  class_code: string;
}

export interface PresenceData {
  user_id: string;
  email: string;
  name: string;
  avatar?: string;
  online: boolean;
  last_seen?: string;
}

export interface BroadcastData {
  message: string;
  from_admin: string;
  sound?: string;
}