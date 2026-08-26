export type DriveUploadResult =
	| { ok: true; fileId: string; webViewLink: string; name: string }
	| { ok: false; code: "drive_upload_failed"; message: string };

type GoogleErrorBody = {
	error?: {
		message?: string;
		errors?: Array<{ message?: string }>;
	};
};

export function parseGoogleError(body: string, fallback: string): string {
	try {
		const parsed = JSON.parse(body) as GoogleErrorBody;
		return (
			parsed.error?.message ||
			parsed.error?.errors?.[0]?.message ||
			body ||
			fallback
		);
	} catch {
		return body || fallback;
	}
}

export async function uploadToGoogleDrive(
	accessToken: string,
	file: File,
): Promise<DriveUploadResult> {
	const metadata = {
		name: file.name || "untitled",
		mimeType: file.type || "application/octet-stream",
	};

	const form = new FormData();
	form.append(
		"metadata",
		new Blob([JSON.stringify(metadata)], { type: "application/json" }),
	);
	form.append("file", file);

	const response = await fetch(
		"https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
		{
			method: "POST",
			headers: {
				Authorization: `Bearer ${accessToken}`,
			},
			body: form,
		},
	);

	const text = await response.text();
	if (!response.ok) {
		return {
			ok: false,
			code: "drive_upload_failed",
			message: parseGoogleError(text, "Google Drive upload failed"),
		};
	}

	try {
		const payload = JSON.parse(text) as {
			id?: string;
			name?: string;
			webViewLink?: string;
		};
		if (!payload.id) {
			return {
				ok: false,
				code: "drive_upload_failed",
				message: "Google Drive did not return a file id",
			};
		}
		return {
			ok: true,
			fileId: payload.id,
			name: payload.name || metadata.name,
			webViewLink:
				payload.webViewLink ||
				`https://drive.google.com/file/d/${payload.id}/view`,
		};
	} catch {
		return {
			ok: false,
			code: "drive_upload_failed",
			message: "Google Drive returned an unreadable response",
		};
	}
}
