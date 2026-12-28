"use server";
import { approvalId, tourUrl } from "./tour-config";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { approve, view } from "../db/catalog";
import { changes, preferences } from "./session";

export async function changeView(data: FormData) {
	(await cookies()).set("perspective", view(data.get("view")), preferences);
	revalidatePath("/");
}

export async function reset() {
	const jar = await cookies();
	jar.delete("perspective");
	jar.delete("decisions");
	redirect("/");
}

export async function toggle(data: FormData) {
	const jar = await cookies();
	const v = view(jar.get("perspective")?.value);
	const id = Number(data.get("id"));
	const value = data.get("next");
	if (
		v !== "editor" ||
		!Number.isSafeInteger(id) ||
		id < 1 ||
		id > 2147483647 ||
		(value !== "true" && value !== "false")
	)
		return;
	const [row] = await approve(v, id, value === "true");
	if (!row) return;
	const state = await changes();
	state.set(row.id, row.approved);
	await saveChanges(state);
	revalidatePath("/");
}

async function saveChanges(state: Map<number, boolean>) {
	const jar = await cookies();
	if (!state.size) {
		jar.delete("decisions");
		return;
	}
	jar.set(
		"decisions",
		Array.from(state, ([key, flag]) => key + ":" + Number(flag)).join(","),
		preferences,
	);
}

export async function startTour() {
	const state = await changes();
	if (state.delete(approvalId)) await saveChanges(state);
	(await cookies()).set("perspective", "north", preferences);
	redirect(tourUrl);
}
