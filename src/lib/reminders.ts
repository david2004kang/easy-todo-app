import { userTodoDb } from "./user-db";
import { listUserIds } from "./users";
import type { Reminder } from "./types";

export async function pendingReminders(
	env: Env,
	userId: string,
): Promise<Reminder[]> {
	return userTodoDb(env, userId).pendingReminders();
}

export async function ackReminder(
	env: Env,
	userId: string,
	id: string,
): Promise<void> {
	await userTodoDb(env, userId).ackReminder(id);
}

export async function sweepReminders(env: Env): Promise<void> {
	const ids = await listUserIds(env);
	await Promise.all(
		ids.map(async (userId) => {
			const db = userTodoDb(env, userId);
			await db.processDueReminders();
		}),
	);
}
