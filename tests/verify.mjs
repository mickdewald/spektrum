import assert from "node:assert/strict";
import { chromium } from "playwright";
import { approve, closePools } from "../db/catalog.ts";
export async function runChecks(
	{ north, south, editor, empty },
	address,
	signal,
) {
	async function check(name, run) {
		await run();
		console.log("PASS", name);
	}
	const ids = async (client) =>
		(await client.query("SELECT id FROM component ORDER BY id")).rows.map(
			(r) => r.id,
		);
	console.log((await north.query("SHOW server_version")).rows[0]);
	await check("RLS enabled and forced for non-owner logins", async () => {
		for (const client of [north, south, editor, empty]) {
			const row = (
				await client.query(
					"SELECT relrowsecurity AND relforcerowsecurity AND NOT rolbypassrls AND NOT rolsuper AND relowner <> pg_roles.oid AS safe FROM pg_class,pg_roles WHERE relname='component' AND rolname=current_user",
				)
			).rows[0];
			assert.equal(row.safe, true);
		}
	});
	await check("North reads only six north rows", async () =>
		assert.deepEqual(await ids(north), [101, 102, 103, 104, 105, 106]),
	);
	await check("South reads only three south rows", async () =>
		assert.deepEqual(await ids(south), [201, 202, 203]),
	);
	await check("No policy means no rows", async () =>
		assert.deepEqual(await ids(empty), []),
	);
	await check("Reader cannot change approval", async () => {
		try {
			await assert.rejects(
				approve("north", 102, true),
				(err) => err.cause?.code === "42501" || err.code === "42501",
			);
		} finally {
			await closePools();
		}
	});
	await check("Editor cannot move data between labs", async () =>
		assert.rejects(
			editor.query("UPDATE component SET lab='Süd' WHERE id=101"),
			{ code: "42501" },
		),
	);
	await check("Foreign update affects zero rows", async () => {
		assert.equal(
			(await editor.query("UPDATE component SET approved=false WHERE id=201"))
				.rowCount,
			0,
		);
		assert.equal(
			(await south.query("SELECT approved FROM component WHERE id=201")).rows[0]
				.approved,
			true,
		);
	});
	signal.throwIfAborted();
	const browser = await chromium.launch({
		handleSIGINT: false,
		handleSIGTERM: false,
		handleSIGHUP: false,
	});
	const abort = () => void browser.close();
	signal.addEventListener("abort", abort, { once: true });
	try {
		signal.throwIfAborted();
		const page = await browser.newPage({
			viewport: { width: 1250, height: 850 },
		});
		page.setDefaultTimeout(6000);
		const see = async (s) =>
			page.getByText(s, { exact: true }).first().waitFor();
		const click = async (name) =>
			page.getByRole("button", { name, exact: true }).click();
		const errors = [];
		page.on("pageerror", (e) => errors.push(e.message));
		await page.goto(address);
		await see("6 Treffer");
		if (process.env.PREVIEW)
			await page.screenshot({ path: process.env.PREVIEW });
		await check("Combined search and type filter", async () => {
			await page.getByLabel("Modell", { exact: true }).fill("nx");
			await page.getByLabel("Bauart").selectOption({ label: "Koppler" });
			await click("Suchen");
			await see("2 Treffer");
		});
		await check("Compare two components", async () => {
			for (const id of ["NX-410", "NX-420"]) await page.getByLabel(id).check();
			await click("Zwei Modelle vergleichen");
			await see("Differenz der Dämpfung: 0.14 dB");
		});
		await check("Changing labs invalidates comparison", async () => {
			await click("Süd · Lesen");
			await see("Bitte zwei zugängliche Modelle auswählen.");
			await see("0 Treffer");
			assert.equal(await page.locator("article").count(), 0);
		});
		await check("Mixed direct URL discloses no foreign record", async () => {
			await page.goto(address + "/?id=101&id=201");
			await see("3 Treffer");
			await see("Bitte zwei zugängliche Modelle auswählen.");
			assert(!(await page.content()).includes("NX-410"));
		});
		await check(
			"Editor changes own lab via Server Action and Drizzle",
			async () => {
				await page.goto(address);
				await click("Nord · Prüfen");
				const card = page.locator("article").filter({ hasText: "NX-420" });
				await card.getByText("Freigeben", { exact: true }).click();
				await card.getByText("Freigegeben", { exact: true }).waitFor();
				assert.equal(
					(await north.query("SELECT approved FROM component WHERE id=102"))
						.rows[0].approved,
					false,
				);
			},
		);
		await check("Mobile layout and separate reader session", async () => {
			const phone = await browser.newPage({
				viewport: { width: 375, height: 812 },
			});
			await phone.goto(address);
			await phone
				.locator("article")
				.filter({ hasText: "NX-420" })
				.getByText("In Prüfung", { exact: true })
				.waitFor();
			assert.equal(await phone.locator("article").count(), 6);
			assert.equal(
				await phone.getByText("Zurückstellen", { exact: true }).count(),
				0,
			);
			assert(
				await phone.evaluate(
					() => document.documentElement.scrollWidth <= innerWidth,
				),
			);
			if (process.env.PREVIEW)
				await phone.screenshot({
					path: process.env.PREVIEW.replace(".png", "-mobile.png"),
				});
			assert.deepEqual(errors, []);
		});
		await check(
			"Reset restores the original approval and reader role",
			async () => {
				await page.reload();
				const item = page.locator("article").filter({ hasText: "NX-420" });
				await item.getByText("Freigegeben", { exact: true }).waitFor();
				await click("Demo zurücksetzen");
				await item.getByText("In Prüfung", { exact: true }).waitFor();
				assert.equal(
					await page.getByText("Freigeben", { exact: true }).count(),
					0,
				);
			},
		);
	} finally {
		signal.removeEventListener("abort", abort);
		await browser.close();
	}
}
