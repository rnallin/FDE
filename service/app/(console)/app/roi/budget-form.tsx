"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { upsertBudgetAction, deleteBudgetAction } from "../actions";

type Budget = {
  id: string;
  department: string;
  monthlyLimitUsd: string;
  alertPct: number;
};

export function BudgetForm({
  budgets,
  editable,
}: {
  budgets: Budget[];
  editable: boolean;
}) {
  const [dept, setDept] = useState("");
  const [limit, setLimit] = useState("");
  const [pct, setPct] = useState("80");
  return (
    <div className="space-y-3">
      <ul className="space-y-1 text-sm">
        {budgets.map((b) => (
          <li key={b.id} className="flex items-center gap-3">
            <span className="w-40 font-medium">{b.department}</span>
            <span>US$ {Number(b.monthlyLimitUsd).toFixed(0)}/mês</span>
            <span className="text-neutral-500">alerta em {b.alertPct}%</span>
            {editable && (
              <Button
                size="sm"
                variant="outline"
                className="ml-auto"
                onClick={async () => {
                  await deleteBudgetAction(b.id);
                  toast.success("Orçamento removido");
                }}
              >
                Excluir
              </Button>
            )}
          </li>
        ))}
        {budgets.length === 0 && (
          <li className="text-neutral-500">Nenhum orçamento definido.</li>
        )}
      </ul>
      {editable && (
        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <Input
            className="w-44"
            placeholder="Geral ou departamento"
            value={dept}
            onChange={(e) => setDept(e.target.value)}
          />
          <Input
            className="w-36"
            placeholder="Limite US$/mês"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
          <Input
            className="w-24"
            placeholder="Alerta %"
            value={pct}
            onChange={(e) => setPct(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!dept || !limit}
            onClick={async () => {
              const monthlyLimitUsd = Number(limit.replace(",", "."));
              if (!Number.isFinite(monthlyLimitUsd) || monthlyLimitUsd < 0) {
                toast.error("Informe o limite em dólares, por exemplo 50");
                return;
              }
              try {
                await upsertBudgetAction({
                  department: dept,
                  monthlyLimitUsd,
                  alertPct: Number(pct) || 80,
                });
                toast.success("Orçamento salvo");
                setDept("");
                setLimit("");
              } catch {
                toast.error("Não foi possível salvar o orçamento.");
              }
            }}
          >
            Salvar orçamento
          </Button>
        </div>
      )}
    </div>
  );
}
