import { createContext, memo, useContext } from "react";
import { badges, type Risk } from "@/lib/coach";

export const Risks = createContext(new Map<string, Risk>());

export const RiskBadge = memo(function RiskBadge({ id }: { id: string }) {
  const item = useContext(Risks).get(id);
  if (!item) return null;
  const [label, color] = badges[item.risk];
  return <span role="img" title={item.reason} aria-label={label + ". " + item.reason}
    className={"inline-block px-2 text-sm font-semibold " + color}>{label}</span>;
});
