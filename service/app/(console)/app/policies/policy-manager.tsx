"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ruleSchema } from "@/lib/governance/policy";
import {
  createPolicyAction,
  updatePolicyAction,
  deletePolicyAction,
  simulatePolicyAction,
} from "../actions";

type Policy = {
  id: string;
  name: string;
  enabled: boolean;
  rule: unknown;
};

const EXAMPLE = `{
  "effect": "require_approval",
  "when": { "toolKind": "write", "minValueBrl": 10000 },
  "reason": "Escritas acima de R$10 mil precisam de aprovação."
}`;

export function PolicyManager({
  policies,
  editable,
}: {
  policies: Policy[];
  editable: boolean;
}) {
  const [name, setName] = useState("");
  const [ruleJson, setRuleJson] = useState(EXAMPLE);
  const parsed = (() => {
    try {
      return { ok: true as const, rule: ruleSchema.parse(JSON.parse(ruleJson)) };
    } catch (e) {
      return { ok: false as const, error: String(e) };
    }
  })();

  const [sim, setSim] = useState({
    tool: "create_invoice",
    kind: "write" as "read" | "write",
    system: "ERP",
    valueBrl: "",
    autonomyLevel: 2,
    argsJson: "{}",
  });
  const [simResult, setSimResult] = useState<{
    effect: string;
    explanation: string;
  } | null>(null);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3">
        {policies.map((p) => (
          <Card key={p.id}>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">{p.name}</CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant={p.enabled ? "default" : "secondary"}>
                  {p.enabled ? "ativa" : "desativada"}
                </Badge>
                {editable && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await updatePolicyAction(p.id, { enabled: !p.enabled });
                        toast.success(p.enabled ? "Desativada" : "Ativada");
                      }}
                    >
                      {p.enabled ? "Desativar" : "Ativar"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await deletePolicyAction(p.id);
                        toast.success("Política removida");
                      }}
                    >
                      Excluir
                    </Button>
                  </>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <pre className="overflow-x-auto rounded bg-neutral-100 p-3 text-xs">
                {JSON.stringify(p.rule, null, 2)}
              </pre>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-6">
        {editable && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Nova política</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="pname">Nome</Label>
                <Input
                  id="pname"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: aprovar escritas acima de R$10 mil"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="prule">Regra (JSON)</Label>
                <textarea
                  id="prule"
                  className="h-40 w-full rounded-md border bg-white p-2 font-mono text-xs"
                  value={ruleJson}
                  onChange={(e) => setRuleJson(e.target.value)}
                />
                {!parsed.ok && (
                  <p className="text-xs text-red-600">JSON/regra inválida</p>
                )}
              </div>
              <Button
                disabled={!parsed.ok || !name}
                onClick={async () => {
                  if (!parsed.ok) return;
                  await createPolicyAction({ name, rule: parsed.rule });
                  toast.success("Política criada");
                  setName("");
                }}
              >
                Criar política
              </Button>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Simular</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Ferramenta</Label>
                <Input
                  value={sim.tool}
                  onChange={(e) => setSim({ ...sim, tool: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Kind</Label>
                <select
                  className="w-full rounded-md border bg-white p-2 text-sm"
                  value={sim.kind}
                  onChange={(e) =>
                    setSim({ ...sim, kind: e.target.value as "read" | "write" })
                  }
                >
                  <option value="read">read</option>
                  <option value="write">write</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Sistema</Label>
                <Input
                  value={sim.system}
                  onChange={(e) => setSim({ ...sim, system: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>valueBrl (opcional)</Label>
                <Input
                  value={sim.valueBrl}
                  onChange={(e) => setSim({ ...sim, valueBrl: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Autonomia</Label>
                <select
                  className="w-full rounded-md border bg-white p-2 text-sm"
                  value={sim.autonomyLevel}
                  onChange={(e) =>
                    setSim({ ...sim, autonomyLevel: Number(e.target.value) })
                  }
                >
                  {[1, 2, 3].map((l) => (
                    <option key={l} value={l}>
                      L{l}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Args (JSON)</Label>
              <textarea
                className="h-20 w-full rounded-md border bg-white p-2 font-mono text-xs"
                value={sim.argsJson}
                onChange={(e) => setSim({ ...sim, argsJson: e.target.value })}
              />
            </div>
            <Button
              variant="outline"
              onClick={async () => {
                let args: Record<string, unknown> = {};
                try {
                  args = JSON.parse(sim.argsJson);
                } catch {
                  return toast.error("Args JSON inválido");
                }
                if (sim.valueBrl) args.valueBrl = Number(sim.valueBrl);
                const r = await simulatePolicyAction({
                  tool: sim.tool,
                  kind: sim.kind,
                  system: sim.system || undefined,
                  args,
                  autonomyLevel: sim.autonomyLevel,
                });
                setSimResult(r);
              }}
            >
              Simular
            </Button>
            {simResult && (
              <div className="rounded-md border p-3 text-sm">
                <Badge
                  variant={
                    simResult.effect === "deny"
                      ? "destructive"
                      : simResult.effect === "require_approval"
                        ? "secondary"
                        : "default"
                  }
                >
                  {simResult.effect}
                </Badge>
                <p className="mt-2 text-neutral-700">{simResult.explanation}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
