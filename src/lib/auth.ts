import { jsonResponse } from "./http";
import { getSession } from "./session";
import type { Session } from "./session";

export async function requireApiSession(
	request: Request,
	env: Env,
): Promise<{ session: Session } | { error: Response }> {
	const session = await getSession(request, env);
	if (!session) {
		return { error: jsonResponse({ error: "Unauthorized" }, { status: 401 }) };
	}
	return { session };
}

export function isResponse<T>(value: T | Response): value is Response {
	return value instanceof Response;
}
