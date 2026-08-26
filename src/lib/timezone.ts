export const TIMEZONE = "Asia/Taipei";

export function taipeiYmd(date: Date = new Date()): string {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: TIMEZONE,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(date);
}

export function addDaysYmd(ymd: string, days: number): string {
	const [year, month, day] = ymd.split("-").map(Number);
	const utc = Date.UTC(year, month - 1, day + days);
	const next = new Date(utc);
	const mm = String(next.getUTCMonth() + 1).padStart(2, "0");
	const dd = String(next.getUTCDate()).padStart(2, "0");
	return `${next.getUTCFullYear()}-${mm}-${dd}`;
}

/** 09:00 Asia/Taipei = 01:00 UTC (no DST). */
export function taipeiNineAmUtcMs(ymd: string): number {
	return Date.parse(`${ymd}T01:00:00.000Z`);
}

export function dueYmdFromEndAt(endAt: string): string {
	return taipeiYmd(new Date(endAt));
}

export function formatTaipeiDateTime(iso: string | null): string {
	if (!iso) {
		return "未設定";
	}
	return new Intl.DateTimeFormat("zh-TW", {
		timeZone: TIMEZONE,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
	}).format(new Date(iso));
}
