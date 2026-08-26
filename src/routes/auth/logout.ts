import { destroySession } from "../../lib/session";
import type { RouteHandler } from "../../lib/router";

export const logoutRoute: RouteHandler = async (request, env) => {
	const clearCookie = await destroySession(request, env);
	return new Response(null, {
		status: 302,
		headers: {
			Location: new URL("/", request.url).toString(),
			"Set-Cookie": clearCookie,
		},
	});
};
