import { htmlResponse, redirectTo } from "../../lib/http";
import { getSession, requireSessionRedirect } from "../../lib/session";
import { listCategories } from "../../lib/categories";
import { getTodo, listChildren } from "../../lib/todos";
import { renderMarkdown } from "../../lib/markdown";
import type { RouteHandler } from "../../lib/router";
import { todoDetailPage } from "../../pages/todo-detail";
import { jsonFromUnknown } from "../../lib/errors";

export const todoDetailPageRoute: RouteHandler = async (
	request,
	env,
	_ctx,
	params,
) => {
	const session = await getSession(request, env);
	const redirect = requireSessionRedirect(request, session);
	if (redirect || !session) {
		return redirect ?? redirectTo(new URL("/", request.url));
	}

	try {
		const [todo, children, categories] = await Promise.all([
			getTodo(env, session.user.id, params.id),
			listChildren(env, session.user.id, params.id),
			listCategories(env, session.user.id),
		]);
		return htmlResponse(
			todoDetailPage({
				userName: session.user.name,
				userEmail: session.user.email,
				todo,
				children,
				categories,
				contentHtml: renderMarkdown(todo.contentMd),
			}),
		);
	} catch (error) {
		const response = jsonFromUnknown(error);
		if (response.status === 404) {
			return redirectTo(new URL("/todos", request.url));
		}
		return response;
	}
};
