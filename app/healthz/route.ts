import { lookup } from "../../db/catalog";
export const dynamic = "force-dynamic";
export async function GET() {
	try {
		const result = await lookup("north", [101, 201]);
		if (result.length === 1 && result[0].id === 101) return new Response("ok");
	} catch (error) {
		console.error(
			"Database probe failed",
			error instanceof Error ? error.name : "unknown",
		);
	}
	return new Response("unavailable", { status: 503 });
}
