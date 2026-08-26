import { redirectTo } from "./http";

export type SessionUser = {
	id: string;
	email: string;
	name: string;
	picture?: string;
};

export type Session = {
	id: string;
	user: SessionUser;
	createdAt: string;
};

const SESSION_COOKIE = "session_id";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function sessionKey(id: string): string {
	return `session:${id}`;
}

export function getSessionId(request: Request): string | null {
	const cookie = request.headers.get("Cookie") ?? "";
	const match = cookie.match(/(?:^|;\s*)session_id=([^;]+)/);
	return match ? decodeURIComponent(match[1]) : null;
}

export async function getSession(
	request: Request,
	env: Env,
): Promise<Session | null> {
	const id = getSessionId(request);
	if (!id) {
		return null;
	}

	const raw = await env.ROUTER.get(sessionKey(id));
	if (!raw) {
		return null;
	}

	try {
		return JSON.parse(raw) as Session;
	} catch {
		return null;
	}
}

function cookieFlags(request: Request): string[] {
	const secure = new URL(request.url).protocol === "https:";
	return [
		"Path=/",
		"HttpOnly",
		"SameSite=Lax",
		...(secure ? ["Secure"] : []),
	];
}

export async function createSession(
	request: Request,
	env: Env,
	user: SessionUser,
): Promise<{ session: Session; setCookie: string }> {
	const id = crypto.randomUUID();
	const session: Session = {
		id,
		user,
		createdAt: new Date().toISOString(),
	};

	await env.ROUTER.put(sessionKey(id), JSON.stringify(session), {
		expirationTtl: SESSION_TTL_SECONDS,
	});

	const setCookie = [
		`${SESSION_COOKIE}=${encodeURIComponent(id)}`,
		...cookieFlags(request),
		`Max-Age=${SESSION_TTL_SECONDS}`,
	].join("; ");

	return { session, setCookie };
}

export async function destroySession(
	request: Request,
	env: Env,
): Promise<string> {
	const id = getSessionId(request);
	if (id) {
		await env.ROUTER.delete(sessionKey(id));
	}

	return [
		`${SESSION_COOKIE}=`,
		...cookieFlags(request),
		"Max-Age=0",
	].join("; ");
}

export function requireSessionRedirect(
	request: Request,
	session: Session | null,
): Response | null {
	if (session) {
		return null;
	}
	return redirectTo(new URL("/", request.url));
}
