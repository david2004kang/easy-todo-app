import { isResponse, requireApiSession } from "../../lib/auth";
import { runRpc } from "../../lib/errors";
import { jsonResponse } from "../../lib/http";
import type { RouteHandler } from "../../lib/router";
import {
	createTodo,
	deleteTodo,
	getTodo,
	listTodos,
	updateTodo,
} from "../../lib/todos";

export const listTodosApiRoute: RouteHandler = async (request, env) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}

	const url = new URL(request.url);
	const categoryId = url.searchParams.get("category_id") ?? undefined;
	const result = await runRpc(() =>
		listTodos(env, auth.session.user.id, categoryId),
	);
	if (isResponse(result)) {
		return result;
	}
	return jsonResponse({ todos: result });
};

export const getTodoApiRoute: RouteHandler = async (
	request,
	env,
	_ctx,
	params,
) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}

	const result = await runRpc(() =>
		getTodo(env, auth.session.user.id, params.id),
	);
	if (isResponse(result)) {
		return result;
	}
	return jsonResponse({ todo: result });
};

export const createTodoApiRoute: RouteHandler = async (request, env) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}

	let body: {
		title?: string;
		categoryId?: string;
		parentId?: string | null;
		contentMd?: string;
		startAt?: string | null;
		endAt?: string | null;
	};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		return jsonResponse({ error: "Invalid JSON body" }, { status: 400 });
	}

	const title = body.title?.trim();
	if (!title) {
		return jsonResponse({ error: "title is required" }, { status: 400 });
	}

	const result = await runRpc(() =>
		createTodo(env, auth.session.user.id, {
			title,
			categoryId: body.categoryId,
			parentId: body.parentId,
			contentMd: body.contentMd,
			startAt: body.startAt,
			endAt: body.endAt,
		}),
	);
	if (isResponse(result)) {
		return result;
	}
	return jsonResponse(result, { status: 201 });
};

export const updateTodoApiRoute: RouteHandler = async (
	request,
	env,
	_ctx,
	params,
) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}

	let body: {
		title?: string;
		categoryId?: string;
		contentMd?: string;
		startAt?: string | null;
		endAt?: string | null;
		completed?: boolean;
		completionNote?: string;
	};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		return jsonResponse({ error: "Invalid JSON body" }, { status: 400 });
	}

	const result = await runRpc(() =>
		updateTodo(env, auth.session.user.id, params.id, body),
	);
	if (isResponse(result)) {
		return result;
	}
	return jsonResponse(result);
};

export const deleteTodoApiRoute: RouteHandler = async (
	request,
	env,
	_ctx,
	params,
) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}

	const result = await runRpc(async () => {
		await deleteTodo(env, auth.session.user.id, params.id);
		return true;
	});
	if (isResponse(result)) {
		return result;
	}
	return new Response(null, { status: 204 });
};
