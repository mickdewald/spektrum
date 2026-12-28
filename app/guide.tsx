import { approvalId } from "./tour-config";
import {
	ArrowRight,
	ChevronDown,
	CodeXml,
	Check,
	LockKeyhole,
	Play,
} from "lucide-react";
import Link from "next/link";
import type { View, lookup } from "../db/catalog";
import { changeView, startTour, toggle } from "./actions";
import "./guide.css";

type Pair = Awaited<ReturnType<typeof lookup>>;
const source = "https://github.com/mickdewald/spektrum/blob/main/";

function Technology() {
	return (
		<details className="technology">
			<summary>
				<CodeXml size={17} />
				Technik &amp; Tests
				<ChevronDown size={16} />
			</summary>
			<div className="explanation">
				<div>
					<h3>Next.js 16 · App Router</h3>
					<p>
						Die Server Component liest Filter und Modellnummern aus der URL.
						Eine Server Action wechselt die Demo-Rolle. React zeigt anschließend
						die Daten für diese Rolle.
					</p>
					<a href={source + "app/page.tsx"}>Katalog in TypeScript ansehen ↗</a>
				</div>
				<div>
					<h3>Drizzle ORM · PostgreSQL</h3>
					<p>
						Drizzle fragt beide Modelle über ihre IDs ab. Die Datenbankrolle
						bestimmt per Row Level Security (RLS), welche Zeilen PostgreSQL
						zurückgibt. Nur die Prüfrolle darf den Freigabestatus im eigenen
						Labor ändern.
					</p>
					<a href={source + "db/catalog.ts"}>Abfrage ↗</a> ·{" "}
					<a href={source + "db/catalog.sql"}>SQL-Regeln ↗</a>
				</div>
				<div>
					<h3>PostgreSQL · Playwright</h3>
					<p>
						Tests mit getrennten Datenbankzugängen prüfen Lese- und
						Schreibrechte. Im Browser prüft Playwright unter anderem, dass ein
						direkter Link keine fremden Modelldaten preisgibt.
					</p>
					<a href={source + "tests/verify.mjs"}>
						Automatisierte Tests ansehen ↗
					</a>
				</div>
			</div>
			<p className="scope">
				Die Rollen sind zum Ausprobieren frei wählbar. Eine echte Anmeldung ist
				nicht Teil dieser Arbeitsprobe. Nach der Rechteprüfung nimmt die
				Datenbank die Änderung zurück. Nur Ihr Browser merkt sich das Ergebnis.
			</p>
		</details>
	);
}

function Optics() {
	return (
		<svg
			className="optics"
			aria-hidden="true"
			viewBox="0 0 310 180"
			fill="none"
		>
			<defs>
				<linearGradient id="glass" x1="0" x2="1" y1="0" y2="0.35">
					<stop stopColor="#abfff3" stopOpacity=".06" />
					<stop offset="1" stopColor="#9befe8" stopOpacity=".3" />
				</linearGradient>
			</defs>
			<g stroke="#99dcd6" opacity=".22">
				<circle cx="142" cy="90" r="79" strokeDasharray="2 6" />
				<path d="M142 0V180M10 90H308" strokeDasharray="4 5" />
			</g>
			<path d="M0 90H103" stroke="#fff" strokeWidth="2" />
			<path
				d="M141 18 63 155H219Z"
				fill="url(#glass)"
				stroke="#bce6e6"
				strokeWidth="1.5"
			/>
			<path
				d="m141 18 15-6 79 136-16 7m-156 0 17-7h155"
				stroke="#92d9d3"
				opacity=".5"
			/>
			{["#ffc876", "#ffe5ae", "#99f1d7", "#53daca", "#70bef4"].map(
				(color, index) => (
					<path
						key={color}
						d={`M100 90 L${183 + index * 2} ${90 + index * 3} L310 ${43 + index * 24}`}
						stroke={color}
						strokeWidth="2.3"
					/>
				),
			)}
			<circle cx="100" cy="90" r="3" fill="white" />
		</svg>
	);
}

