"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { acknowledgeAlertAction, saveMonitorAction } from "../actions";

type ReauditEvery = "never" | "weekly" | "monthly" | "quarterly";

export function MonitorForm({
  initial,
  editable,
}: {
  initial: { enabled: boolean; reauditEvery: ReauditEvery; hasSlack: boolean };
  editable: boolean;
}) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [reauditEvery, setReauditEvery] = useState<ReauditEvery>(initial.reauditEvery);
  const [webhook, setWebhook] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(slackWebhookUrl?: string) {
    setSaving(true);
    try {
      const res = await saveMonitorAction({ enabled, reauditEvery, slackWebhookUrl });
      if (res.error) toast.error(res.error);
      else {
        toast.success("Monitoramento salvo");
        setWebhook("");
      }
    } catch {
      toast.error("Não foi possível salvar. Tente de novo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="max-w-xl space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save(webhook || undefined);
      }}
    >
      <fieldset disabled={!editable || saving} className="space-y-4">
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          <span>
            <span className="font-medium">Verificar os indicadores todo dia</span>
            <span className="block text-neutral-500">
              Calculado por código: não chama modelo e não gasta token.
            </span>
          </span>
        </label>
        <div className="space-y-1">
          <Label htmlFor="reauditEvery">Refazer a auditoria completa</Label>
          <select
            id="reauditEvery"
            value={reauditEvery}
            onChange={(e) => setReauditEvery(e.target.value as ReauditEvery)}
            className="block h-9 rounded-md border border-neutral-300 bg-white px-2 text-sm"
          >
            <option value="never">Nunca</option>
            <option value="weekly">Toda semana</option>
            <option value="monthly">Todo mês (30 dias)</option>
            <option value="quarterly">Todo trimestre (91 dias)</option>
          </select>
          <p className="text-xs text-neutral-500">
            Chama o modelo, dentro do orçamento, e para na sua aprovação do plano.
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="slack">
            Alertas no Slack {initial.hasSlack && "(canal configurado)"}
          </Label>
          <Input
            id="slack"
            type="password"
            autoComplete="off"
            value={webhook}
            onChange={(e) => setWebhook(e.target.value)}
            placeholder={
              initial.hasSlack ? "Deixe em branco para manter" : "https://hooks.slack.com/services/…"
            }
          />
          <p className="text-xs text-neutral-500">
            Opcional. Cole um Incoming Webhook; ele fica criptografado. Sem ele, os alertas aparecem
            só aqui.
          </p>
        </div>
        {editable && (
          <div className="flex gap-2">
            <Button type="submit">Salvar</Button>
            {initial.hasSlack && (
              <Button type="button" variant="outline" onClick={() => void save("")}>
                Remover Slack
              </Button>
            )}
          </div>
        )}
      </fieldset>
      {!editable && (
        <p className="text-xs text-neutral-500">Só admin ou owner pode mudar a agenda.</p>
      )}
    </form>
  );
}

export function AcknowledgeButton({ id }: { id: string }) {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        try {
          await acknowledgeAlertAction(id);
          toast.success("Alerta marcado como visto");
        } catch {
          toast.error("Não foi possível marcar o alerta.");
        } finally {
          setLoading(false);
        }
      }}
    >
      Marcar como visto
    </Button>
  );
}
