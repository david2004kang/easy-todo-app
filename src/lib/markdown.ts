import { marked } from "marked";

const ALLOWED_TAGS = new Set([
	"p",
	"br",
	"strong",
	"em",
	"b",
	"i",
	"u",
	"s",
	"a",
	"ul",
	"ol",
	"li",
	"code",
	"pre",
	"blockquote",
	"h1",
	"h2",
	"h3",
	"h4",
	"h5",
	"h6",
	"hr",
	"table",
	"thead",
	"tbody",
	"tr",
	"th",
	"td",
	"img",
]);

function sanitizeHtml(html: string): string {
	return html.replace(
		/<\/?([a-zA-Z0-9]+)([^>]*)>/g,
		(full, tagName: string, attrs: string) => {
			const tag = tagName.toLowerCase();
			const closing = full.startsWith("</");
			if (!ALLOWED_TAGS.has(tag)) {
				return "";
			}
			if (closing) {
				return `</${tag}>`;
			}

			let safeAttrs = "";
			if (tag === "a") {
				const href = attrs.match(/href\s*=\s*("([^"]*)"|'([^']*)')/i);
				const url = href?.[2] ?? href?.[3] ?? "";
				if (/^(https?:|mailto:)/i.test(url)) {
					safeAttrs += ` href="${url.replaceAll('"', "")}" rel="noopener noreferrer" target="_blank"`;
				}
			}
			if (tag === "img") {
				const src = attrs.match(/src\s*=\s*("([^"]*)"|'([^']*)')/i);
				const alt = attrs.match(/alt\s*=\s*("([^"]*)"|'([^']*)')/i);
				const url = src?.[2] ?? src?.[3] ?? "";
				if (/^https?:/i.test(url)) {
					safeAttrs += ` src="${url.replaceAll('"', "")}"`;
				}
				if (alt) {
					safeAttrs += ` alt="${(alt[2] ?? alt[3] ?? "").replaceAll('"', "")}"`;
				}
			}
			return `<${tag}${safeAttrs}>`;
		},
	);
}

export function renderMarkdown(markdown: string): string {
	const html = marked.parse(markdown || "", {
		async: false,
		gfm: true,
		breaks: true,
	}) as string;
	return sanitizeHtml(html);
}
