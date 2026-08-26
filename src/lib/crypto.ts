const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes: ArrayBuffer | Uint8Array): string {
	const array = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
	let binary = "";
	for (const byte of array) {
		binary += String.fromCharCode(byte);
	}
	return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
	const binary = atob(value);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes;
}

async function aesKey(secret: string): Promise<CryptoKey> {
	const digest = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
	return crypto.subtle.importKey("raw", digest, "AES-GCM", false, [
		"encrypt",
		"decrypt",
	]);
}

export function encryptionSecret(env: Env): string {
	return (
		env.TOKEN_ENCRYPTION_KEY?.trim() ||
		env.GOOGLE_CLIENT_SECRET?.trim() ||
		"dev-insecure-token-key"
	);
}

export async function encryptText(plaintext: string, secret: string): Promise<string> {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const key = await aesKey(secret);
	const cipher = await crypto.subtle.encrypt(
		{ name: "AES-GCM", iv },
		key,
		encoder.encode(plaintext),
	);
	return `${bytesToBase64(iv)}:${bytesToBase64(cipher)}`;
}

export async function decryptText(payload: string, secret: string): Promise<string> {
	const [ivPart, dataPart] = payload.split(":");
	if (!ivPart || !dataPart) {
		throw new Error("Invalid cipher payload");
	}
	const key = await aesKey(secret);
	const plain = await crypto.subtle.decrypt(
		{ name: "AES-GCM", iv: base64ToBytes(ivPart) },
		key,
		base64ToBytes(dataPart),
	);
	return decoder.decode(plain);
}
