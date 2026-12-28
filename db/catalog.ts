import { drizzle } from "drizzle-orm/node-postgres";
import { boolean, integer, numeric, pgTable, text } from "drizzle-orm/pg-core";
import { sql, and, asc, eq, ilike, inArray } from "drizzle-orm";
import { Pool } from "pg";

export const views = {
	north: "Nord · Lesen",
	editor: "Nord · Prüfen",
	south: "Süd · Lesen",
};
export type View = keyof typeof views;
export function view(s: unknown): View {
	return s === "editor" || s === "south" ? s : "north";
}
const parts = pgTable("component", {
	id: integer().primaryKey(),
	model: text().notNull(),
	kind: text().notNull(),
	nm: integer().notNull(),
	loss: numeric().notNull(),
	approved: boolean().notNull(),
});
const pools = new Map<View, Pool>();
function connection(v: View) {
	let pool = pools.get(v);
	if (!pool) {
		const url = process.env["CATALOG_" + v.toUpperCase()];
		if (!url) throw new Error("Start with npm run demo");
		pool = new Pool({
			connectionString: url,
			max: 3,
			connectionTimeoutMillis: 4000,
			statement_timeout: 4000,
		});
		pool.on("error", (err) =>
			console.error("Idle database connection failed", err.name),
		);
		pools.set(v, pool);
	}
	return drizzle(pool);
}
// Deliberately no tenant predicate. The DB login determines visibility.
export function search(v: View, term: string, kind: string) {
	const pattern = "%" + term.replace(/[\\%_]/g, "\\$&") + "%";
	return connection(v)
		.select()
		.from(parts)
		.where(
			and(
				term ? ilike(parts.model, pattern) : undefined,
				kind ? eq(parts.kind, kind) : undefined,
			),
		)
		.orderBy(asc(parts.id));
}
export function lookup(v: View, ids: number[]) {
	return connection(v)
		.select()
		.from(parts)
		.where(inArray(parts.id, ids))
		.orderBy(asc(parts.id));
}
// Exercise the real UPDATE policy but discard the write before releasing the
// connection. Only RETURNING rows can become a per-browser override.
export async function approve(v: View, id: number, value: boolean) {
	return connection(v).transaction(async (tx) => {
		await tx.execute(sql`SAVEPOINT preview`);
		const result = await tx
			.update(parts)
			.set({ approved: value })
			.where(eq(parts.id, id))
			.returning({ id: parts.id, approved: parts.approved });
		await tx.execute(sql`ROLLBACK TO SAVEPOINT preview`);
		return result;
	});
}

export async function closePools() {
	await Promise.all([...pools.values()].map((pool) => pool.end()));
	pools.clear();
}
