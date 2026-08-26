import { isResponse, requireApiSession } from "../../lib/auth";
import {
	createCategory,
	deleteCategory,
	listCategories,
	updateCategory,
} from "../../lib/categories";
import { runRpc } from "../../lib/errors";
import { jsonResponse } from "../../lib/http";
import type { RouteHandler } from "../../lib/router";

export const listCategoriesApiRoute: RouteHandler = async (request, env) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}
	const result = await runRpc(() =>
		listCategories(env, auth.session.user.id),
	);
	if (isResponse(result)) {
		return result;
	}
	return jsonResponse({ categories: result });
};

export const createCategoryApiRoute: RouteHandler = async (request, env) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}

	let body: { name?: string };
	try {
		body = (await request.json()) as { name?: string };
	} catch {
		return jsonResponse({ error: "Invalid JSON body" }, { status: 400 });
	}

	const result = await runRpc(() =>
		createCategory(env, auth.session.user.id, body.name ?? ""),
	);
	if (isResponse(result)) {
		return result;
	}
	return jsonResponse(result, { status: 201 });
};

export const updateCategoryApiRoute: RouteHandler = async (
	request,
	env,
	_ctx,
	params,
) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}

	let body: { name?: string };
	try {
		body = (await request.json()) as { name?: string };
	} catch {
		return jsonResponse({ error: "Invalid JSON body" }, { status: 400 });
	}

	const result = await runRpc(() =>
		updateCategory(env, auth.session.user.id, params.id, body.name ?? ""),
	);
	if (isResponse(result)) {
		return result;
	}
	return jsonResponse(result);
};

export const deleteCategoryApiRoute: RouteHandler = async (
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
		await deleteCategory(env, auth.session.user.id, params.id);
		return true;
	});
	if (isResponse(result)) {
		return result;
	}
	return new Response(null, { status: 204 });
};
