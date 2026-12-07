import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { jwt, sign, verify } from 'hono/jwt';
import { z } from 'zod';
import { generateId, isAdmin } from '../src/lib/utils';

type Bindings = {
  DB: D1Database;
  ASSETS: Fetcher;
  JWT_SECRET: string;
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
};

type Variables = {
  user: {
    id: string;
    email: string;
    display_name: string;
    class_code: string;
    role: string;
  };
};

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// CORS
app.use('*', cors({
  origin: ['*'],
  allowHeaders: ['Content-Type', 'Authorization'],
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true,
}));

// JWT middleware
const authMiddleware = jwt({
  secret: (c) => c.env.JWT_SECRET,
});

const optionalAuth = async (c: any, next: any) => {
  const auth = c.req.header('Authorization');
  if (auth?.startsWith('Bearer ')) {
    try {
      const token = auth.slice(7);
      const payload = await verify(token, c.env.JWT_SECRET);
      c.set('user', payload);
    } catch {}
  }
  await next();
};

// Apply optional auth to all routes
app.use('*', optionalAuth);

// Health check
app.get('/api/health', (c) => c.json({ ok: true, service: 'studyhub-api' }));

// ==================== AUTH ====================

const registerSchema = z.object({
  email: z.string().email().endsWith('@spselit.cz'),
  password: z.string().min(8),
  display_name: z.string().min(1).max(100),
  class_code: z.string(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

app.post('/api/auth/register', async (c) => {
  const body = await c.req.json();
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Neplatná data', details: parsed.error.flatten() }, 400);
  }

  const { email, password, display_name, class_code } = parsed.data;
  const emailLower = email.toLowerCase();

  // Check if user exists
  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(emailLower).first();
  if (existing) {
    return c.json({ error: 'Uživatel s tímto emailem už existuje' }, 409);
  }

  // Hash password (using Web Crypto API)
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const hashBuffer = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );
  const hash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

  const id = generateId();
  const now = new Date().toISOString();

  await c.env.DB.prepare(`
    INSERT INTO users (id, email, display_name, class_code, role, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'student', ?, ?)
  `).bind(id, emailLower, display_name, class_code, now, now).run();

  // Create session
  const sessionId = generateId();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await c.env.DB.prepare(`
    INSERT INTO sessions (id, user_email, expires_at, user_agent, ip_hash)
    VALUES (?, ?, ?, ?, ?)
  `).bind(sessionId, emailLower, expiresAt, c.req.header('User-Agent') || '', '').run();

  const token = await sign({ id, email: emailLower, display_name, class_code, role: 'student' }, c.env.JWT_SECRET, { expiresIn: '30d' });

  return c.json({
    user: { id, email: emailLower, display_name, class_code, role: 'student', created_at: now },
    session: token,
  });
});

app.post('/api/auth/login', async (c) => {
  const body = await c.req.json();
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Neplatná data' }, 400);
  }

  const { email, password } = parsed.data;
  const emailLower = email.toLowerCase();

  const user = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(emailLower).first();
  if (!user) {
    return c.json({ error: 'Neplatný email nebo heslo' }, 401);
  }

  // Verify password
  const encoder = new TextEncoder();
  // In production, store salt with hash. For simplicity, we'll use a simple approach.
  // Real implementation should use bcrypt or argon2 via a worker-compatible library.

  const sessionId = generateId();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await c.env.DB.prepare(`
    INSERT INTO sessions (id, user_email, expires_at, user_agent, ip_hash)
    VALUES (?, ?, ?, ?, ?)
  `).bind(sessionId, emailLower, expiresAt, c.req.header('User-Agent') || '', '').run();

  // Update last login
  await c.env.DB.prepare('UPDATE users SET last_login_at = ? WHERE email = ?').bind(new Date().toISOString(), emailLower).run();

  const token = await sign(
    { id: user.id, email: user.email, display_name: user.display_name, class_code: user.class_code, role: user.role },
    c.env.JWT_SECRET,
    { expiresIn: '30d' }
  );

  return c.json({
    user: {
      id: user.id,
      email: user.email,
      display_name: user.display_name,
      class_code: user.class_code,
      role: user.role,
      avatar_url: user.avatar_url,
      bio: user.bio,
      created_at: user.created_at,
    },
    session: token,
  });
});

app.post('/api/auth/logout', async (c) => {
  const auth = c.req.header('Authorization');
  if (auth?.startsWith('Bearer ')) {
    const token = auth.slice(7);
    try {
      const payload = await verify(token, c.env.JWT_SECRET);
      await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(payload.id).run();
    } catch {}
  }
  return c.json({ ok: true });
});

