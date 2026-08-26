import { env, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { parseGoogleError } from "../src/lib/google-drive";

async function signIn(userId = "user-1"): Promise<HeadersInit> {
	await env.ROUTER.put(
		"session:test-session",
		JSON.stringify({
			id: "test-session",
			user: {
				id: userId,
				email: "ada@example.com",
				name: "Ada",
			},
			createdAt: new Date().toISOString(),
		}),
	);
	return { Cookie: "session_id=test-session" };
}

describe("Verdant worker", () => {
	it("serves the welcome page", async () => {
		const response = await SELF.fetch("http://example.com/");
		expect(response.status).toBe(200);
		expect(await response.text()).toContain("Verdant");
	});

	it("serves the welcome page via SELF", async () => {
		const response = await SELF.fetch("https://example.com/");
		expect(response.status).toBe(200);
		expect(await response.text()).toContain("Google 登入尚未設定");
	});

	it("redirects unauthenticated todos page to welcome", async () => {
		const response = await SELF.fetch("https://example.com/todos", {
			redirect: "manual",
		});
		expect(response.status).toBe(302);
		expect(response.headers.get("Location")).toBe("https://example.com/");
	});

	it("seeds default categories for a signed-in user", async () => {
		const headers = await signIn();
		const response = await SELF.fetch("https://example.com/api/categories", {
			headers,
		});
		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			categories: Array<{ name: string; slug: string; isSystem: boolean }>;
		};
		const slugs = body.categories.map((category) => category.slug);
		expect(slugs).toEqual(
			expect.arrayContaining(["planning", "in_progress", "paused", "completed"]),
		);
		expect(body.categories.filter((category) => category.isSystem)).toHaveLength(
			4,
		);
	});

	it("requires a completion note and moves the todo to 已完成", async () => {
		const headers = await signIn("user-complete");
		const created = await SELF.fetch("https://example.com/api/todos", {
			method: "POST",
			headers: { ...headers, "Content-Type": "application/json" },
			body: JSON.stringify({ title: "Write tests" }),
		});
		expect(created.status).toBe(201);
		const todo = (await created.json()) as { id: string; categoryId: string };

		const missingNote = await SELF.fetch(
			`https://example.com/api/todos/${todo.id}`,
			{
				method: "PATCH",
				headers: { ...headers, "Content-Type": "application/json" },
				body: JSON.stringify({ completed: true }),
			},
		);
		expect(missingNote.status).toBe(400);
		const missingBody = (await missingNote.json()) as { code?: string };
		expect(missingBody.code).toBe("completion_note_required");

		const completed = await SELF.fetch(
			`https://example.com/api/todos/${todo.id}`,
			{
				method: "PATCH",
				headers: { ...headers, "Content-Type": "application/json" },
				body: JSON.stringify({
					completed: true,
					completionNote: "Covered the RPC paths",
				}),
			},
		);
		expect(completed.status).toBe(200);
		const updated = (await completed.json()) as {
			categoryId: string;
			completionNote: string;
			completedAt: string | null;
		};
		expect(updated.completionNote).toBe("Covered the RPC paths");
		expect(updated.completedAt).toBeTruthy();

		const categoriesResponse = await SELF.fetch(
			"https://example.com/api/categories",
			{ headers },
		);
		const categories = (await categoriesResponse.json()) as {
			categories: Array<{ id: string; slug: string }>;
		};
		const done = categories.categories.find(
			(category) => category.slug === "completed",
		);
		expect(updated.categoryId).toBe(done?.id);
	});

	it("returns a Drive failure payload when no file is uploaded", async () => {
		const headers = await signIn("user-files");
		const created = await SELF.fetch("https://example.com/api/todos", {
			method: "POST",
			headers: { ...headers, "Content-Type": "application/json" },
			body: JSON.stringify({ title: "Attach later" }),
		});
		const todo = (await created.json()) as { id: string };
		const form = new FormData();
		const response = await SELF.fetch(
			`https://example.com/api/todos/${todo.id}/files`,
			{ method: "POST", headers, body: form },
		);
		expect(response.status).toBe(400);
		const body = (await response.json()) as {
			ok: boolean;
			code: string;
			message: string;
		};
		expect(body.ok).toBe(false);
		expect(body.code).toBe("drive_upload_failed");
		expect(body.message).toContain("缺少檔案");
	});

	it("parses Google Drive error messages", () => {
		expect(
			parseGoogleError(
				JSON.stringify({
					error: { message: "The user has not granted the app access" },
				}),
				"fallback",
			),
		).toBe("The user has not granted the app access");
	});
});
