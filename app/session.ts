import { cookies } from "next/headers";

export const preferences = {
	httpOnly: true,
	sameSite: "lax" as const,
	path: "/",
	maxAge: 1800,
	secure: process.env.DEMO_HTTPS === "1",
};

// Synthetic presentation state only. It never grants access to a row or assigns a database login.
export async function changes() {
	const raw = (await cookies()).get("decisions")?.value ?? "";
	const result = new Map<number, boolean>();
	for (const token of raw.split(",")) {
		if (/^\d{1,9}:[01]$/.test(token))
			result.set(Number(token.split(":")[0]), token.endsWith(":1"));
	}
	return result;
}
