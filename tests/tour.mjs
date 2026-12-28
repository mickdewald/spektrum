import assert from "node:assert/strict";

export async function tour(page, address) {
	await page.goto(address);
	const guide = page.getByRole("region", { name: "Geführte Demo" });
	const click = (name) =>
		guide.getByRole("button", { name, exact: true }).click();
	const expectStep = async (text) => {
		await guide.getByText(text, { exact: true }).waitFor();
		assert.equal(
			await page.evaluate(
				() => document.documentElement.scrollWidth > innerWidth,
			),
			false,
		);
		assert.equal(
			await page
				.locator("section")
				.evaluate((el) => el.getBoundingClientRect().top + scrollY),
			top,
		);
	};
	const top = await page
		.locator("section")
		.evaluate((el) => el.getBoundingClientRect().top + scrollY);
	await guide.locator("summary").click();
	await guide.getByText("Next.js 16 · App Router").waitFor();
	assert.equal(await guide.locator("details a").count(), 4);
	await guide.locator("summary").click();
	await click("Rundgang starten");
	await expectStep("NX-410 und NX-420");
	await page.getByText("Differenz der Dämpfung: 0,14 dB", { exact: true }).waitFor();
	const link = page.url();
	await click("Zu Labor Süd");
	await expectStep("Gleicher Link, kein Zugriff");
	await page.getByText("Kein Zugriff auf diesen Vergleich mit der aktiven Rolle.", { exact: true }).waitFor();
	assert.equal(page.url(), link);
	await page.reload();
	await expectStep("Gleicher Link, kein Zugriff");
	assert(!(await page.content()).includes("NX-410"));
	assert(!(await page.content()).includes("NX-420"));
	await click("In Nord prüfen");
	await expectStep("Freigabe im Labor Nord");
	await click("NX-420 freigeben");
	await expectStep("NX-420 ist freigegeben");
	await page.reload();
	await expectStep("NX-420 ist freigegeben");
	await guide.getByRole("link", { name: "Zum Katalog" }).click();
	await guide.getByText("Rundgang starten").waitFor();
	const other = page.locator("article").filter({ hasText: "NX-410" });
	await other.getByRole("button", { name: "Zurückstellen" }).click();
	await other.getByText("In Prüfung", { exact: true }).waitFor();
	await click("Rundgang starten");
	await click("Zu Labor Süd");
	await click("In Nord prüfen");
	await expectStep("Freigabe im Labor Nord");
	await guide.getByRole("button", { name: "NX-420 freigeben" }).waitFor();
	await other.getByText("In Prüfung", { exact: true }).waitFor();
	await guide.getByRole("link", { name: "Rundgang beenden" }).click();
	await guide.getByText("Rundgang starten").waitFor();
	await page.getByText("Demo zurücksetzen", { exact: true }).click();
	await page.locator('button[value="north"][aria-pressed=true]').waitFor();
}
