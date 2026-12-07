-- StudyHub D1 Database Schema
-- Run with: wrangler d1 execute studyhub --local --file=schema.sql

-- Users table (merged profiles)
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    avatar_url TEXT,
    bio TEXT,
    class_code TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_login_at TEXT,
    badges TEXT DEFAULT '[]',
    settings TEXT DEFAULT '{}'
);

-- Notes table
CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    class_code TEXT NOT NULL,
    subject TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('lecture', 'exercise', 'lab', 'summary', 'other')),
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    image_data TEXT,
    images TEXT DEFAULT '[]',
    ocr_text TEXT,
    author_email TEXT NOT NULL,
    author_name TEXT,
    author_avatar TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT,
    deleted_by TEXT,
    likes_count INTEGER DEFAULT 0
);

-- Exams table
CREATE TABLE IF NOT EXISTS exams (
    id TEXT PRIMARY KEY,
    class_code TEXT NOT NULL,
    subject TEXT NOT NULL,
    topic TEXT NOT NULL,
    exam_date TEXT NOT NULL,
    description TEXT,
    author_email TEXT NOT NULL,
    author_name TEXT,
    author_avatar TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT,
    deleted_by TEXT
);

-- Q&A table
CREATE TABLE IF NOT EXISTS qa (
    id TEXT PRIMARY KEY,
    class_code TEXT NOT NULL,
    subject TEXT NOT NULL,
    question TEXT NOT NULL,
    replies TEXT DEFAULT '[]',
    author_email TEXT NOT NULL,
    author_name TEXT,
    author_avatar TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT,
    deleted_by TEXT
);

-- Chat messages table
CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    class_code TEXT NOT NULL,
    content TEXT NOT NULL,
    author_email TEXT NOT NULL,
    author_name TEXT NOT NULL,
    author_avatar TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    impersonated_by TEXT,
    is_broadcast INTEGER DEFAULT 0
);

-- Note likes table
CREATE TABLE IF NOT EXISTS note_likes (
    note_id TEXT NOT NULL,
    user_email TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (note_id, user_email)
);

-- Schedule alerts table
CREATE TABLE IF NOT EXISTS schedule_alerts (
    id TEXT PRIMARY KEY,
    class_code TEXT NOT NULL,
    day TEXT NOT NULL,
    slot INTEGER NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('suplovani', 'zmena_mistnosti', 'odpadlo', 'zmena_ucitele')),
    info TEXT NOT NULL,
    from_subject TEXT,
    to_subject TEXT,
    teacher TEXT,
    room TEXT,
    author_email TEXT NOT NULL,
    author_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Suggestions table
CREATE TABLE IF NOT EXISTS suggestions (
    id TEXT PRIMARY KEY,
    class_code TEXT,
    subject TEXT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    votes TEXT DEFAULT '[]',
    author_email TEXT NOT NULL,
    author_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'planned', 'done', 'rejected'))
);

-- Reports table
CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('note', 'exam', 'qa', 'chat', 'user')),
    target_id TEXT NOT NULL,
    reporter_email TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved', 'dismissed')),
    resolved_at TEXT,
    resolved_by TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Account deletions table (GDPR)
CREATE TABLE IF NOT EXISTS account_deletions (
    email TEXT PRIMARY KEY,
    requested_at TEXT NOT NULL DEFAULT (datetime('now')),
    due_at TEXT NOT NULL,
    requested_by TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'cancelled', 'completed')),
    completed_at TEXT
);

-- App config table
CREATE TABLE IF NOT EXISTS app_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sessions table for JWT management
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    user_agent TEXT,
    ip_hash TEXT
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_notes_class_subject ON notes(class_code, subject);
CREATE INDEX IF NOT EXISTS idx_notes_author ON notes(author_email);
CREATE INDEX IF NOT EXISTS idx_notes_created ON notes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_deleted ON notes(deleted_at);

CREATE INDEX IF NOT EXISTS idx_exams_class_subject ON exams(class_code, subject);
CREATE INDEX IF NOT EXISTS idx_exams_date ON exams(exam_date);
CREATE INDEX IF NOT EXISTS idx_exams_author ON exams(author_email);
CREATE INDEX IF NOT EXISTS idx_exams_deleted ON exams(deleted_at);

CREATE INDEX IF NOT EXISTS idx_qa_class_subject ON qa(class_code, subject);
CREATE INDEX IF NOT EXISTS idx_qa_created ON qa(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_qa_deleted ON qa(deleted_at);

CREATE INDEX IF NOT EXISTS idx_chat_class_created ON chat_messages(class_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_author ON chat_messages(author_email);

CREATE INDEX IF NOT EXISTS idx_alerts_class ON schedule_alerts(class_code);
CREATE INDEX IF NOT EXISTS idx_alerts_day_slot ON schedule_alerts(day, slot);

CREATE INDEX IF NOT EXISTS idx_suggestions_class ON suggestions(class_code);
CREATE INDEX IF NOT EXISTS idx_suggestions_status ON suggestions(status);

CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_target ON reports(kind, target_id);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_email);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- Triggers for updated_at
CREATE TRIGGER IF NOT EXISTS update_users_timestamp
AFTER UPDATE ON users
BEGIN
    UPDATE users SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_notes_timestamp
AFTER UPDATE ON notes
BEGIN
    UPDATE notes SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_exams_timestamp
AFTER UPDATE ON exams
BEGIN
    UPDATE exams SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_qa_timestamp
AFTER UPDATE ON qa
BEGIN
    UPDATE qa SET updated_at = datetime('now') WHERE id = NEW.id;
END;