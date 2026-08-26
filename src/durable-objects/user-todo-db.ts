import { DurableObject } from "cloudflare:workers";
import { fail } from "../lib/errors";
import { buildReminderEmail, sendGmailRaw } from "../lib/gmail";
import { getGoogleAccessToken } from "../lib/google-tokens";
import {
	addDaysYmd,
	dueYmdFromEndAt,
	taipeiNineAmUtcMs,
	taipeiYmd,
} from "../lib/timezone";
import type {
	Category,
	CreateTodoInput,
	Reminder,
	TodoItem,
	UpdateTodoInput,
} from "../lib/types";

type CategoryRow = {
	id: string;
	name: string;
	slug: string;
	is_system: number;
	position: number;
};

type TodoRow = {
	id: string;
	parent_id: string | null;
	category_id: string;
	title: string;
	content_md: string;
	start_at: string | null;
	end_at: string | null;
	completed_at: string | null;
	completion_note: string | null;
	created_at: string;
	updated_at: string;
};

type ReminderRow = {
	id: string;
	todo_id: string;
	kind: "day_before" | "due_day";
	fire_date: string;
	email_sent_at: string | null;
	popup_acked_at: string | null;
	todo_title?: string;
};

const SYSTEM_CATEGORIES: Array<{
	id: string;
	name: string;
	slug: string;
	position: number;
}> = [
	{ id: "sys-planning", name: "規劃中", slug: "planning", position: 0 },
	{ id: "sys-in-progress", name: "進行中", slug: "in_progress", position: 1 },
	{ id: "sys-paused", name: "暫停", slug: "paused", position: 2 },
	{ id: "sys-completed", name: "已完成", slug: "completed", position: 1000 },
];

function mapCategory(row: CategoryRow): Category {
	return {
		id: row.id,
		name: row.name,
		slug: row.slug,
		isSystem: row.is_system === 1,
		position: row.position,
	};
}

