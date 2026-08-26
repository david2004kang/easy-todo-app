import { isResponse, requireApiSession } from "../../lib/auth";
import { runRpc } from "../../lib/errors";
import { jsonResponse } from "../../lib/http";
import { ackReminder, pendingReminders } from "../../lib/reminders";
import type { RouteHandler } from "../../lib/router";

export const listPendingRemindersRoute: RouteHandler = async (request, env) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}
	const result = await runRpc(() =>
		pendingReminders(env, auth.session.user.id),
	);
	if (isResponse(result)) {
		return result;
	}
	return jsonResponse({ reminders: result });
};

export const ackReminderRoute: RouteHandler = async (
	request,
	env,
	_ctx,
	params,
) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}
	const result = await runRpc(async () => {
		await ackReminder(env, auth.session.user.id, params.id);
		return true;
	});
	if (isResponse(result)) {
		return result;
	}
	return new Response(null, { status: 204 });
};