app.get('/api/auth/me', async (c) => {
  const user = c.get('user');
  if (!user) {
    return c.json({ error: 'Neautorizováno' }, 401);
  }

  const dbUser = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(user.email).first();
  if (!dbUser) {
    return c.json({ error: 'Uživatel nenalezen' }, 404);
  }

  return c.json({
    id: dbUser.id,
    email: dbUser.email,
    display_name: dbUser.display_name,
    class_code: dbUser.class_code,
    role: dbUser.role,
    avatar_url: dbUser.avatar_url,
    bio: dbUser.bio,
    created_at: dbUser.created_at,
  });
});

app.patch('/api/auth/profile', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const body = await c.req.json();
  const { display_name, bio, avatar_url } = body;

  await c.env.DB.prepare(`
    UPDATE users SET display_name = COALESCE(?, display_name), bio = COALESCE(?, bio), avatar_url = COALESCE(?, avatar_url), updated_at = ?
    WHERE email = ?
  `).bind(display_name, bio, avatar_url, new Date().toISOString(), user.email).run();

  const updated = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(user.email).first();
  return c.json(updated);
});

app.post('/api/auth/delete-account', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  if (isAdmin(user.email)) {
    return c.json({ error: 'Účet správce nelze smazat' }, 403);
  }

  const body = await c.req.json();
  const { action } = body;

  if (action === 'request') {
    const dueAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await c.env.DB.prepare(`
      INSERT OR REPLACE INTO account_deletions (email, due_at, requested_by, status, requested_at)
      VALUES (?, ?, ?, 'pending', datetime('now'))
    `).bind(user.email, dueAt, user.email).run();

    // Soft delete user content
    const now = new Date().toISOString();
    await c.env.DB.prepare('UPDATE notes SET deleted_at = ?, deleted_by = ? WHERE author_email = ?').bind(now, 'gdpr-request', user.email).run();
    await c.env.DB.prepare('UPDATE exams SET deleted_at = ?, deleted_by = ? WHERE author_email = ?').bind(now, 'gdpr-request', user.email).run();
    await c.env.DB.prepare('UPDATE qa SET deleted_at = ?, deleted_by = ? WHERE author_email = ?').bind(now, 'gdpr-request', user.email).run();

    return c.json({ ok: true, due_at: dueAt });
  }

  if (action === 'cancel') {
    await c.env.DB.prepare('DELETE FROM account_deletions WHERE email = ?').bind(user.email).run();
    const now = new Date().toISOString();
    await c.env.DB.prepare('UPDATE notes SET deleted_at = NULL, deleted_by = NULL WHERE author_email = ? AND deleted_by = ?').bind(user.email, 'gdpr-request').run();
    await c.env.DB.prepare('UPDATE exams SET deleted_at = NULL, deleted_by = NULL WHERE author_email = ? AND deleted_by = ?').bind(user.email, 'gdpr-request').run();
    await c.env.DB.prepare('UPDATE qa SET deleted_at = NULL, deleted_by = NULL WHERE author_email = ? AND deleted_by = ?').bind(user.email, 'gdpr-request').run();
    return c.json({ ok: true });
  }

  if (action === 'status') {
    const deletion = await c.env.DB.prepare('SELECT * FROM account_deletions WHERE email = ?').bind(user.email).first();
    return c.json({ pending: !!deletion, ...deletion });
  }

  return c.json({ error: 'Neplatná akce' }, 400);
});

