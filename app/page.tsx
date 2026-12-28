import { cookies } from "next/headers";
import { search, lookup, view, views } from "../db/catalog";
import { changes } from "./session";
import { changeView, toggle, reset } from "./actions";

type Params = Record<string, string | string[] | undefined>;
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
	for (const row of rows) row.approved = state.get(row.id) ?? row.approved;
	return (
		<main>
			<header>
				<b>
					<i /> Spektrum
				</b>
				<span>LABORDEMO &nbsp; / &nbsp; SYNTHETISCHE DATEN</span>
			</header>
			<section>
				<div>
					<small>PHOTONIK &nbsp; / &nbsp; KATALOG</small>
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
			<form className="filter" key={q + ":" + kind}>
				<input
					aria-label="Modell"
					name="q"
					maxLength={60}
					defaultValue={q}
					placeholder="Modell suchen, z. B. NX"
				/>
				<select aria-label="Bauart" name="kind" defaultValue={kind}>
					<option value="">Alle Bauarten</option>
					{["Filter", "Koppler", "Isolator"].map((x) => (
						<option key={x}>{x}</option>
					))}
				</select>
				<button className="primary">Suchen</button>
				<a href="/">Filter löschen</a>
			</form>
			{ids.length > 0 && (
				<aside>
					{pair.length === 2 ? (
						<>
							<small>DIREKTVERGLEICH</small>
							<h2>
								{pair[0].model} und {pair[1].model}
							</h2>
							<p>
								Wellenlänge: {pair[0].nm} / {pair[1].nm} nm · Einfügedämpfung:{" "}
								{pair[0].loss} / {pair[1].loss} dB
							</p>
							<strong>
								Differenz der Dämpfung:{" "}
								{Math.abs(Number(pair[0].loss) - Number(pair[1].loss)).toFixed(
									2,
								)}{" "}
								dB
							</strong>
						</>
					) : (
						"Bitte zwei zugängliche Modelle auswählen."
					)}
				</aside>
			)}
			<form id="compare">
				<input type="hidden" name="q" value={q} />
				<input type="hidden" name="kind" value={kind} />
			</form>
			<div className="bar">
				<strong>{rows.length} Treffer</strong>
				<button form="compare">Zwei Modelle vergleichen</button>
			</div>
			<div className="grid" key={v + JSON.stringify(params)}>
				{rows.map((r) => (
					<article key={r.id}>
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
						<span>{r.kind}</span>
						<p>
							{r.nm} nm &nbsp; / &nbsp; {r.loss} dB
						</p>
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
			</div>
			{!rows.length && <p>Kein Modell gefunden. Bitte die Filter ändern.</p>}
			<div className="end">
				<p className="note">
					Die Demo-Rolle ist frei wählbar. PostgreSQL begrenzt den Zugriff jeder
					Rolle auf ihr Labor. Änderungen gelten nur in diesem Browser für 30
					Minuten.
				</p>
				<form action={reset}>
					<button>Demo zurücksetzen</button>
				</form>
			</div>
			<nav>
				<a href="https://github.com/mickdewald/spektrum">Quellcode ↗</a>
				<a href="https://michaeldewald.com/work/spektrum">Zum Projekt ↗</a>
			</nav>
		</main>
	);
}
