import {
	consumeOAuthState,
	exchangeGoogleCode,
	getGoogleAuthUrl,
	storeOAuthState,
} from "../../lib/google-oauth";
import { createSession } from "../../lib/session";
import { redirectTo } from "../../lib/http";
import type { RouteHandler } from "../../lib/router";
import { upsertUser } from "../../lib/users";
import { userTodoDb } from "../../lib/user-db";

export const googleLoginRoute: RouteHandler = async (request, env) => {
	try {
		const state = crypto.randomUUID();
		await storeOAuthState(env, state);
		const authUrl = getGoogleAuthUrl(request, env, state);
		return redirectTo(authUrl);
	} catch (error) {
		const message =
			error instanceof Error ? error.message : "Unable to start Google login";
		return redirectTo(
			new URL(`/?error=${encodeURIComponent(message)}`, request.url),
		);
	}
};

export const googleCallbackRoute: RouteHandler = async (request, env) => {
	const url = new URL(request.url);
	const code = url.searchParams.get("code");
	const state = url.searchParams.get("state");
	const oauthError = url.searchParams.get("error");

	if (oauthError) {
		return redirectTo(
			new URL(`/?error=${encodeURIComponent(oauthError)}`, request.url),
		);
	}

	if (!code || !state) {
		return redirectTo(new URL("/?error=missing_oauth_params", request.url));
	}

	const validState = await consumeOAuthState(env, state);
	if (!validState) {
		return redirectTo(new URL("/?error=invalid_oauth_state", request.url));
	}

	try {
		const { user: googleUser, tokens } = await exchangeGoogleCode(
			request,
			env,
			code,
		);
		const name = googleUser.name || googleUser.email;
		const account = await upsertUser(env, {
			id: googleUser.sub,
			name,
			email: googleUser.email,
			refreshToken: tokens.refresh_token,
		});
		await userTodoDb(env, account.id).ensureReady({
			email: account.email,
			name: account.name,
		});

		const { setCookie } = await createSession(request, env, {
			id: account.id,
			email: account.email,
			name: account.name,
			picture: googleUser.picture,
		});

		return new Response(null, {
			status: 302,
			headers: {
				Location: new URL("/todos", request.url).toString(),
				"Set-Cookie": setCookie,
			},
		});
	} catch (error) {
		const message =
			error instanceof Error ? error.message : "Google login failed";
		return redirectTo(
			new URL(`/?error=${encodeURIComponent(message)}`, request.url),
		);
	}
};
