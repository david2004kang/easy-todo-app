import { isResponse, requireApiSession } from "../../lib/auth";
import { runRpc } from "../../lib/errors";
import { jsonResponse } from "../../lib/http";
import { appendMarkdown, getTodo } from "../../lib/todos";
import { getGoogleAccessToken } from "../../lib/google-tokens";
import { uploadToGoogleDrive } from "../../lib/google-drive";
import type { RouteHandler } from "../../lib/router";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const uploadTodoFileRoute: RouteHandler = async (
	request,
	env,
	_ctx,
	params,
) => {
	const auth = await requireApiSession(request, env);
	if ("error" in auth) {
		return auth.error;
	}

	const exists = await runRpc(() =>
		getTodo(env, auth.session.user.id, params.id),
	);
	if (isResponse(exists)) {
		return exists;
	}

	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		return jsonResponse(
			{
				ok: false,
				code: "drive_upload_failed",
				message: "請以 multipart 上傳檔案",
			},
			{ status: 400 },
		);
	}

	const file = form.get("file");
	if (!(file instanceof File) || file.size === 0) {
		return jsonResponse(
			{
				ok: false,
				code: "drive_upload_failed",
				message: "缺少檔案",
			},
			{ status: 400 },
		);
	}
	if (file.size > MAX_FILE_BYTES) {
		return jsonResponse(
			{
				ok: false,
				code: "drive_upload_failed",
				message: "檔案超過 10MB",
			},
			{ status: 400 },
		);
	}

	let accessToken: string;
	try {
		accessToken = await getGoogleAccessToken(env, auth.session.user.id);
	} catch (error) {
		const message =
			error instanceof Error ? error.message : "無法取得 Google 授權";
		return jsonResponse(
			{ ok: false, code: "drive_upload_failed", message },
			{ status: 400 },
		);
	}

	const uploaded = await uploadToGoogleDrive(accessToken, file);
	if (!uploaded.ok) {
		return jsonResponse(
			{
				ok: false,
				code: uploaded.code,
				message: uploaded.message,
			},
			{ status: 400 },
		);
	}

	const snippet = `[${uploaded.name}](${uploaded.webViewLink})`;
	const result = await runRpc(() =>
		appendMarkdown(env, auth.session.user.id, params.id, snippet),
	);
	if (isResponse(result)) {
		return result;
	}

	return jsonResponse({
		ok: true,
		todo: result,
		file: {
			id: uploaded.fileId,
			name: uploaded.name,
			url: uploaded.webViewLink,
		},
	});
};
