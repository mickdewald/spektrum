"use client";

// shadcn/ui Select (New York, MIT), adapted to the catalog's CSS tokens.
// https://ui.shadcn.com/r/styles/new-york-v4/select.json
import * as SelectPrimitive from "@radix-ui/react-select";
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react";

const kinds = ["Filter", "Koppler", "Isolator"];
const all = "Alle Bauarten";

export function KindSelect({
	value,
	onChange,
}: {
	value: string;
	onChange: (value: string) => void;
}) {
	const choice = kinds.includes(value) ? value : all;
	return (
		<>
			<input type="hidden" name="kind" value={choice === all ? "" : choice} />
			<SelectPrimitive.Root value={choice} onValueChange={onChange}>
				<SelectPrimitive.Trigger aria-label="Bauart" data-slot="select-trigger">
					<SelectPrimitive.Value>{choice}</SelectPrimitive.Value>
					<SelectPrimitive.Icon asChild>
						<ChevronDownIcon size={16} />
					</SelectPrimitive.Icon>
				</SelectPrimitive.Trigger>
				<SelectPrimitive.Portal>
					<SelectPrimitive.Content
						position="popper"
						align="start"
						sideOffset={5}
						collisionPadding={10}
						data-slot="select-content"
					>
						<SelectPrimitive.ScrollUpButton>
							<ChevronUpIcon size={16} />
						</SelectPrimitive.ScrollUpButton>
						<SelectPrimitive.Viewport>
							{[all, ...kinds].map((label) => (
								<SelectPrimitive.Item
									data-slot="select-item"
									key={label}
									value={label}
								>
									<SelectPrimitive.ItemText>{label}</SelectPrimitive.ItemText>
									<SelectPrimitive.ItemIndicator>
										<CheckIcon size={16} />
									</SelectPrimitive.ItemIndicator>
								</SelectPrimitive.Item>
							))}
						</SelectPrimitive.Viewport>
						<SelectPrimitive.ScrollDownButton>
							<ChevronDownIcon size={16} />
						</SelectPrimitive.ScrollDownButton>
					</SelectPrimitive.Content>
				</SelectPrimitive.Portal>
			</SelectPrimitive.Root>
		</>
	);
}
