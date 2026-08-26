import { requireGoogleConfig } from "./google-oauth";
import { getRefreshToken } from "./users";

export async function getGoogleAccessToken(
	env: Env,
	userId: string,
): Promise<string> {
	const refreshToken = await getRefreshToken(env, userId);
	if (!refreshToken) {
		throw new Error("No Google refresh token stored for this user.");
	}

	const { clientId, clientSecret } = requireGoogleConfig(env);
	const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
		},
		body: new URLSearchParams({
			client_id: clientId,
			client_secret: clientSecret,
			refresh_token: refreshToken,
			grant_type: "refresh_token",
		}),
	});

	if (!tokenResponse.ok) {
		const detail = await tokenResponse.text();
		throw new Error(`Google token refresh failed: ${detail}`);
	}

	const tokens = (await tokenResponse.json()) as { access_token?: string };
	if (!tokens.access_token) {
		throw new Error("Google token refresh did not return an access token.");
	}

	return tokens.access_token;
}