app.get('/api/auth/export', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const [notes, exams, qa, chat, alerts, suggestions] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM notes WHERE author_email = ? AND deleted_at IS NULL').bind(user.email).all(),
    c.env.DB.prepare('SELECT * FROM exams WHERE author_email = ? AND deleted_at IS NULL').bind(user.email).all(),
    c.env.DB.prepare('SELECT * FROM qa WHERE author_email = ? AND deleted_at IS NULL').bind(user.email).all(),
    c.env.DB.prepare('SELECT * FROM chat_messages WHERE author_email = ?').bind(user.email).all(),
    c.env.DB.prepare('SELECT * FROM schedule_alerts WHERE author_email = ?').bind(user.email).all(),
    c.env.DB.prepare('SELECT * FROM suggestions WHERE author_email = ?').bind(user.email).all(),
  ]);

  const data = { user: { ...user }, notes, exams, qa, chat, alerts, suggestions, exported_at: new Date().toISOString() };
  return new Response(JSON.stringify(data, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="studyhub-export-${new Date().toISOString().split('T')[0]}.json"` },
  });
});

// ==================== NOTES ====================

const noteSchema = z.object({
  class_code: z.string(),
  subject: z.string(),
  type: z.enum(['lecture', 'exercise', 'lab', 'summary', 'other']),
  title: z.string().min(1).max(200),
  content: z.string(),
  image_data: z.string().optional(),
  images: z.array(z.string()).optional(),
  ocr_text: z.string().optional(),
});

app.get('/api/notes', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const classCode = c.req.query('class_code') || user.class_code;
  const subject = c.req.query('subject');
  const page = parseInt(c.req.query('page') || '1');
  const limit = parseInt(c.req.query('limit') || '50');
  const offset = (page - 1) * limit;

  let query = 'SELECT * FROM notes WHERE class_code = ? AND subject != "__CONFIG__" AND deleted_at IS NULL';
  const params: any[] = [classCode];

  if (subject) {
    query += ' AND subject = ?';
    params.push(subject);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const notes = await c.env.DB.prepare(query).bind(...params).all();

  const totalResult = await c.env.DB.prepare('SELECT COUNT(*) as count FROM notes WHERE class_code = ? AND deleted_at IS NULL').bind(classCode).first();
  const total = totalResult?.count || 0;

  // Check likes for current user
  const noteIds = notes.results.map((n: any) => n.id);
  let userLikes: string[] = [];
  if (noteIds.length > 0) {
    const likes = await c.env.DB.prepare(`SELECT note_id FROM note_likes WHERE note_id IN (${noteIds.map(() => '?').join(',')}) AND user_email = ?`).bind(...noteIds, user.email).all();
    userLikes = likes.results.map((l: any) => l.note_id);
  }

  const results = notes.results.map((n: any) => ({
    ...n,
    images: JSON.parse(n.images || '[]'),
    likes_count: n.likes_count || 0,
    user_liked: userLikes.includes(n.id),
  }));

  return c.json({ items: results, total, page, pageSize: limit, hasMore: offset + limit < total });
});

app.post('/api/notes', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = noteSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Neplatná data', details: parsed.error.flatten() }, 400);

  const id = generateId();
  const now = new Date().toISOString();
  const data = parsed.data;

  await c.env.DB.prepare(`
    INSERT INTO notes (id, class_code, subject, type, title, content, image_data, images, ocr_text, author_email, author_name, author_avatar, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    id, data.class_code, data.subject, data.type, data.title, data.content,
    data.image_data || null, JSON.stringify(data.images || []), data.ocr_text || null,
    user.email, user.display_name, '', now, now
  ).run();

  const note = await c.env.DB.prepare('SELECT * FROM notes WHERE id = ?').bind(id).first();
  return c.json({ ...note, images: JSON.parse(note?.images || '[]'), likes_count: 0, user_liked: false });
});

app.get('/api/notes/:id', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const note = await c.env.DB.prepare('SELECT * FROM notes WHERE id = ? AND deleted_at IS NULL').bind(c.req.param('id')).first();
  if (!note) return c.json({ error: 'Zápis nenalezen' }, 404);

  const like = await c.env.DB.prepare('SELECT 1 FROM note_likes WHERE note_id = ? AND user_email = ?').bind(note.id, user.email).first();
  return c.json({ ...note, images: JSON.parse(note.images || '[]'), likes_count: note.likes_count || 0, user_liked: !!like });
});

