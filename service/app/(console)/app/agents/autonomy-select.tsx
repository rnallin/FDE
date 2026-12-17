"use client";

import { useState } from "react";
import { toast } from "sonner";
import { setAutonomyAction } from "../actions";

const HINT: Record<number, string> = {
  1: "L1: só executa ferramentas da allowlist, sem decisões.",
  2: "L2: toda escrita pede aprovação humana.",
  3: "L3: autônomo dentro das políticas (eval pass^k ≥ 0.95, risco ≠ alto).",
};

export function AutonomySelect({
  id,
  level,
  allowedActions,
  editable,
  l3Eligible,
}: {
  id: string;
  level: number;
  allowedActions: string[];
  editable: boolean;
  l3Eligible: boolean;
}) {
  const [value, setValue] = useState(level);
  const [allow, setAllow] = useState(allowedActions.join(", "));
  return (
    <div className="flex items-center gap-2" title={HINT[value]}>
      <select
        className="rounded-md border bg-white p-1.5 text-xs"
        value={value}
        disabled={!editable}
        onChange={async (e) => {
          const l = Number(e.target.value) as 1 | 2 | 3;
          try {
            await setAutonomyAction(
              id,
              l,
              allow
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            );
            setValue(l);
            toast.success(`Autonomia L${l} aplicada`);
          } catch (err) {
            toast.error(String(err));
          }
        }}
      >
        <option value={1}>L1</option>
        <option value={2}>L2</option>
        <option
          value={3}
          disabled={!l3Eligible}
          title={l3Eligible ? HINT[3] : "Requer eval pass^k ≥ 0.95 e risco ≠ alto"}
        >
          L3
        </option>
      </select>
      {value === 1 && editable && (
        <input
          className="w-44 rounded-md border bg-white p-1.5 text-xs"
          placeholder="ferramentas permitidas (vírgula)"
          value={allow}
          onChange={(e) => setAllow(e.target.value)}
          onBlur={async () => {
            try {
              await setAutonomyAction(
                id,
                1,
                allow
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              );
              toast.success("Allowlist salva");
            } catch (err) {
              toast.error(String(err));
            }
          }}
        />
      )}
      <span className="hidden max-w-56 text-xs text-neutral-500 lg:inline">
        {HINT[value]}
      </span>
    </div>
  );
}