function Walkthrough({
	role,
	pair,
	approved,
}: {
	role: View;
	pair: Pair;
	approved: boolean;
}) {
	const target = pair.find((row) => row.id === approvalId);
	if (role === "south" || pair.length !== 2 || !target)
		return (
			<>
				<small>2 / 3 · Leserechte</small>
				<h2>Gleicher Link, kein Zugriff</h2>
				<p>
					Der Link ist unverändert. PostgreSQL gibt die Modelle aus Nord für
					Labor Süd nicht zurück. Wechseln Sie zur Prüfrolle in Nord, um eine
					Freigabe zu testen.
				</p>
				<form action={changeView}>
					<button name="view" value="editor">
						<LockKeyhole size={16} />
						In Nord prüfen
					</button>
				</form>
			</>
		);
	if (role === "north")
		return (
			<>
				<small>1 / 3 · Vergleich</small>
				<h2>
					{pair[0].model} und {pair[1].model}
				</h2>
				<p>
					Labor Nord sieht beide Koppler mit {pair[0].loss.replace(".", ",")}{" "}
					und {pair[1].loss.replace(".", ",")} dB Dämpfung. Was passiert, wenn
					Sie denselben Vergleich als Labor Süd öffnen?
				</p>
				<form action={changeView}>
					<button name="view" value="south">
						Zu Labor Süd <ArrowRight size={16} />
					</button>
				</form>
			</>
		);
	return (
		<>
			<small>3 / 3 · Schreibrechte</small>
			<h2>
				{approved
					? `${target.model} ist freigegeben`
					: "Freigabe im Labor Nord"}
			</h2>
			<p>
				{approved
					? "PostgreSQL hat die Änderung zugelassen. Die Demo nimmt sie danach zurück. Nur Ihr Browser merkt sich die Freigabe, damit andere Besucher unabhängig testen können."
					: `Sie sehen beide Modelle wieder. Als Prüfer in Nord dürfen Sie den Status von ${target.model} ändern. Alle anderen Felder bleiben schreibgeschützt.`}
			</p>
			{approved ? (
				<Link href="/" scroll={false} className="done">
					Zum Katalog <ArrowRight size={16} />
				</Link>
			) : (
				<form action={toggle}>
					<input type="hidden" name="id" value={target.id} />
					<button name="next" value="true">
						<Check size={16} />
						{target.model} freigeben
					</button>
				</form>
			)}
		</>
	);
}

export function Guide({
	role,
	pair,
	active,
	approved,
}: {
	role: View;
	pair: Pair;
	active: boolean;
	approved: boolean;
}) {
	return (
		<div className="guide" role="region" aria-label="Geführte Demo">
			<div className="guide-content">
				<div className="guide-step" aria-live="polite" aria-atomic="true">
					{active ? (
						<Walkthrough role={role} pair={pair} approved={approved} />
					) : (
						<>
							<small>Arbeitsprobe · Michael Dewald</small>
							<h2>Ein Katalog, zwei Labore. Wer sieht was?</h2>
							<p>
								Ich habe Spektrum gebaut, um zu zeigen, wie eine Datenbank
								Zugriffsrechte durchsetzt. Vergleichen Sie zwei fiktive
								Bauteile, wechseln Sie das Labor und testen Sie eine Freigabe.
							</p>
							<form action={startTour}>
								<button>
									<Play size={15} fill="currentColor" />
									Rundgang starten
								</button>
							</form>
						</>
					)}
				</div>
				{active && !(role === "editor" && approved) && (
					<Link className="leave" href="/" scroll={false}>
						Rundgang beenden
					</Link>
				)}
				<Optics />
			</div>
			<div className="guide-foot">
				<span>Next.js 16 · TypeScript · Drizzle ORM · PostgreSQL RLS</span>
				<Technology />
			</div>
		</div>
	);
}
