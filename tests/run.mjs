import pg from "pg";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { fork } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { runChecks } from "./verify.mjs";

const url = new URL(process.env.TEST_PG_URL || "postgres://localhost/postgres");
assert(
	["localhost", "127.0.0.1", "[::1]"].includes(url.hostname),
	"Only a local test cluster is supported",
);
const db = "spektrum_" + randomBytes(8).toString("hex");
const connect = async (u) => {
	const client = new pg.Client({
		connectionString: u.href,
		connectionTimeoutMillis: 5000,
	});
	await client.connect();
	return client;
};
const admin = await connect(url);
const roles = {};
const clients = {};
let created = false,
	owner,
	child;
const stop = new AbortController();
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"])
	process.on(sig, () => stop.abort());
try {
	await admin.query("CREATE DATABASE " + db);
	created = true;
	url.pathname = "/" + db;
	owner = await connect(url);
	const env = {
		PATH: process.env.PATH,
		NODE_ENV: "production",
		NEXT_TELEMETRY_DISABLED: "1",
	};
	for (const key of ["north", "south", "editor", "empty"]) {
		const name = db + "_" + key;
		const secret = randomBytes(32).toString("hex");
		await admin.query(
			"CREATE ROLE " +
				name +
				" LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD '" +
				secret +
				"'",
		);
		roles[key] = name;
		const login = new URL(url);
		login.username = name;
		login.password = secret;
		clients[key] = await connect(login);
		if (key !== "empty") env["CATALOG_" + key.toUpperCase()] = login.href;
	}
	const sql = await readFile(
		new URL("../db/catalog.sql", import.meta.url),
		"utf8",
	);
	await owner.query(
		sql.replace(/:(north|editor|south|empty)\b/g, (_, key) => roles[key]),
	);
	child = fork("./tests/server.mjs", [], { env });
	const first = await Promise.race([
		once(child, "message"),
		once(child, "exit").then(() => {
			throw Error("Next exited");
		}),
	]);
	const address = "http://127.0.0.1:" + first[0];
	if (process.argv[2] === "demo") {
		console.log(
			address + " · Ctrl+C beendet die Demo und entfernt die Testdaten.",
		);
		if (!stop.signal.aborted)
			await Promise.race([once(stop.signal, "abort"), once(child, "exit")]);
	} else {
		process.env.CATALOG_NORTH = env.CATALOG_NORTH;
		process.env.CATALOG_EDITOR = env.CATALOG_EDITOR;
		await runChecks(clients, address, stop.signal);
		stop.signal.throwIfAborted();
	}
} finally {
	if (child && child.exitCode === null && !child.signalCode) {
		const done = once(child, "exit");
		child.kill("SIGTERM");
		await done;
	}
	const failures = [];
	async function attempt(fn) {
		try {
			await fn();
		} catch (err) {
			failures.push(err);
		}
	}
	await Promise.all(
		[...Object.values(clients), owner]
			.filter(Boolean)
			.map((c) => attempt(() => c.end())),
	);
	try {
		if (created)
			await attempt(() => admin.query("DROP DATABASE " + db + " WITH (FORCE)"));
		for (const name of Object.values(roles))
			await attempt(() => admin.query("DROP ROLE " + name));
		if (failures.length) throw new AggregateError(failures, "Cleanup failed");
		assert.equal(
			(
				await admin.query(
					"SELECT datname FROM pg_database WHERE datname=$1 UNION ALL SELECT rolname FROM pg_roles WHERE rolname=ANY($2)",
					[db, Object.values(roles)],
				)
			).rowCount,
			0,
		);
		console.log("Cleanup verified");
	} finally {
		await admin.end();
	}
}
