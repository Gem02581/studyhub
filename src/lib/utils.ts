import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDate(date: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("cs-CZ", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...options,
  });
}

export function formatTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("cs-CZ", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "právě teď";
  if (minutes < 60) return `před ${minutes} min`;
  if (hours < 24) return `před ${hours} h`;
  if (days < 7) return `před ${days} dny`;
  return formatDate(d);
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length) + "…";
}

export function classNames(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(" ");
}

export const SUBJECT_COLORS: Record<string, string> = {
  MAT: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  FYZ: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  CJL: "bg-red-500/20 text-red-400 border-red-500/30",
  ANJ: "bg-green-500/20 text-green-400 border-green-500/30",
  TPS: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  TEV: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  CHK: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  ZAE: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  DEJ: "bg-stone-500/20 text-stone-400 border-stone-500/30",
  IKT: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  TED: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  PRA: "bg-slate-500/20 text-slate-400 border-slate-500/30",
  STR: "bg-rose-500/20 text-rose-400 border-rose-500/30",
  ELE: "bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30",
  ELT: "bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30",
  CIT: "bg-lime-500/20 text-lime-400 border-lime-500/30",
  OBN: "bg-zinc-500/20 text-zinc-400 border-zinc-500/30",
  KSB: "bg-pink-500/20 text-pink-400 border-pink-500/30",
};

export function getSubjectColor(subject: string): string {
  return SUBJECT_COLORS[subject] || "bg-gray-500/20 text-gray-400 border-gray-500/30";
}

export const CLASS_LIST = [
  "T1A", "T1B", "T2A", "T2B", "T3A", "T3B", "T4A", "T4B",
  "S1E", "S2E", "S3E", "S4E"
];

export const SUBJECT_NAMES: Record<string, string> = {
  MAT: "Matematika",
  FYZ: "Fyzika",
  CJL: "Český jazyk a literatura",
  ANJ: "Anglický jazyk",
  TPS: "Technika počítačů a sítí",
  TEV: "Technika počítačů a sítí",
  CHK: "Chemie",
  ZAE: "Základy elektrotechniky",
  DEJ: "Dějepis",
  IKT: "Informační a komunikační technologie",
  TED: "Tělesná výchova",
  PRA: "Praxe",
  STR: "Řízení technologických procesů",
  ELE: "Elektronika",
  ELT: "Elekrotechnika",
  CIT: "Číst a interpretovat texty",
  OBN: "Obnova a údržba",
  KSB: "Komunikační dovednosti",
};

export function getSubjectName(code: string): string {
  return SUBJECT_NAMES[code] || code;
}

export const ADMIN_EMAILS = [
  "palickr1@spselit.cz",
  "siftaja1@spselit.cz",
  "admin@spselit.cz"
];

export function isAdmin(email: string): boolean {
  return ADMIN_EMAILS.includes(email.toLowerCase());
}

export const NOTE_TYPES = [
  { value: "lecture", label: "Přednáška", icon: "📝" },
  { value: "exercise", label: "Cvičení", icon: "✏️" },
  { value: "lab", label: "Laboratoř", icon: "🔬" },
  { value: "summary", label: "Shrnutí", icon: "📋" },
  { value: "other", label: "Ostatní", icon: "📄" },
];

export const ALERT_KINDS = {
  suplovani: { label: "Suplování", color: "bg-blue-500/20 text-blue-400 border-blue-500/30", icon: "🔄" },
  zmena_mistnosti: { label: "Změna místnosti", color: "bg-amber-500/20 text-amber-400 border-amber-500/30", icon: "🚪" },
  odpadlo: { label: "Odpadlé", color: "bg-red-500/20 text-red-400 border-red-500/30", icon: "❌" },
  zmena_ucitele: { label: "Změna učitele", color: "bg-purple-500/20 text-purple-400 border-purple-500/30", icon: "👨‍🏫" },
} as const;

export const DAYS_CS = ["Po", "Út", "St", "Čt", "Pá"];
export const SLOTS = 9;
export const GROUPS = ["P1", "P2"];

export function getDayName(index: number): string {
  return DAYS_CS[index] || "";
}

export function getSlotTime(slot: number): string {
  const startHour = 7 + slot;
  const startMin = slot === 0 ? 55 : (slot === 1 ? 50 : (slot === 2 ? 45 : (slot === 3 ? 40 : (slot === 4 ? 35 : (slot === 5 ? 30 : (slot === 6 ? 25 : (slot === 7 ? 20 : 15))))));
  return `${startHour}:${startMin.toString().padStart(2, "0")}`;
}