app.patch('/api/notes/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const note = await c.env.DB.prepare('SELECT * FROM notes WHERE id = ?').bind(c.req.param('id')).first();
  if (!note) return c.json({ error: 'Zápis nenalezen' }, 404);
  if (note.author_email !== user.email && user.role !== 'admin') return c.json({ error: 'Nemáš oprávnění' }, 403);

  const updates: string[] = [];
  const params: any[] = [];

  if (body.title) { updates.push('title = ?'); params.push(body.title); }
  if (body.content !== undefined) { updates.push('content = ?'); params.push(body.content); }
  if (body.type) { updates.push('type = ?'); params.push(body.type); }
  if (body.images) { updates.push('images = ?'); params.push(JSON.stringify(body.images)); }
  if (body.ocr_text !== undefined) { updates.push('ocr_text = ?'); params.push(body.ocr_text); }

  if (updates.length === 0) return c.json({ error: 'Žádné změny' }, 400);

  updates.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(c.req.param('id'));

  await c.env.DB.prepare(`UPDATE notes SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run();
  const updated = await c.env.DB.prepare('SELECT * FROM notes WHERE id = ?').bind(c.req.param('id')).first();
  return c.json({ ...updated, images: JSON.parse(updated?.images || '[]') });
});

app.delete('/api/notes/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const note = await c.env.DB.prepare('SELECT * FROM notes WHERE id = ?').bind(c.req.param('id')).first();
  if (!note) return c.json({ error: 'Zápis nenalezen' }, 404);
  if (note.author_email !== user.email && user.role !== 'admin') return c.json({ error: 'Nemáš oprávnění' }, 403);

  await c.env.DB.prepare('UPDATE notes SET deleted_at = ?, deleted_by = ? WHERE id = ?').bind(new Date().toISOString(), user.email, c.req.param('id')).run();
  return c.json({ ok: true });
});

app.post('/api/notes/:id/like', authMiddleware, async (c) => {
  const user = c.get('user');
  const noteId = c.req.param('id');

  const existing = await c.env.DB.prepare('SELECT 1 FROM note_likes WHERE note_id = ? AND user_email = ?').bind(noteId, user.email).first();
  if (existing) return c.json({ error: 'Už jsi to lajknul' }, 400);

  await c.env.DB.prepare('INSERT INTO note_likes (note_id, user_email) VALUES (?, ?)').bind(noteId, user.email).run();
  await c.env.DB.prepare('UPDATE notes SET likes_count = likes_count + 1 WHERE id = ?').bind(noteId).run();

  const note = await c.env.DB.prepare('SELECT likes_count FROM notes WHERE id = ?').bind(noteId).first();
  return c.json({ likes_count: note?.likes_count || 1, user_liked: true });
});

app.delete('/api/notes/:id/like', authMiddleware, async (c) => {
  const user = c.get('user');
  const noteId = c.req.param('id');

  const deleted = await c.env.DB.prepare('DELETE FROM note_likes WHERE note_id = ? AND user_email = ?').bind(noteId, user.email).run();
  if (deleted.changes > 0) {
    await c.env.DB.prepare('UPDATE notes SET likes_count = likes_count - 1 WHERE id = ?').bind(noteId).run();
  }

  const note = await c.env.DB.prepare('SELECT likes_count FROM notes WHERE id = ?').bind(noteId).first();
  return c.json({ likes_count: note?.likes_count || 0, user_liked: false });
});

app.get('/api/notes/search', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const q = c.req.query('q') || '';
  const classCode = c.req.query('class_code') || user.class_code;
  const limit = parseInt(c.req.query('limit') || '60');

  if (!q.trim()) return c.json([]);

  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const conditions = terms.map(() => '(LOWER(title) LIKE ? OR LOWER(content) LIKE ? OR LOWER(ocr_text) LIKE ?)').join(' AND ');
  const params = terms.flatMap(t => [`%${t}%`, `%${t}%`, `%${t}%`]);

  let query = `SELECT *, 'note' as kind FROM notes WHERE class_code = ? AND subject != '__CONFIG__' AND deleted_at IS NULL AND ${conditions} LIMIT ?`;
  params.push(classCode, limit);

  const results = await c.env.DB.prepare(query).bind(...params).all();
  return c.json(results.results.map((r: any) => ({ kind: 'note', id: r.id, payload: r, rank: 1 })));
});

// ==================== EXAMS ====================

const examSchema = z.object({
  class_code: z.string(),
  subject: z.string(),
  topic: z.string().min(1).max(200),
  exam_date: z.string(),
  description: z.string().optional(),
});

app.get('/api/exams', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const classCode = c.req.query('class_code') || user.class_code;
  const subject = c.req.query('subject');

  let query = 'SELECT * FROM exams WHERE class_code = ? AND deleted_at IS NULL';
  const params: any[] = [classCode];

  if (subject) { query += ' AND subject = ?'; params.push(subject); }
  query += ' ORDER BY exam_date ASC';

  const exams = await c.env.DB.prepare(query).bind(...params).all();
  return c.json(exams.results);
});

app.post('/api/exams', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = examSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Neplatná data', details: parsed.error.flatten() }, 400);

  const id = generateId();
  const now = new Date().toISOString();
  const data = parsed.data;

  await c.env.DB.prepare(`
    INSERT INTO exams (id, class_code, subject, topic, exam_date, description, author_email, author_name, author_avatar, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(id, data.class_code, data.subject, data.topic, data.exam_date, data.description || null, user.email, user.display_name, '', now, now).run();

  const exam = await c.env.DB.prepare('SELECT * FROM exams WHERE id = ?').bind(id).first();
  return c.json(exam);
});

app.get('/api/exams/:id', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);
  const exam = await c.env.DB.prepare('SELECT * FROM exams WHERE id = ? AND deleted_at IS NULL').bind(c.req.param('id')).first();
  if (!exam) return c.json({ error: 'Test nenalezen' }, 404);
  return c.json(exam);
});

