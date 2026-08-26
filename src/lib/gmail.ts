import { parseGoogleError } from "./google-drive";

function utf8Base64(value: string): string {
	const bytes = new TextEncoder().encode(value);
	let binary = "";
	for (const byte of bytes) {
		binary += String.fromCharCode(byte);
	}
	return btoa(binary);
}

function base64Url(value: string): string {
	return utf8Base64(value)
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replaceAll("=", "");
}

export function buildReminderEmail(options: {
	to: string;
	todoTitle: string;
	kind: "day_before" | "due_day";
	dueDate: string;
}): { subject: string; raw: string } {
	const when =
		options.kind === "day_before" ? "明天到期" : "今天到期";
	const subject = `Verdant 提醒：${options.todoTitle}（${when}）`;
	const body = [
		`你的待辦「${options.todoTitle}」${when}。`,
		`到期日：${options.dueDate}（Asia/Taipei）`,
		"",
		"請到 Verdant 查看詳情。",
	].join("\n");

	const message = [
		`To: ${options.to}`,
		"From: me",
		`Subject: =?UTF-8?B?${utf8Base64(subject)}?=`,
		"MIME-Version: 1.0",
		"Content-Type: text/plain; charset=UTF-8",
		"",
		body,
	].join("\r\n");

	return { subject, raw: base64Url(message) };
}

export async function sendGmailRaw(
	accessToken: string,
	raw: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
	const response = await fetch(
		"https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
		{
			method: "POST",
			headers: {
				Authorization: `Bearer ${accessToken}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ raw }),
		},
	);

	if (!response.ok) {
		const text = await response.text();
		return {
			ok: false,
			message: parseGoogleError(text, "Gmail send failed"),
		};
	}

	return { ok: true };
}
