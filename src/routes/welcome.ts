import { htmlResponse, redirectTo } from "../lib/http";
import { getSession } from "../lib/session";
import type { RouteHandler } from "../lib/router";
import { welcomePage } from "../pages/welcome";

export const welcomeRoute: RouteHandler = async (request, env) => {
	const session = await getSession(request, env);
	if (session) {
		return redirectTo(new URL("/todos", request.url));
	}

	const url = new URL(request.url);
	const error = url.searchParams.get("error") ?? undefined;
	const configured = Boolean(
		env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim(),
	);

	return htmlResponse(welcomePage({ error: error ?? undefined, configured }));
};