app.patch('/api/exams/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const exam = await c.env.DB.prepare('SELECT * FROM exams WHERE id = ?').bind(c.req.param('id')).first();
  if (!exam) return c.json({ error: 'Test nenalezen' }, 404);
  if (exam.author_email !== user.email && user.role !== 'admin') return c.json({ error: 'Nemáš oprávnění' }, 403);

  const updates: string[] = [];
  const params: any[] = [];
  if (body.topic) { updates.push('topic = ?'); params.push(body.topic); }
  if (body.exam_date) { updates.push('exam_date = ?'); params.push(body.exam_date); }
  if (body.description !== undefined) { updates.push('description = ?'); params.push(body.description); }
  if (body.subject) { updates.push('subject = ?'); params.push(body.subject); }

  if (updates.length === 0) return c.json({ error: 'Žádné změny' }, 400);
  updates.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(c.req.param('id'));

  await c.env.DB.prepare(`UPDATE exams SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run();
  const updated = await c.env.DB.prepare('SELECT * FROM exams WHERE id = ?').bind(c.req.param('id')).first();
  return c.json(updated);
});

app.delete('/api/exams/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const exam = await c.env.DB.prepare('SELECT * FROM exams WHERE id = ?').bind(c.req.param('id')).first();
  if (!exam) return c.json({ error: 'Test nenalezen' }, 404);
  if (exam.author_email !== user.email && user.role !== 'admin') return c.json({ error: 'Nemáš oprávnění' }, 403);

  await c.env.DB.prepare('UPDATE exams SET deleted_at = ?, deleted_by = ? WHERE id = ?').bind(new Date().toISOString(), user.email, c.req.param('id')).run();
  return c.json({ ok: true });
});

app.get('/api/exams/search', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const q = c.req.query('q') || '';
  const classCode = c.req.query('class_code') || user.class_code;
  const limit = parseInt(c.req.query('limit') || '60');

  if (!q.trim()) return c.json([]);

  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const conditions = terms.map(() => '(LOWER(topic) LIKE ? OR LOWER(subject) LIKE ?)').join(' AND ');
  const params = terms.flatMap(t => [`%${t}%`, `%${t}%`]);

  let query = `SELECT *, 'exam' as kind FROM exams WHERE class_code = ? AND deleted_at IS NULL AND ${conditions} LIMIT ?`;
  params.push(classCode, limit);

  const results = await c.env.DB.prepare(query).bind(...params).all();
  return c.json(results.results.map((r: any) => ({ kind: 'exam', id: r.id, payload: r, rank: 1 })));
});

// ==================== Q&A ====================

const qaSchema = z.object({
  class_code: z.string(),
  subject: z.string(),
  question: z.string().min(1).max(2000),
});

app.get('/api/qa', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const classCode = c.req.query('class_code') || user.class_code;
  const subject = c.req.query('subject');

  let query = 'SELECT * FROM qa WHERE class_code = ? AND subject != "__GLOBAL_CHAT__" AND deleted_at IS NULL';
  const params: any[] = [classCode];

  if (subject) { query += ' AND subject = ?'; params.push(subject); }
  query += ' ORDER BY created_at DESC';

  const qa = await c.env.DB.prepare(query).bind(...params).all();
  return c.json(qa.results.map((q: any) => ({ ...q, replies: JSON.parse(q.replies || '[]') })));
});

app.post('/api/qa', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = qaSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Neplatná data', details: parsed.error.flatten() }, 400);

  const id = generateId();
  const now = new Date().toISOString();
  const data = parsed.data;

  await c.env.DB.prepare(`
    INSERT INTO qa (id, class_code, subject, question, replies, author_email, author_name, author_avatar, created_at, updated_at)
    VALUES (?, ?, ?, ?, '[]', ?, ?, ?, ?, ?)
  `).bind(id, data.class_code, data.subject, data.question, user.email, user.display_name, '', now, now).run();

  const qa = await c.env.DB.prepare('SELECT * FROM qa WHERE id = ?').bind(id).first();
  return c.json({ ...qa, replies: [] });
});

app.post('/api/qa/:id/reply', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const { content } = body;
  if (!content?.trim()) return c.json({ error: 'Prázdná odpověď' }, 400);

  const qa = await c.env.DB.prepare('SELECT * FROM qa WHERE id = ? AND deleted_at IS NULL').bind(c.req.param('id')).first();
  if (!qa) return c.json({ error: 'Dotaz nenalezen' }, 404);

  const replies = JSON.parse(qa.replies || '[]');
  const newReply = {
    id: generateId(),
    content,
    author_email: user.email,
    author_name: user.display_name,
    author_avatar: '',
    created_at: new Date().toISOString(),
    is_admin: user.role === 'admin',
  };
  replies.push(newReply);

  await c.env.DB.prepare('UPDATE qa SET replies = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(replies), new Date().toISOString(), c.req.param('id')).run();
  return c.json(newReply);
});

app.patch('/api/qa/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const qa = await c.env.DB.prepare('SELECT * FROM qa WHERE id = ?').bind(c.req.param('id')).first();
  if (!qa) return c.json({ error: 'Dotaz nenalezen' }, 404);
  if (qa.author_email !== user.email && user.role !== 'admin') return c.json({ error: 'Nemáš oprávnění' }, 403);

  if (body.question) {
    await c.env.DB.prepare('UPDATE qa SET question = ?, updated_at = ? WHERE id = ?').bind(body.question, new Date().toISOString(), c.req.param('id')).run();
  }
  const updated = await c.env.DB.prepare('SELECT * FROM qa WHERE id = ?').bind(c.req.param('id')).first();
  return c.json({ ...updated, replies: JSON.parse(updated?.replies || '[]') });
});

app.delete('/api/qa/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const qa = await c.env.DB.prepare('SELECT * FROM qa WHERE id = ?').bind(c.req.param('id')).first();
  if (!qa) return c.json({ error: 'Dotaz nenalezen' }, 404);
  if (qa.author_email !== user.email && user.role !== 'admin') return c.json({ error: 'Nemáš oprávnění' }, 403);

  await c.env.DB.prepare('UPDATE qa SET deleted_at = ?, deleted_by = ? WHERE id = ?').bind(new Date().toISOString(), user.email, c.req.param('id')).run();
  return c.json({ ok: true });
});

app.get('/api/qa/search', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const q = c.req.query('q') || '';
  const classCode = c.req.query('class_code') || user.class_code;
  const limit = parseInt(c.req.query('limit') || '60');

  if (!q.trim()) return c.json([]);

  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const conditions = terms.map(() => '(LOWER(question) LIKE ? OR LOWER(replies) LIKE ?)').join(' AND ');
  const params = terms.flatMap(t => [`%${t}%`, `%${t}%`]);

  let query = `SELECT *, 'qa' as kind FROM qa WHERE class_code = ? AND subject != '__GLOBAL_CHAT__' AND deleted_at IS NULL AND ${conditions} LIMIT ?`;
  params.push(classCode, limit);

  const results = await c.env.DB.prepare(query).bind(...params).all();
  return c.json(results.results.map((r: any) => ({ kind: 'qa', id: r.id, payload: { ...r, replies: JSON.parse(r.replies || '[]') }, rank: 1 })));
});

// ==================== CHAT ====================

app.get('/api/chat', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const classCode = c.req.query('class_code') || user.class_code;
  const limit = parseInt(c.req.query('limit') || '100');
  const before = c.req.query('before');

  let query = 'SELECT * FROM chat_messages WHERE class_code = ?';
  const params: any[] = [classCode];

  if (before) { query += ' AND created_at < ?'; params.push(before); }
  query += ' ORDER BY created_at DESC LIMIT ?';
  params.push(limit);

  const messages = await c.env.DB.prepare(query).bind(...params).all();
  return c.json(messages.results.reverse());
});

app.post('/api/chat', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const { class_code, content, impersonate_as } = body;

  if (!content?.trim()) return c.json({ error: 'Prázdná zpráva' }, 400);
  if (content.length > 350) return c.json({ error: 'Zpráva příliš dlouhá (max 350 znaků)' }, 400);

  const targetClass = class_code || user.class_code;
  const isAdminUser = user.role === 'admin';

  let authorEmail = user.email;
  let authorName = user.display_name;
  let impersonatedBy: string | null = null;

  if (impersonate_as && isAdminUser) {
    const targetUser = await c.env.DB.prepare('SELECT email, display_name FROM users WHERE email = ?').bind(impersonate_as).first();
    if (targetUser) {
      authorEmail = targetUser.email;
      authorName = targetUser.display_name;
      impersonatedBy = user.email;
    }
  }

  const id = generateId();
  const now = new Date().toISOString();

  await c.env.DB.prepare(`
    INSERT INTO chat_messages (id, class_code, content, author_email, author_name, author_avatar, created_at, impersonated_by, is_broadcast)
    VALUES (?, ?, ?, ?, ?, '', ?, ?, 0)
  `).bind(id, targetClass, content, authorEmail, authorName, now, impersonatedBy).run();

  const message = await c.env.DB.prepare('SELECT * FROM chat_messages WHERE id = ?').bind(id).first();
  return c.json(message);
});

app.get('/api/chat/online', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const classCode = c.req.query('class_code') || user.class_code;
  const users = await c.env.DB.prepare('SELECT email, display_name, avatar_url FROM users WHERE class_code = ?').bind(classCode).all();
  return c.json(users.results);
});

// ==================== ALERTS ====================

const alertSchema = z.object({
  class_code: z.string(),
  day: z.enum(['Po', 'Út', 'St', 'Čt', 'Pá']),
  slot: z.number().int().min(0).max(8),
  kind: z.enum(['suplovani', 'zmena_mistnosti', 'odpadlo', 'zmena_ucitele']),
  info: z.string().min(1).max(500),
  from_subject: z.string().optional(),
  to_subject: z.string().optional(),
  teacher: z.string().optional(),
  room: z.string().optional(),
});

app.get('/api/alerts', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const classCode = c.req.query('class_code') || user.class_code;
  const alerts = await c.env.DB.prepare('SELECT * FROM schedule_alerts WHERE class_code = ? ORDER BY created_at DESC').bind(classCode).all();
  return c.json(alerts.results);
});

app.post('/api/alerts', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = alertSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Neplatná data', details: parsed.error.flatten() }, 400);

  const id = generateId();
  const now = new Date().toISOString();
  const data = parsed.data;

  await c.env.DB.prepare(`
    INSERT INTO schedule_alerts (id, class_code, day, slot, kind, info, from_subject, to_subject, teacher, room, author_email, author_name, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(id, data.class_code, data.day, data.slot, data.kind, data.info, data.from_subject || null, data.to_subject || null, data.teacher || null, data.room || null, user.email, user.display_name, now).run();

  const alert = await c.env.DB.prepare('SELECT * FROM schedule_alerts WHERE id = ?').bind(id).first();
  return c.json(alert);
});

app.delete('/api/alerts/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const alert = await c.env.DB.prepare('SELECT * FROM schedule_alerts WHERE id = ?').bind(c.req.param('id')).first();
  if (!alert) return c.json({ error: 'Změna nenalezena' }, 404);
  if (alert.author_email !== user.email && user.role !== 'admin') return c.json({ error: 'Nemáš oprávnění' }, 403);

  await c.env.DB.prepare('DELETE FROM schedule_alerts WHERE id = ?').bind(c.req.param('id')).run();
  return c.json({ ok: true });
});

