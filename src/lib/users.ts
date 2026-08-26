import { decryptText, encryptionSecret, encryptText } from "./crypto";
import type { UserAccount } from "./types";

function userKey(id: string): string {
	return `user:${id}`;
}

export async function getUser(
	env: Env,
	id: string,
): Promise<UserAccount | null> {
	const raw = await env.ROUTER.get(userKey(id));
	if (!raw) {
		return null;
	}
	try {
		return JSON.parse(raw) as UserAccount;
	} catch {
		return null;
	}
}

export async function upsertUser(
	env: Env,
	input: {
		id: string;
		name: string;
		email: string;
		refreshToken?: string;
	},
): Promise<UserAccount> {
	const existing = await getUser(env, input.id);
	const now = new Date().toISOString();
	let refreshTokenCipher = existing?.refreshTokenCipher ?? "";

	if (input.refreshToken) {
		refreshTokenCipher = await encryptText(
			input.refreshToken,
			encryptionSecret(env),
		);
	}

	if (!refreshTokenCipher) {
		throw new Error("Missing Google refresh token for this account.");
	}

	const account: UserAccount = {
		id: input.id,
		name: input.name,
		email: input.email,
		refreshTokenCipher,
		createdAt: existing?.createdAt ?? now,
		updatedAt: now,
	};

	await env.ROUTER.put(userKey(account.id), JSON.stringify(account));
	return account;
}

export async function getRefreshToken(
	env: Env,
	userId: string,
): Promise<string | null> {
	const user = await getUser(env, userId);
	if (!user?.refreshTokenCipher) {
		return null;
	}
	return decryptText(user.refreshTokenCipher, encryptionSecret(env));
}

export async function listUserIds(env: Env): Promise<string[]> {
	const ids: string[] = [];
	let cursor: string | undefined;

	do {
		const page = await env.ROUTER.list({ prefix: "user:", cursor });
		for (const key of page.keys) {
			ids.push(key.name.slice("user:".length));
		}
		cursor = page.list_complete ? undefined : page.cursor;
	} while (cursor);

	return ids;
}
