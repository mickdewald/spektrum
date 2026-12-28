"use client";

import type { ReactNode } from "react";

// A shorter result set can clamp scrollY before the next paint. Keep just
// the current viewport available, without reserving rows for absent cards.
export function CatalogFrame({ children }: { children: ReactNode }) {
	return (
		<main
			onSubmitCapture={(event) => {
				event.currentTarget.style.minHeight = `calc(100dvh + ${Math.max(0, Math.ceil(window.scrollY))}px)`;
			}}
		>
			{children}
		</main>
	);
}
