import { escapeHtml } from "../lib/http";
import { formatTaipeiDateTime } from "../lib/timezone";
import type { Category, TodoItem } from "../lib/types";
import { fontLinks, sharedStyles } from "./shared";

function toDatetimeLocal(iso: string | null): string {
	if (!iso) {
		return "";
	}
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) {
		return "";
	}
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Taipei",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
	}).formatToParts(date);
	const value = (type: Intl.DateTimeFormatPartTypes) =>
		parts.find((part) => part.type === type)?.value ?? "";
	return `${value("year")}-${value("month")}-${value("day")}T${value("hour")}:${value("minute")}`;
}

export function todoDetailPage(options: {
	userName: string;
	userEmail: string;
	todo: TodoItem;
	children: TodoItem[];
	categories: Category[];
	contentHtml: string;
}): string {
	const { todo } = options;
	const completed = Boolean(todo.completedAt);
	const categoryOptions = options.categories
		.map((category) => {
			const selected = category.id === todo.categoryId ? "selected" : "";
			return `<option value="${escapeHtml(category.id)}" ${selected}>${escapeHtml(category.name)}</option>`;
		})
		.join("");

	const childrenHtml = options.children
		.map(
			(child) => `<li>
        <a href="/todos/${escapeHtml(child.id)}">${escapeHtml(child.title)}</a>
        <span class="meta">${child.completedAt ? "已完成" : escapeHtml(formatTaipeiDateTime(child.endAt))}</span>
      </li>`,
		)
		.join("");

	const completeBlock = completed
		? `<section class="note">
        <h2>完成註解</h2>
        <p>${escapeHtml(todo.completionNote || "")}</p>
        <p class="meta">完成於 ${escapeHtml(formatTaipeiDateTime(todo.completedAt))}</p>
      </section>`
		: `<form id="complete-form" class="complete">
        <label>完成註解（必填）
          <textarea name="completionNote" required maxlength="2000" placeholder="這次怎麼完成的？"></textarea>
        </label>
        <button type="submit">標記完成並移到「已完成」</button>
      </form>`;

	return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Verdant — ${escapeHtml(todo.title)}</title>
  ${fontLinks}
  <style>
    ${sharedStyles}
    .shell { width: min(820px, calc(100% - 1.5rem)); padding-bottom: 3rem; }
    .top {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      align-items: end;
      padding: 1.6rem 0 1rem;
      animation: rise-in 450ms ease both;
    }
    .brand-mark {
      font-family: var(--font-display);
      font-size: 2rem;
      margin: 0;
    }
    .back { text-decoration: none; border-bottom: 1px solid currentColor; }
    .user, .meta { color: rgba(20, 32, 26, 0.65); font-size: 0.92rem; }
    form.editor, .complete, .children, .preview, .note {
      display: grid;
      gap: 0.7rem;
      margin: 0 0 1.2rem;
      animation: rise-in 700ms ease both;
    }
    label { display: grid; gap: 0.35rem; font-size: 0.92rem; }
    input, select, textarea {
      font: inherit;
      border: 1px solid rgba(20, 32, 26, 0.16);
      border-radius: 0.5rem;
      padding: 0.7rem 0.8rem;
      background: #fff;
    }
    textarea { min-height: 180px; resize: vertical; }
    .times { display: grid; grid-template-columns: 1fr 1fr; gap: 0.7rem; }
    button, .file-btn {
      background: var(--moss);
      color: #fff;
      border-radius: 0.5rem;
      padding: 0.7rem 1rem;
      font-weight: 600;
      width: fit-content;
    }
    .danger { background: transparent; color: var(--warn); border: 1px solid rgba(154, 52, 18, 0.35); }
    .preview {
      border-top: 1px solid rgba(20, 32, 26, 0.12);
      padding-top: 1rem;
    }
    .preview h2, .children h2, .note h2 { font-family: var(--font-display); margin: 0; }
    .md-body :first-child { margin-top: 0; }
    .error {
      display: none;
      color: var(--warn);
      background: rgba(154, 52, 18, 0.08);
      border: 1px solid rgba(154, 52, 18, 0.2);
      border-radius: 0.5rem;
      padding: 0.7rem 0.8rem;
    }
    .error.show { display: block; }
    .children ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.4rem; }
    .child-form { display: grid; grid-template-columns: 1fr auto; gap: 0.5rem; }
    @media (max-width: 720px) {
      .times, .child-form { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="shell">
    <header class="top">
      <div>
        <p class="brand-mark">Verdant</p>
        <p class="user"><a class="back" href="/todos">返回看板</a> · ${escapeHtml(options.userName)}</p>
      </div>
      <form method="post" action="/auth/logout"><button type="submit">登出</button></form>
    </header>

    <p class="error" id="file-error" role="alert"></p>

    <form class="editor" id="save-form">
      <label>標題
        <input name="title" value="${escapeHtml(todo.title)}" required maxlength="200" />
      </label>
      <label>分類
        <select name="categoryId">${categoryOptions}</select>
      </label>
      <div class="times">
        <label>開始時間
          <input type="datetime-local" name="startAt" value="${escapeHtml(toDatetimeLocal(todo.startAt))}" />
        </label>
        <label>結束／到期時間
          <input type="datetime-local" name="endAt" value="${escapeHtml(toDatetimeLocal(todo.endAt))}" />
        </label>
      </div>
      <label>Markdown 內容
        <textarea name="contentMd">${escapeHtml(todo.contentMd)}</textarea>
      </label>
      <div>
        <label class="file-btn">插入檔案到 Google Drive
          <input id="file-input" type="file" hidden />
        </label>
      </div>
      <button type="submit">儲存</button>
    </form>

    <section class="preview">
      <h2>預覽</h2>
      <div class="md-body">${options.contentHtml || "<p class='meta'>尚無內容</p>"}</div>
    </section>

    ${completeBlock}

    <section class="children">
      <h2>子項目</h2>
      <ul>${childrenHtml || "<li class='meta'>還沒有子項目</li>"}</ul>
      <form class="child-form" id="child-form">
        <input name="title" placeholder="新增子項目…" required maxlength="200" />
        <button type="submit">加入子項目</button>
      </form>
    </section>

    <button type="button" class="danger" id="delete-todo">刪除此待辦</button>
  </div>

  <script>
    const todoId = ${JSON.stringify(todo.id)};

    function localToIso(value) {
      if (!value) return null;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date.toISOString();
    }

    async function api(path, options) {
      const response = await fetch(path, options);
      if (response.status === 204) return null;
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw data;
      }
      return data;
    }

    document.getElementById("save-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      await api("/api/todos/" + todoId, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title.value,
          categoryId: form.categoryId.value,
          contentMd: form.contentMd.value,
          startAt: localToIso(form.startAt.value),
          endAt: localToIso(form.endAt.value),
        }),
      });
      location.reload();
    });

    const completeForm = document.getElementById("complete-form");
    if (completeForm) {
      completeForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        await api("/api/todos/" + todoId, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            completed: true,
            completionNote: completeForm.completionNote.value,
          }),
        });
        location.reload();
      });
    }

    document.getElementById("child-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      await api("/api/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: form.title.value, parentId: todoId }),
      });
      location.reload();
    });

    document.getElementById("delete-todo").addEventListener("click", async () => {
      if (!confirm("確定刪除？子項目也會一併刪除。")) return;
      await api("/api/todos/" + todoId, { method: "DELETE" });
      location.href = "/todos";
    });

    const fileError = document.getElementById("file-error");
    document.getElementById("file-input").addEventListener("change", async (event) => {
      const input = event.currentTarget;
      const file = input.files && input.files[0];
      if (!file) return;
      const body = new FormData();
      body.append("file", file);
      try {
        const data = await api("/api/todos/" + todoId + "/files", { method: "POST", body });
        if (data && data.ok === false) {
          throw data;
        }
        location.reload();
      } catch (error) {
        const reason = error && (error.message || error.error) ? (error.message || error.error) : "未知錯誤";
        fileError.textContent = "不能插入檔案：" + reason;
        fileError.classList.add("show");
      } finally {
        input.value = "";
      }
    });
  </script>
</body>
</html>`;
}