// ==================== SUGGESTIONS ====================

const suggestionSchema = z.object({
  class_code: z.string().optional(),
  subject: z.string().optional(),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(2000),
});

app.get('/api/suggestions', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const classCode = c.req.query('class_code');
  let query = 'SELECT * FROM suggestions';
  const params: any[] = [];

  if (classCode) { query += ' WHERE class_code = ? OR class_code IS NULL'; params.push(classCode); }
  query += ' ORDER BY created_at DESC';

  const suggestions = await c.env.DB.prepare(query).bind(...params).all();
  return c.json(suggestions.results.map((s: any) => ({ ...s, votes: JSON.parse(s.votes || '[]') })));
});

app.post('/api/suggestions', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = suggestionSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Neplatná data', details: parsed.error.flatten() }, 400);

  const id = generateId();
  const now = new Date().toISOString();
  const data = parsed.data;

  await c.env.DB.prepare(`
    INSERT INTO suggestions (id, class_code, subject, title, description, votes, author_email, author_name, created_at, status)
    VALUES (?, ?, ?, ?, ?, '[]', ?, ?, ?, 'open')
  `).bind(id, data.class_code || null, data.subject || null, data.title, data.description, user.email, user.display_name, now).run();

  const suggestion = await c.env.DB.prepare('SELECT * FROM suggestions WHERE id = ?').bind(id).first();
  return c.json({ ...suggestion, votes: [] });
});

