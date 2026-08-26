import { escapeHtml } from "../lib/http";
import { formatTaipeiDateTime } from "../lib/timezone";
import type { Category, TodoItem } from "../lib/types";
import { fontLinks, sharedStyles } from "./shared";

export function todosPage(options: {
	userName: string;
	userEmail: string;
	categories: Category[];
	todos: TodoItem[];
}): string {
	const roots = options.todos.filter((todo) => !todo.parentId);
	const childCount = new Map<string, number>();
	for (const todo of options.todos) {
		if (todo.parentId) {
			childCount.set(todo.parentId, (childCount.get(todo.parentId) ?? 0) + 1);
		}
	}

	const completed = options.categories.find((item) => item.slug === "completed");
	const columns = [
		...options.categories.filter((item) => item.slug !== "completed"),
		...(completed ? [completed] : []),
	];

	const defaultCategoryId =
		options.categories.find((item) => item.slug === "planning")?.id ??
		options.categories[0]?.id ??
		"";

	const categoryOptions = options.categories
		.map((category) => {
			const selected = category.id === defaultCategoryId ? "selected" : "";
			return `<option value="${escapeHtml(category.id)}" ${selected}>${escapeHtml(category.name)}</option>`;
		})
		.join("");

	const columnHtml = columns
		.map((category) => {
			const items = roots.filter((todo) => todo.categoryId === category.id);
			const cards = items
				.map((todo) => {
					const due = todo.endAt
						? `<p class="meta">到期 ${escapeHtml(formatTaipeiDateTime(todo.endAt))}</p>`
						: "";
					const kids = childCount.get(todo.id)
						? `<p class="meta">${childCount.get(todo.id)} 個子項目</p>`
						: "";
					return `<a class="todo-link" href="/todos/${escapeHtml(todo.id)}">
            <strong>${escapeHtml(todo.title)}</strong>
            ${due}
            ${kids}
          </a>`;
				})
				.join("");

			const deleteBtn = category.isSystem
				? ""
				: `<button type="button" class="ghost" data-delete-category="${escapeHtml(category.id)}">刪除分類</button>`;

			return `<section class="column" data-category="${escapeHtml(category.id)}">
        <header>
          <h2>${escapeHtml(category.name)}</h2>
          ${deleteBtn}
        </header>
        <div class="stack">${cards || `<p class="empty">尚無項目</p>`}</div>
      </section>`;
		})
		.join("");

	return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Verdant — Todo 看板</title>
  ${fontLinks}
  <style>
    ${sharedStyles}
    .shell { width: min(1240px, calc(100% - 1.5rem)); }
    .top {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      align-items: end;
      padding: 1.6rem 0 1rem;
      animation: rise-in 500ms ease both;
    }
    .brand-mark {
      font-family: var(--font-display);
      font-size: clamp(2rem, 5vw, 2.7rem);
      margin: 0;
      letter-spacing: -0.02em;
    }
    .user { margin: 0.3rem 0 0; color: rgba(20, 32, 26, 0.68); font-size: 0.95rem; }
    .logout, .ghost {
      background: transparent;
      border: 1px solid rgba(20, 32, 26, 0.2);
      border-radius: 0.5rem;
      padding: 0.5rem 0.8rem;
    }
    .composer {
      display: grid;
      grid-template-columns: 1fr auto auto;
      gap: 0.55rem;
      margin-bottom: 1rem;
      animation: rise-in 650ms ease both;
    }
    .composer input, .composer select, .cat-form input {
      border: 1px solid rgba(20, 32, 26, 0.16);
      border-radius: 0.5rem;
      padding: 0.7rem 0.8rem;
      font: inherit;
      background: #fff;
    }
    .composer button, .cat-form button {
      border-radius: 0.5rem;
      padding: 0.7rem 1rem;
      background: var(--moss);
      color: #fff;
      font-weight: 600;
    }
    .cat-form {
      display: flex;
      gap: 0.55rem;
      margin-bottom: 1.1rem;
    }
    .board {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 0.85rem;
      padding-bottom: 2.5rem;
      animation: rise-in 800ms ease both;
    }
    .column header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.4rem;
      margin-bottom: 0.55rem;
    }
    .column h2 {
      font-family: var(--font-display);
      font-size: 1.25rem;
      margin: 0;
    }
    .stack { display: grid; gap: 0.45rem; }
    .todo-link {
      display: block;
      text-decoration: none;
      padding: 0.8rem 0.75rem 0.7rem;
      border-bottom: 1px solid rgba(20, 32, 26, 0.12);
    }
    .todo-link strong { display: block; margin-bottom: 0.2rem; }
    .meta, .empty { margin: 0; font-size: 0.82rem; color: rgba(20, 32, 26, 0.55); }
    .modal {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(20, 32, 26, 0.45);
      z-index: 5;
      align-items: center;
      justify-content: center;
      padding: 1rem;
    }
    .modal.open { display: flex; }
    .modal-card {
      width: min(420px, 100%);
      background: var(--paper);
      padding: 1.2rem;
      border-radius: 0.9rem;
      box-shadow: 0 20px 40px var(--shadow);
    }
    .modal-card h3 { margin: 0 0 0.5rem; font-family: var(--font-display); }
    .modal-card p { margin: 0 0 1rem; }
    @media (max-width: 720px) {
      .composer, .cat-form { grid-template-columns: 1fr; display: grid; }
    }
  </style>
