import { approvalId, referenceId } from "./tour-config";
import {
	ArrowUpRight,
	RotateCcw,
	Columns2,
	Split,
	ListFilter,
	MoveRight,
} from "lucide-react";
import Form from "next/form";

import { CatalogFrame } from "./catalog-frame";
import { Guide } from "./guide";
import { Filters } from "./filters";
import { cookies } from "next/headers";
import { search, lookup, view, views } from "../db/catalog";
import { changes } from "./session";
import { changeView, toggle, reset } from "./actions";

type Params = Record<string, string | string[] | undefined>;
const formatLoss = (value: string | number) =>
	(typeof value === "number" ? value.toFixed(2) : value).replace(".", ",");
export default async function Catalog({
	searchParams,
}: {
	searchParams: Promise<Params>;
}) {
	const params = await searchParams;
	const v = view((await cookies()).get("perspective")?.value);
	const q = typeof params.q === "string" ? params.q.trim().slice(0, 60) : "";
	const kind = typeof params.kind === "string" ? params.kind : "";
	const ids = [
		...new Set(
			[params.id ?? []]
				.flat()
				.map(Number)
				.filter((x) => Number.isSafeInteger(x) && x > 0 && x <= 2147483647),
		),
	];
	const [rows, pair, state] = await Promise.all([
		search(v, q, kind),
		lookup(v, ids.length === 2 ? ids : []),
		changes(),
	]);
	const touring =
		params.tour === "1" &&
		ids.length === 2 &&
		ids.includes(referenceId) &&
		ids.includes(approvalId);
	for (const row of rows) row.approved = state.get(row.id) ?? row.approved;
	return (
		<CatalogFrame>
			<header>
				<b>
					<i /> Spektrum
				</b>
				<nav>
					<a href="https://github.com/mickdewald/spektrum">
						Quellcode <ArrowUpRight />
					</a>
					<a href="https://michaeldewald.com/work/spektrum">
						Zum Projekt <ArrowUpRight />
					</a>
				</nav>
			</header>
			<Guide
				role={v}
				active={touring}
				pair={pair}
				approved={state.get(approvalId) ?? false}
			/>
			<section>
				<div>
					<small>Photonik · Labordemo</small>
					<h1>Optische Komponenten</h1>
				</div>
				<form action={changeView} aria-label="Demo-Rolle">
					{Object.entries(views).map(([key, label]) => (
						<button key={key} name="view" value={key} aria-pressed={key === v}>
							{label}
						</button>
					))}
				</form>
			</section>
			<Filters key={JSON.stringify([q, kind])} q={q} kind={kind} />
			<div className="note">
				<p>
					Die Rolle bestimmt, welche Testdaten Sie sehen. Änderungen bleiben 30
					Minuten in diesem Browser.
				</p>
				<form action={reset}>
					<button>
						<RotateCcw size={15} />
						Demo zurücksetzen
					</button>
				</form>
			</div>
			{ids.length > 0 && (
				<aside aria-live="polite">
					{pair.length === 2 ? (
						<>
							<small>DIREKTVERGLEICH</small>
							<h2>
								{pair[0].model} und {pair[1].model}
							</h2>
							<p>
								Wellenlänge: {pair[0].nm} / {pair[1].nm} nm · Einfügedämpfung:{" "}
								{formatLoss(pair[0].loss)} / {formatLoss(pair[1].loss)} dB
							</p>
							<strong>
								Differenz der Dämpfung:{" "}
								{formatLoss(Math.abs(Number(pair[0].loss) - Number(pair[1].loss)))}{" "}
								dB
							</strong>
						</>
					) : ids.length === 2 ? (
						"Kein Zugriff auf diesen Vergleich mit der aktiven Rolle."
					) : (
						"Bitte zwei zugängliche Modelle auswählen."
					)}
				</aside>
			)}
			<Form action="/" scroll={false} id="compare">
				<input type="hidden" name="q" value={q} />
				<input type="hidden" name="kind" value={kind} />
			</Form>
			<div className="bar">
				<strong>{rows.length} Treffer</strong>
				<button form="compare">
					<Columns2 size={16} />
					Zwei Modelle vergleichen
				</button>
			</div>
			<div className="grid" key={v + JSON.stringify(params)}>
				{rows.map((r) => (
					<article key={r.id}>
						<div className="model">
							<label>
								<input
									form="compare"
									type="checkbox"
									name="id"
									value={r.id}
									defaultChecked={pair.some((x) => x.id === r.id)}
								/>
								{r.model}
							</label>
							<span className="kind">
								{r.kind === "Koppler" ? (
									<Split />
								) : r.kind === "Filter" ? (
									<ListFilter />
								) : (
									<MoveRight />
								)}
								{r.kind}
							</span>
						</div>
						<dl>
							<div>
								<dt>Wellenlänge</dt>
								<dd>
									{r.nm} <span>nm</span>
								</dd>
							</div>
							<div>
								<dt>Dämpfung</dt>
								<dd>
									{formatLoss(r.loss)} <span>dB</span>
								</dd>
							</div>
						</dl>
						<footer>
							<em className={r.approved ? "yes" : ""}>
								{r.approved ? "Freigegeben" : "In Prüfung"}
							</em>
							{v === "editor" && (
								<form action={toggle}>
									<input type="hidden" name="id" value={r.id} />
									<button name="next" value={String(!r.approved)}>
										{r.approved ? "Zurückstellen" : "Freigeben"}
									</button>
								</form>
							)}
						</footer>
					</article>
				))}
				{!rows.length && <p>Kein Modell gefunden. Bitte die Filter ändern.</p>}
			</div>
		</CatalogFrame>
	);
}
