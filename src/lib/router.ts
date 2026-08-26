export type RouteHandler = (
	request: Request,
	env: Env,
	ctx: ExecutionContext,
	params: Record<string, string>,
) => Response | Promise<Response>;

export type RouteDefinition = {
	method: string;
	pattern: RegExp;
	paramNames: string[];
	handler: RouteHandler;
};

export function route(
	method: string,
	path: string,
	handler: RouteHandler,
): RouteDefinition {
	const paramNames: string[] = [];
	const patternSource = path
		.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_, name: string) => {
			paramNames.push(name);
			return "([^/]+)";
		})
		.replace(/\//g, "\\/");

	return {
		method: method.toUpperCase(),
		pattern: new RegExp(`^${patternSource}$`),
		paramNames,
		handler,
	};
}

export function createRouter(routes: RouteDefinition[]) {
	return async function handle(
		request: Request,
		env: Env,
		ctx: ExecutionContext,
	): Promise<Response> {
		const url = new URL(request.url);
		const method = request.method.toUpperCase();

		for (const definition of routes) {
			if (definition.method !== method && definition.method !== "ALL") {
				continue;
			}

			const match = url.pathname.match(definition.pattern);
			if (!match) {
				continue;
			}

			const params: Record<string, string> = {};
			definition.paramNames.forEach((name, index) => {
				params[name] = decodeURIComponent(match[index + 1] ?? "");
			});

			return definition.handler(request, env, ctx, params);
		}

		return new Response("Not Found", { status: 404 });
	};
}