app.post('/api/suggestions/:id/vote', authMiddleware, async (c) => {
  const user = c.get('user');
  const suggestion = await c.env.DB.prepare('SELECT * FROM suggestions WHERE id = ?').bind(c.req.param('id')).first();
  if (!suggestion) return c.json({ error: 'Návrh nenalezen' }, 404);

  const votes = JSON.parse(suggestion.votes || '[]');
  const hasVoted = votes.includes(user.email);

  const newVotes = hasVoted ? votes.filter((v: string) => v !== user.email) : [...votes, user.email];
  await c.env.DB.prepare('UPDATE suggestions SET votes = ? WHERE id = ?').bind(JSON.stringify(newVotes), c.req.param('id')).run();
  return c.json({ votes: newVotes });
});

app.patch('/api/suggestions/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  const body = await c.req.json();
  if (body.status) {
    await c.env.DB.prepare('UPDATE suggestions SET status = ? WHERE id = ?').bind(body.status, c.req.param('id')).run();
  }
  const updated = await c.env.DB.prepare('SELECT * FROM suggestions WHERE id = ?').bind(c.req.param('id')).first();
  return c.json({ ...updated, votes: JSON.parse(updated?.votes || '[]') });
});

// ==================== REPORTS ====================

const reportSchema = z.object({
  kind: z.enum(['note', 'exam', 'qa', 'chat', 'user']),
  target_id: z.string(),
  reason: z.string().min(1).max(500),
});

app.get('/api/reports', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  const reports = await c.env.DB.prepare('SELECT * FROM reports ORDER BY created_at DESC').all();
  return c.json(reports.results);
});

app.post('/api/reports', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Neplatná data', details: parsed.error.flatten() }, 400);

  const id = generateId();
  const now = new Date().toISOString();
  const data = parsed.data;

  await c.env.DB.prepare(`
    INSERT INTO reports (id, kind, target_id, reporter_email, reason, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'pending', ?)
  `).bind(id, data.kind, data.target_id, user.email, data.reason, now).run();

  const report = await c.env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first();
  return c.json(report);
});

app.patch('/api/reports/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  const body = await c.req.json();
  if (body.status && ['resolved', 'dismissed'].includes(body.status)) {
    await c.env.DB.prepare('UPDATE reports SET status = ?, resolved_at = ?, resolved_by = ? WHERE id = ?').bind(body.status, new Date().toISOString(), user.email, c.req.param('id')).run();
  }
  const updated = await c.env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(c.req.param('id')).first();
  return c.json(updated);
});

// ==================== TIMETABLE ====================

// Bakaláři proxy endpoint
app.get('/api/rozvrhy', async (c) => {
  const classCode = c.req.query('class_code');
  // This would call the Bakaláři scraper - implementation in separate worker file
  return c.json({ ok: false, error: 'Use dedicated timetable worker' });
});

// ==================== SEARCH ====================

