export function fail(status: number, code: string, message: string): never {
	throw new Error(`${status}:${code}:${message}`);
}

export function parseRpcError(
	error: unknown,
): { status: number; code: string; message: string } | null {
	const raw = error instanceof Error ? error.message : String(error);
	const match = raw.match(/(\d{3}):([a-z0-9_]+):(.*)$/s);
	if (!match) {
		return null;
	}
	return {
		status: Number(match[1]),
		code: match[2],
		message: match[3],
	};
}

export function jsonFromUnknown(error: unknown): Response {
	const parsed = parseRpcError(error);
	if (parsed) {
		return Response.json(
			{ error: parsed.message, code: parsed.code },
			{ status: parsed.status },
		);
	}
	if (error instanceof Error) {
		return Response.json({ error: error.message }, { status: 500 });
	}
	return Response.json({ error: "Internal error" }, { status: 500 });
}

export async function runRpc<T>(work: () => Promise<T>): Promise<T | Response> {
	try {
		return await work();
	} catch (error) {
		return jsonFromUnknown(error);
	}
}
