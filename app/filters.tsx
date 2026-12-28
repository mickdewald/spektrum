"use client";
import Form from "next/form";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { KindSelect } from "./kind-select";

export function Filters({ q, kind }: { q: string; kind: string }) {
	const router = useRouter();
	const [model, setModel] = useState(q);
	const [type, setType] = useState(kind);
	return (
		<Form action="/" scroll={false} className="filter">
			<div className="field">
				<Search size={18} />
				<input
					aria-label="Modell"
					name="q"
					maxLength={60}
					value={model}
					onChange={(event) => setModel(event.target.value)}
					placeholder="Modell suchen, z. B. NX"
				/>
			</div>
			<KindSelect value={type} onChange={setType} />
			<button className="primary">Suchen</button>
			<button
				type="button"
				className="clear"
				onClick={() => {
					setModel("");
					setType("");
					router.push("/", { scroll: false });
				}}
			>
				Filter löschen
			</button>
		</Form>
	);
}