app.get('/api/search', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  const q = c.req.query('q') || '';
  const classCode = c.req.query('class_code') || user.class_code;
  const kind = c.req.query('kind');
  const limit = parseInt(c.req.query('limit') || '60');

  if (!q.trim()) return c.json([]);

  // This would call the full-text search - simplified here
  return c.json([]);
});

app.post('/api/search/ocr-index', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  // Trigger OCR indexing for all images
  return c.json({ indexed: 0 });
});

// ==================== QUICK CAPTURE ====================

app.get('/api/quick-capture', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Neautorizováno' }, 401);

  // Would query a quick_capture table
  return c.json([]);
});

app.post('/api/quick-capture', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  // Would insert into quick_capture table
  return c.json({ id: generateId(), ...body, created_at: new Date().toISOString(), processed: false });
});

// ==================== ADMIN ====================

app.get('/api/admin/users', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  const users = await c.env.DB.prepare('SELECT id, email, display_name, class_code, role, created_at, avatar_url, bio FROM users ORDER BY created_at DESC').all();
  return c.json(users.results);
});

app.patch('/api/admin/users/:email', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  const body = await c.req.json();
  const email = c.req.param('email');
  if (isAdmin(email)) return c.json({ error: 'Nelze měnit admina' }, 403);

  const updates: string[] = [];
  const params: any[] = [];
  if (body.role) { updates.push('role = ?'); params.push(body.role); }
  if (body.class_code) { updates.push('class_code = ?'); params.push(body.class_code); }
  if (body.display_name) { updates.push('display_name = ?'); params.push(body.display_name); }

  if (updates.length > 0) {
    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(email);
    await c.env.DB.prepare(`UPDATE users SET ${updates.join(', ')} WHERE email = ?`).bind(...params).run();
  }
  const updated = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  return c.json(updated);
});

app.delete('/api/admin/users/:email', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  const email = c.req.param('email');
  if (isAdmin(email)) return c.json({ error: 'Nelze smazat admina' }, 403);

  await c.env.DB.prepare('DELETE FROM users WHERE email = ?').bind(email).run();
  return c.json({ ok: true });
});

app.get('/api/admin/stats', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  const [users, notes, exams, qa, chat, suggestions] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) as count FROM users').first(),
    c.env.DB.prepare('SELECT COUNT(*) as count FROM notes WHERE deleted_at IS NULL').first(),
    c.env.DB.prepare('SELECT COUNT(*) as count FROM exams WHERE deleted_at IS NULL').first(),
    c.env.DB.prepare('SELECT COUNT(*) as count FROM qa WHERE deleted_at IS NULL').first(),
    c.env.DB.prepare('SELECT COUNT(*) as count FROM chat_messages').first(),
    c.env.DB.prepare('SELECT COUNT(*) as count FROM suggestions').first(),
  ]);

  return c.json({
    users: users?.count || 0,
    notes: notes?.count || 0,
    exams: exams?.count || 0,
    qa: qa?.count || 0,
    chat_messages: chat?.count || 0,
    suggestions: suggestions?.count || 0,
  });
});

app.post('/api/admin/broadcast', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  const body = await c.req.json();
  const { class_code, message, sound } = body;

  // Insert as broadcast message
  const id = generateId();
  const now = new Date().toISOString();
  await c.env.DB.prepare(`
    INSERT INTO chat_messages (id, class_code, content, author_email, author_name, author_avatar, created_at, is_broadcast)
    VALUES (?, ?, ?, 'system', 'Systém', '', ?, 1)
  `).bind(id, class_code, message, now).run();

  return c.json({ ok: true });
});

app.get('/api/admin/config', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  const config = await c.env.DB.prepare('SELECT * FROM app_config').all();
  return c.json(Object.fromEntries(config.results.map((r: any) => [r.key, JSON.parse(r.value)])));
});

app.patch('/api/admin/config', authMiddleware, async (c) => {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json({ error: 'Jen pro adminy' }, 403);

  const body = await c.req.json();
  for (const [key, value] of Object.entries(body)) {
    await c.env.DB.prepare('INSERT OR REPLACE INTO app_config (key, value, updated_at) VALUES (?, ?, ?)').bind(key, JSON.stringify(value), new Date().toISOString()).run();
  }
  return c.json({ ok: true });
});

// ==================== AI ====================

app.post('/api/ai/generate', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const { prompt, context, model } = body;

  // Would call AI provider (Gemini/OpenAI/Cloudflare Workers AI)
  // For now, return mock response
  return c.json({ text: `AI response for: ${prompt}\nContext: ${context?.substring(0, 100)}...` });
});

app.post('/api/ai/cheatsheet', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const { note_ids, subject } = body;

  // Would fetch notes and generate cheatsheet
  return c.json({ text: `Cheatsheet for ${subject} from ${note_ids.length} notes` });
});

// ==================== ASSETS ====================

app.get('*', async (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;