import { htmlResponse, redirectTo } from "../../lib/http";
import { getSession, requireSessionRedirect } from "../../lib/session";
import { listCategories } from "../../lib/categories";
import { listTodos } from "../../lib/todos";
import type { RouteHandler } from "../../lib/router";
import { todosPage } from "../../pages/todos";
import { jsonFromUnknown } from "../../lib/errors";

export const todosPageRoute: RouteHandler = async (request, env) => {
	const session = await getSession(request, env);
	const redirect = requireSessionRedirect(request, session);
	if (redirect || !session) {
		return redirect ?? redirectTo(new URL("/", request.url));
	}

	try {
		const [categories, todos] = await Promise.all([
			listCategories(env, session.user.id),
			listTodos(env, session.user.id),
		]);
		return htmlResponse(
			todosPage({
				userName: session.user.name,
				userEmail: session.user.email,
				categories,
				todos,
			}),
		);
	} catch (error) {
		return jsonFromUnknown(error);
	}
};