</head>
<body>
  <div class="shell">
    <header class="top">
      <div>
        <p class="brand-mark">Verdant</p>
        <p class="user">${escapeHtml(options.userName)} · ${escapeHtml(options.userEmail)}</p>
      </div>
      <form method="post" action="/auth/logout">
        <button class="logout" type="submit">登出</button>
      </form>
    </header>

    <form class="composer" id="add-todo">
      <input name="title" placeholder="新增待辦…" required maxlength="200" autocomplete="off" />
      <select name="categoryId">${categoryOptions}</select>
      <button type="submit">加入</button>
    </form>
    <form class="cat-form" id="add-category">
      <input name="name" placeholder="新增分類…" required maxlength="40" autocomplete="off" />
      <button type="submit">新增分類</button>
    </form>
    <div class="board">${columnHtml}</div>
  </div>

  <div class="modal" id="reminder-modal" role="dialog" aria-modal="true" aria-labelledby="reminder-title">
    <div class="modal-card">
      <h3 id="reminder-title">到期提醒</h3>
      <p id="reminder-body"></p>
      <button type="button" id="reminder-ack">知道了</button>
    </div>
  </div>

  <script>
    async function api(path, options) {
      const response = await fetch(path, options);
      if (response.status === 204) return null;
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || data.message || "Request failed");
      }
      return data;
    }

    document.getElementById("add-todo").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const title = form.title.value.trim();
      const categoryId = form.categoryId.value;
      if (!title) return;
      await api("/api/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, categoryId }),
      });
      location.reload();
    });

    document.getElementById("add-category").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      await api("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.name.value.trim() }),
      });
      location.reload();
    });

    document.querySelector(".board").addEventListener("click", async (event) => {
      const button = event.target.closest("[data-delete-category]");
      if (!button) return;
      if (!confirm("刪除此分類？其中的待辦會回到「規劃中」。")) return;
      await api("/api/categories/" + button.dataset.deleteCategory, { method: "DELETE" });
      location.reload();
    });

    const modal = document.getElementById("reminder-modal");
    const body = document.getElementById("reminder-body");
    const ack = document.getElementById("reminder-ack");
    let queue = [];

    function showNext() {
      if (!queue.length) {
        modal.classList.remove("open");
        return;
      }
      const item = queue[0];
      const label = item.kind === "day_before" ? "明天到期" : "今天到期";
      body.textContent = "「" + item.todoTitle + "」" + label + "（" + item.fireDate + "）";
      modal.classList.add("open");
    }

    async function pollReminders() {
      const data = await api("/api/reminders/pending");
      queue = data.reminders || [];
      showNext();
    }

    ack.addEventListener("click", async () => {
      const item = queue.shift();
      if (item) {
        await api("/api/reminders/" + item.id + "/ack", { method: "POST" });
      }
      showNext();
    });

    pollReminders();
    setInterval(pollReminders, 60000);
  </script>
</body>
</html>`;
}
