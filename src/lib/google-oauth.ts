export type GoogleTokenResponse = {
	access_token: string;
	expires_in: number;
	token_type: string;
	id_token?: string;
	refresh_token?: string;
	scope?: string;
};

export type GoogleUserInfo = {
	sub: string;
	email: string;
	email_verified: boolean;
	name: string;
	picture?: string;
};

export const GOOGLE_SCOPES = [
	"openid",
	"email",
	"profile",
	"https://www.googleapis.com/auth/drive.file",
	"https://www.googleapis.com/auth/gmail.send",
].join(" ");

export function requireGoogleConfig(env: Env): {
	clientId: string;
	clientSecret: string;
} {
	const clientId = env.GOOGLE_CLIENT_ID?.trim();
	const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();

	if (!clientId || !clientSecret) {
		throw new Error(
			"Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET. Set them in .dev.vars or via wrangler secret put.",
		);
	}

	return { clientId, clientSecret };
}

export function getGoogleAuthUrl(
	request: Request,
	env: Env,
	state: string,
): string {
	const { clientId } = requireGoogleConfig(env);
	const redirectUri = new URL("/auth/google/callback", request.url).toString();
	const params = new URLSearchParams({
		client_id: clientId,
		redirect_uri: redirectUri,
		response_type: "code",
		scope: GOOGLE_SCOPES,
		access_type: "offline",
		include_granted_scopes: "true",
		prompt: "consent",
		state,
	});

	return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeGoogleCode(
	request: Request,
	env: Env,
	code: string,
): Promise<{ user: GoogleUserInfo; tokens: GoogleTokenResponse }> {
	const { clientId, clientSecret } = requireGoogleConfig(env);
	const redirectUri = new URL("/auth/google/callback", request.url).toString();

	const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
		},
		body: new URLSearchParams({
			code,
			client_id: clientId,
			client_secret: clientSecret,
			redirect_uri: redirectUri,
			grant_type: "authorization_code",
		}),
	});

	if (!tokenResponse.ok) {
		const detail = await tokenResponse.text();
		throw new Error(`Google token exchange failed: ${detail}`);
	}

	const tokens = (await tokenResponse.json()) as GoogleTokenResponse;
	const userResponse = await fetch(
		"https://www.googleapis.com/oauth2/v3/userinfo",
		{
			headers: {
				Authorization: `Bearer ${tokens.access_token}`,
			},
		},
	);

	if (!userResponse.ok) {
		const detail = await userResponse.text();
		throw new Error(`Google userinfo failed: ${detail}`);
	}

	const user = (await userResponse.json()) as GoogleUserInfo;
	if (!user.email || !user.sub) {
		throw new Error("Google account did not return a verified identity.");
	}

	return { user, tokens };
}

export async function storeOAuthState(env: Env, state: string): Promise<void> {
	await env.ROUTER.put(`oauth_state:${state}`, "1", { expirationTtl: 600 });
}

export async function consumeOAuthState(
	env: Env,
	state: string,
): Promise<boolean> {
	const key = `oauth_state:${state}`;
	const value = await env.ROUTER.get(key);
	if (!value) {
		return false;
	}
	await env.ROUTER.delete(key);
	return true;
}