function mapTodo(row: TodoRow): TodoItem {
	return {
		id: row.id,
		parentId: row.parent_id,
		categoryId: row.category_id,
		title: row.title,
		contentMd: row.content_md,
		startAt: row.start_at,
		endAt: row.end_at,
		completedAt: row.completed_at,
		completionNote: row.completion_note,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

function mapReminder(row: ReminderRow): Reminder {
	return {
		id: row.id,
		todoId: row.todo_id,
		todoTitle: row.todo_title ?? "",
		kind: row.kind,
		fireDate: row.fire_date,
		emailSentAt: row.email_sent_at,
		popupAckedAt: row.popup_acked_at,
	};
}

export class UserTodoDB extends DurableObject<Env> {
	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		ctx.blockConcurrencyWhile(async () => {
			this.migrate();
		});
	}

	private migrate(): void {
		this.ctx.storage.sql.exec(`
			CREATE TABLE IF NOT EXISTS _sql_schema_migrations (
				id INTEGER PRIMARY KEY,
				applied_at TEXT NOT NULL
			)
		`);

		const version = this.ctx.storage.sql
			.exec<{ version: number }>(
				"SELECT COALESCE(MAX(id), 0) as version FROM _sql_schema_migrations",
			)
			.one().version;

		if (version < 1) {
			this.ctx.storage.sql.exec(`
				CREATE TABLE IF NOT EXISTS categories (
					id TEXT PRIMARY KEY,
					name TEXT NOT NULL,
					slug TEXT NOT NULL UNIQUE,
					is_system INTEGER NOT NULL DEFAULT 0,
					position INTEGER NOT NULL
				)
			`);
			this.ctx.storage.sql.exec(`
				CREATE TABLE IF NOT EXISTS todos (
					id TEXT PRIMARY KEY,
					parent_id TEXT,
					category_id TEXT NOT NULL,
					title TEXT NOT NULL,
					content_md TEXT NOT NULL DEFAULT '',
					start_at TEXT,
					end_at TEXT,
					completed_at TEXT,
					completion_note TEXT,
					created_at TEXT NOT NULL,
					updated_at TEXT NOT NULL
				)
			`);
			this.ctx.storage.sql.exec(`
				CREATE TABLE IF NOT EXISTS reminders (
					id TEXT PRIMARY KEY,
					todo_id TEXT NOT NULL,
					kind TEXT NOT NULL,
					fire_date TEXT NOT NULL,
					email_sent_at TEXT,
					popup_acked_at TEXT,
					UNIQUE (todo_id, kind)
				)
			`);
			this.ctx.storage.sql.exec(`
				CREATE TABLE IF NOT EXISTS meta (
					key TEXT PRIMARY KEY,
					value TEXT NOT NULL
				)
			`);
			this.ctx.storage.sql.exec(
				"CREATE INDEX IF NOT EXISTS idx_todos_parent ON todos(parent_id)",
			);
			this.ctx.storage.sql.exec(
				"CREATE INDEX IF NOT EXISTS idx_todos_category ON todos(category_id)",
			);
			this.ctx.storage.sql.exec(
				"INSERT INTO _sql_schema_migrations (id, applied_at) VALUES (1, datetime('now'))",
			);

			for (const category of SYSTEM_CATEGORIES) {
				this.ctx.storage.sql.exec(
					`INSERT OR IGNORE INTO categories (id, name, slug, is_system, position)
					 VALUES (?, ?, ?, 1, ?)`,
					category.id,
					category.name,
					category.slug,
					category.position,
				);
			}
		}
	}

	private userId(): string {
		return this.ctx.id.name ?? "unknown-user";
	}

	private now(): string {
		return new Date().toISOString();
	}

	private getMeta(key: string): string | null {
		const row = this.ctx.storage.sql
			.exec<{ value: string }>("SELECT value FROM meta WHERE key = ?", key)
			.toArray()[0];
		return row?.value ?? null;
	}

	private setMeta(key: string, value: string): void {
		this.ctx.storage.sql.exec(
			`INSERT INTO meta (key, value) VALUES (?, ?)
			 ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
			key,
			value,
		);
	}

	private categoryById(id: string): CategoryRow | null {
		return (
			this.ctx.storage.sql
				.exec<CategoryRow>("SELECT * FROM categories WHERE id = ?", id)
				.toArray()[0] ?? null
		);
	}

	private categoryBySlug(slug: string): CategoryRow | null {
		return (
			this.ctx.storage.sql
				.exec<CategoryRow>("SELECT * FROM categories WHERE slug = ?", slug)
				.toArray()[0] ?? null
		);
	}

	private todoById(id: string): TodoRow | null {
		return (
			this.ctx.storage.sql
				.exec<TodoRow>("SELECT * FROM todos WHERE id = ?", id)
				.toArray()[0] ?? null
		);
	}

	async ensureReady(profile: { email: string; name: string }): Promise<void> {
		this.setMeta("email", profile.email);
		this.setMeta("name", profile.name);
	}

	async listCategories(): Promise<Category[]> {
		const rows = this.ctx.storage.sql
			.exec<CategoryRow>(
				"SELECT * FROM categories ORDER BY position ASC, name ASC",
			)
			.toArray();
		return rows.map(mapCategory);
	}

	async createCategory(name: string): Promise<Category> {
		const trimmed = name.trim();
		if (!trimmed) {
			fail(400, "invalid_name", "分類名稱不可空白");
		}

		const existing = this.ctx.storage.sql
			.exec<{ id: string }>(
				"SELECT id FROM categories WHERE name = ?",
				trimmed,
			)
			.toArray()[0];
		if (existing) {
			fail(409, "duplicate_category", "分類名稱已存在");
		}

		const maxRow = this.ctx.storage.sql
			.exec<{ max_pos: number }>(
				"SELECT COALESCE(MAX(position), 2) as max_pos FROM categories WHERE slug != 'completed'",
			)
			.one();
		const id = crypto.randomUUID();
		const slug = `custom-${id.slice(0, 8)}`;
		this.ctx.storage.sql.exec(
			`INSERT INTO categories (id, name, slug, is_system, position)
			 VALUES (?, ?, ?, 0, ?)`,
			id,
			trimmed,
			slug,
			Math.min(maxRow.max_pos + 1, 999),
		);
		const row = this.categoryById(id);
		if (!row) {
			fail(500, "create_failed", "無法建立分類");
		}
		return mapCategory(row);
	}

	async updateCategory(id: string, name: string): Promise<Category> {
		const row = this.categoryById(id);
		if (!row) {
			fail(404, "not_found", "找不到分類");
		}
		const trimmed = name.trim();
		if (!trimmed) {
			fail(400, "invalid_name", "分類名稱不可空白");
		}
		this.ctx.storage.sql.exec(
			"UPDATE categories SET name = ? WHERE id = ?",
			trimmed,
			id,
		);
		const updated = this.categoryById(id);
		if (!updated) {
			fail(404, "not_found", "找不到分類");
		}
		return mapCategory(updated);
	}

	async deleteCategory(id: string): Promise<void> {
		const row = this.categoryById(id);
		if (!row) {
			fail(404, "not_found", "找不到分類");
		}
		if (row.is_system === 1) {
			fail(409, "system_category", "系統分類不可刪除");
		}
		const planning = this.categoryBySlug("planning");
		if (!planning) {
			fail(500, "missing_planning", "缺少預設分類");
		}
		this.ctx.storage.sql.exec(
			"UPDATE todos SET category_id = ? WHERE category_id = ?",
			planning.id,
			id,
		);
		this.ctx.storage.sql.exec("DELETE FROM categories WHERE id = ?", id);
	}

	async listTodos(filter?: { categoryId?: string }): Promise<TodoItem[]> {
		const rows = filter?.categoryId
			? this.ctx.storage.sql
					.exec<TodoRow>(
						"SELECT * FROM todos WHERE category_id = ? ORDER BY created_at DESC",
						filter.categoryId,
					)
					.toArray()
			: this.ctx.storage.sql
					.exec<TodoRow>("SELECT * FROM todos ORDER BY created_at DESC")
					.toArray();
		return rows.map(mapTodo);
	}

	async getTodo(id: string): Promise<TodoItem> {
		const row = this.todoById(id);
		if (!row) {
			fail(404, "not_found", "找不到待辦");
		}
		return mapTodo(row);
	}

	async listChildren(parentId: string): Promise<TodoItem[]> {
		return this.ctx.storage.sql
			.exec<TodoRow>(
				"SELECT * FROM todos WHERE parent_id = ? ORDER BY created_at DESC",
				parentId,
			)
			.toArray()
			.map(mapTodo);
	}

	async createTodo(input: CreateTodoInput): Promise<TodoItem> {
		const title = input.title.trim();
		if (!title) {
			fail(400, "invalid_title", "標題不可空白");
		}

		let categoryId = input.categoryId;
		let parentId = input.parentId ?? null;
		if (parentId) {
			const parent = this.todoById(parentId);
			if (!parent) {
				fail(404, "parent_not_found", "找不到父項目");
			}
			categoryId = categoryId || parent.category_id;
		}
		if (!categoryId) {
			categoryId = this.categoryBySlug("planning")?.id;
		}
		if (!categoryId || !this.categoryById(categoryId)) {
			fail(400, "invalid_category", "分類不存在");
		}

		const id = crypto.randomUUID();
		const now = this.now();
		this.ctx.storage.sql.exec(
			`INSERT INTO todos (
				id, parent_id, category_id, title, content_md, start_at, end_at,
				completed_at, completion_note, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
			id,
			parentId,
			categoryId,
			title,
			input.contentMd ?? "",
			input.startAt ?? null,
			input.endAt ?? null,
			now,
			now,
		);
		await this.scheduleNextAlarm();
		return this.getTodo(id);
	}

	async updateTodo(id: string, patch: UpdateTodoInput): Promise<TodoItem> {
		const current = this.todoById(id);
		if (!current) {
			fail(404, "not_found", "找不到待辦");
		}

		let categoryId = patch.categoryId ?? current.category_id;
		let completedAt = current.completed_at;
		let completionNote = current.completion_note;
		const completedCategory = this.categoryBySlug("completed");
		if (!completedCategory) {
			fail(500, "missing_completed", "缺少已完成分類");
		}

		const completing =
			patch.completed === true ||
			(patch.categoryId === completedCategory.id &&
				current.category_id !== completedCategory.id);

		if (completing) {
			const note = patch.completionNote?.trim();
			if (!note) {
				fail(400, "completion_note_required", "完成時必須填寫完成註解");
			}
			categoryId = completedCategory.id;
			completedAt = this.now();
			completionNote = note;
		} else if (patch.categoryId && patch.categoryId !== completedCategory.id) {
			if (!this.categoryById(patch.categoryId)) {
				fail(400, "invalid_category", "分類不存在");
			}
			categoryId = patch.categoryId;
			if (current.category_id === completedCategory.id) {
				completedAt = null;
				completionNote = null;
			}
		}

		const title = patch.title?.trim() || current.title;
		const contentMd = patch.contentMd ?? current.content_md;
		const startAt =
			patch.startAt === undefined ? current.start_at : patch.startAt;
		const endAt = patch.endAt === undefined ? current.end_at : patch.endAt;

		this.ctx.storage.sql.exec(
			`UPDATE todos SET
				title = ?, category_id = ?, content_md = ?, start_at = ?, end_at = ?,
				completed_at = ?, completion_note = ?, updated_at = ?
			 WHERE id = ?`,
			title,
			categoryId,
			contentMd,
			startAt,
			endAt,
			completedAt,
			completionNote,
			this.now(),
			id,
		);
		await this.scheduleNextAlarm();
		return this.getTodo(id);
	}

	async appendMarkdown(id: string, snippet: string): Promise<TodoItem> {
		const current = this.todoById(id);
		if (!current) {
			fail(404, "not_found", "找不到待辦");
		}
		const next = `${current.content_md.trimEnd()}\n\n${snippet}\n`;
		this.ctx.storage.sql.exec(
			"UPDATE todos SET content_md = ?, updated_at = ? WHERE id = ?",
			next,
			this.now(),
			id,
		);
		return this.getTodo(id);
	}

	async deleteTodo(id: string): Promise<void> {
		const current = this.todoById(id);
		if (!current) {
			fail(404, "not_found", "找不到待辦");
		}
		const children = this.ctx.storage.sql
			.exec<{ id: string }>("SELECT id FROM todos WHERE parent_id = ?", id)
			.toArray();
		for (const child of children) {
			await this.deleteTodo(child.id);
		}
		this.ctx.storage.sql.exec("DELETE FROM reminders WHERE todo_id = ?", id);
		this.ctx.storage.sql.exec("DELETE FROM todos WHERE id = ?", id);
		await this.scheduleNextAlarm();
	}

	async pendingReminders(): Promise<Reminder[]> {
		const today = taipeiYmd();
		return this.ctx.storage.sql
			.exec<ReminderRow>(
				`SELECT r.*, t.title AS todo_title
				 FROM reminders r
				 JOIN todos t ON t.id = r.todo_id
				 WHERE r.popup_acked_at IS NULL AND r.fire_date <= ?
				 ORDER BY r.fire_date ASC`,
				today,
			)
			.toArray()
			.map(mapReminder);
	}

	async ackReminder(id: string): Promise<void> {
		const row = this.ctx.storage.sql
			.exec<{ id: string }>("SELECT id FROM reminders WHERE id = ?", id)
			.toArray()[0];
		if (!row) {
			fail(404, "not_found", "找不到提醒");
		}
		this.ctx.storage.sql.exec(
			"UPDATE reminders SET popup_acked_at = ? WHERE id = ?",
			this.now(),
			id,
		);
	}

	async processDueReminders(): Promise<number> {
		const today = taipeiYmd();
		const openTodos = this.ctx.storage.sql
			.exec<TodoRow>(
				"SELECT * FROM todos WHERE completed_at IS NULL AND end_at IS NOT NULL",
			)
			.toArray();

		for (const todo of openTodos) {
			if (!todo.end_at) {
				continue;
			}
			const due = dueYmdFromEndAt(todo.end_at);
			const dayBefore = addDaysYmd(due, -1);
			if (today >= dayBefore) {
				this.ensureReminder(todo.id, "day_before", dayBefore);
			}
			if (today >= due) {
				this.ensureReminder(todo.id, "due_day", due);
			}
		}

		const pending = this.ctx.storage.sql
			.exec<ReminderRow>(
				`SELECT r.*, t.title AS todo_title
				 FROM reminders r
				 JOIN todos t ON t.id = r.todo_id
				 WHERE r.email_sent_at IS NULL AND r.fire_date <= ?`,
				today,
			)
			.toArray();

		let sent = 0;
		for (const reminder of pending) {
			const emailed = await this.emailReminder(reminder);
			if (emailed) {
				this.ctx.storage.sql.exec(
					"UPDATE reminders SET email_sent_at = ? WHERE id = ?",
					this.now(),
					reminder.id,
				);
				sent += 1;
			}
		}

		await this.scheduleNextAlarm();
		return sent;
	}

	async scheduleNextAlarm(): Promise<void> {
		const openTodos = this.ctx.storage.sql
			.exec<TodoRow>(
				"SELECT * FROM todos WHERE completed_at IS NULL AND end_at IS NOT NULL",
			)
			.toArray();
		const now = Date.now();
		let next: number | null = null;

		for (const todo of openTodos) {
			if (!todo.end_at) {
				continue;
			}
			const due = dueYmdFromEndAt(todo.end_at);
			const candidates: Array<{ kind: "day_before" | "due_day"; date: string }> =
				[
					{ kind: "day_before", date: addDaysYmd(due, -1) },
					{ kind: "due_day", date: due },
				];
			for (const candidate of candidates) {
				const existing = this.ctx.storage.sql
					.exec<{ email_sent_at: string | null }>(
						"SELECT email_sent_at FROM reminders WHERE todo_id = ? AND kind = ?",
						todo.id,
						candidate.kind,
					)
					.toArray()[0];
				if (existing?.email_sent_at) {
					continue;
				}
				const fireAt = taipeiNineAmUtcMs(candidate.date);
				const when = fireAt <= now ? now + 1000 : fireAt;
				if (next === null || when < next) {
					next = when;
				}
			}
		}

		if (next === null) {
			await this.ctx.storage.deleteAlarm();
			return;
		}
		await this.ctx.storage.setAlarm(next);
	}

	async alarm(): Promise<void> {
		await this.processDueReminders();
	}

	private ensureReminder(
		todoId: string,
		kind: "day_before" | "due_day",
		fireDate: string,
	): void {
		this.ctx.storage.sql.exec(
			`INSERT OR IGNORE INTO reminders (id, todo_id, kind, fire_date, email_sent_at, popup_acked_at)
			 VALUES (?, ?, ?, ?, NULL, NULL)`,
			crypto.randomUUID(),
			todoId,
			kind,
			fireDate,
		);
	}

	private async emailReminder(reminder: ReminderRow): Promise<boolean> {
		const to = this.getMeta("email");
		if (!to) {
			return false;
		}
		const todo = this.todoById(reminder.todo_id);
		if (!todo?.end_at) {
			return false;
		}

		try {
			const accessToken = await getGoogleAccessToken(this.env, this.userId());
			const { raw } = buildReminderEmail({
				to,
				todoTitle: reminder.todo_title || todo.title,
				kind: reminder.kind,
				dueDate: dueYmdFromEndAt(todo.end_at),
			});
			const result = await sendGmailRaw(accessToken, raw);
			return result.ok;
		} catch {
			return false;
		}
	}
}
