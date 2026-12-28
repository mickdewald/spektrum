import { tour } from "./tour.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { approve, closePools } from "../db/catalog.ts";
const roles = {
	"Nord · Lesen": { cards: 6, first: "NX-410", editable: false },
	"Nord · Prüfen": { cards: 6, first: "NX-410", editable: true },
	"Süd · Lesen": { cards: 3, first: "SX-700", editable: false },
};

// Runs in the browser: everything that must stay put while the role changes.
function geometry() {
	const box = (el) => {
		if (!el) return null;
		const { x, y, width, height } = el.getBoundingClientRect();
		return [x, y, width, height].map((n) => Math.round(n * 10) / 10);
	};
	const find = (selector) => box(document.querySelector(selector));
	const labelled = (text) =>
		box(
			[...document.querySelectorAll("button, a")].find(
				(el) => el.textContent.trim() === text,
			),
		);
	const hits = [...document.querySelectorAll("strong")].find((el) =>
		el.textContent.endsWith("Treffer"),
	);
	return {
		card: find("article"),
		checkbox: find('article input[type="checkbox"]'),
		values: find("article dl"),
		hits: box(hits)?.slice(0, 2) ?? null,
		model: find('input[aria-label="Modell"]'),
		kind: find('[role="combobox"]'),
		north: labelled("Nord · Lesen"),
		editor: labelled("Nord · Prüfen"),
		south: labelled("Süd · Lesen"),
		search: labelled("Suchen"),
		clear: labelled("Filter löschen"),
		compare: labelled("Zwei Modelle vergleichen"),
		reset: labelled("Demo zurücksetzen"),
		scroll: [scrollX, scrollY],
		overflow: document.documentElement.scrollWidth > innerWidth,
	};
}

async function assertEscapeClosesSelect(page) {
	const kind = page.getByRole("combobox", { name: "Bauart" });
	const option = page.getByRole("option", { name: "Koppler", exact: true });
	await kind.focus();
	const before = await page.evaluate(geometry);
	const value = await kind.textContent();
	await page.keyboard.press("Enter");
	await option.waitFor();
	assert.deepEqual(await page.evaluate(geometry), before);
	await page.keyboard.press("Escape");
	await option.waitFor({ state: "hidden" });
	assert.equal(await kind.textContent(), value);
	await page.waitForFunction(
		() => document.activeElement?.getAttribute("role") === "combobox",
	);
	assert.deepEqual(await page.evaluate(geometry), before);
}

// Expects an unfiltered "Nord · Lesen" page and leaves it in that role.
async function assertRoleSwitchHoldsStill(page) {
	// A small offset exposes jumps back to the top.
	await page.evaluate(() => scrollTo(0, 40));
	const before = await page.evaluate(geometry);
	for (const [key, value] of Object.entries(before))
		assert.notEqual(value, null, "Missing element: " + key);
	assert.equal(before.overflow, false);
	for (const name of [
		"Nord · Prüfen",
		"Süd · Lesen",
		"Nord · Prüfen",
		"Nord · Lesen",
	]) {
		// Sample every frame so that transient jumps count too.
		await page.evaluate(`(() => {
			const read = ${geometry};
			const seen = (window.__frames = new Set());
			const sample = () => {
				if (window.__frames !== seen) return;
				seen.add(JSON.stringify(read()));
				requestAnimationFrame(sample);
			};
			sample();
		})()`);
		await page.getByRole("button", { name, exact: true }).click();
		await page.waitForFunction(
			({ name, cards, first, editable }) => {
				const items = [...document.querySelectorAll("article")];
				const buttons = [...document.querySelectorAll("button")];
				return (
					items.length === cards &&
					items[0].textContent.includes(first) &&
					buttons.some(
						(el) =>
							el.textContent.trim() === name &&
							el.getAttribute("aria-pressed") === "true",
					) &&
					buttons.some((el) =>
						["Freigeben", "Zurückstellen"].includes(el.textContent.trim()),
					) === editable
				);
			},
			{ name, ...roles[name] },
		);
		await page.waitForTimeout(250);
		const frames = await page.evaluate(() => {
			const seen = [...(window.__frames ?? [])];
			window.__frames = null;
			return seen;
		});
		assert(frames.length, "Role change reloaded the document: " + name);
		for (const frame of frames)
			assert.deepEqual(
				JSON.parse(frame),
				before,
				"Layout moved switching to " + name,
			);
		assert.deepEqual(await page.evaluate(geometry), before);
	}
	await page.evaluate(() => scrollTo(0, 0));
}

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
		ignoreDefaultArgs: ["--hide-scrollbars"],
		handleSIGINT: false,
		handleSIGTERM: false,
		handleSIGHUP: false,
	});
	const abort = () => void browser.close();
	signal.addEventListener("abort", abort, { once: true });
	try {
		signal.throwIfAborted();
		const page = await browser.newPage({
			viewport: { width: 1250, height: 680 },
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
			await tour(page, address);
			await assertEscapeClosesSelect(page);
			await assertRoleSwitchHoldsStill(page);
			await page.getByLabel("Modell", { exact: true }).fill("draft");
			await click("Filter löschen");
			assert.equal(
				await page.getByLabel("Modell", { exact: true }).inputValue(),
				"",
			);
			await page.getByLabel("Modell", { exact: true }).fill("nx");
			await page.getByRole("combobox", { name: "Bauart" }).click();
			await page.getByRole("option", { name: "Koppler", exact: true }).click();
			await click("Suchen");
			await see("2 Treffer");
		});
		await check("Compare two components", async () => {
			for (const id of ["NX-410", "NX-420"]) await page.getByLabel(id).check();
			await click("Zwei Modelle vergleichen");
			await see("Differenz der Dämpfung: 0,14 dB");
		});
		await check("Changing labs invalidates comparison", async () => {
			await page.evaluate(() => scrollTo(0, 40));
			const before = await page.evaluate(geometry);
			assert.equal(before.scroll[1], 40);
			await click("Süd · Lesen");
			await see("Kein Zugriff auf diesen Vergleich mit der aktiven Rolle.");
			await see("0 Treffer");
			const after = await page.evaluate(geometry);
			assert.deepEqual(after.scroll, before.scroll);
			assert.deepEqual(after.hits, before.hits);
			assert.deepEqual(after.kind, before.kind);
			assert.equal(await page.locator("article").count(), 0);
		});
		await check("Mixed direct URL discloses no foreign record", async () => {
			await page.goto(address + "/?id=101&id=201");
			await see("3 Treffer");
			await see("Kein Zugriff auf diesen Vergleich mit der aktiven Rolle.");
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
			phone.setDefaultTimeout(6000);
			phone.on("pageerror", (e) => errors.push(e.message));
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
			await assertEscapeClosesSelect(phone);
			await assertRoleSwitchHoldsStill(phone);
			await tour(phone, address);
			await phone.goto(address + "/?id=101&id=102");
			await phone.getByText("NX-410 und NX-420").waitFor();
			await assertRoleSwitchHoldsStill(phone);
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
