import "./style.css";
import type { ReactNode } from "react";
export const metadata = {
	title: "Spektrum · Optische Komponenten",
	robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: ReactNode }) {
	return (
		<html lang="de">
			<body>{children}</body>
		</html>
	);
}
