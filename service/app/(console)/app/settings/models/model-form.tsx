"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { updateModelSettingsAction } from "../../actions";

type Initial = {
  modelProvider: "anthropic" | "openai" | null;
  hasKey: boolean;
  keySuffix: string | null;
  modelReason: string;
  modelClassify: string;
  hourlyCostBrl: string;
};

export function ModelForm({
  initial,
  editable,
}: {
  initial: Initial;
  editable: boolean;
}) {
  const [provider, setProvider] = useState(initial.modelProvider ?? "");
  const [key, setKey] = useState("");
  const [reason, setReason] = useState(initial.modelReason);
  const [classify, setClassify] = useState(initial.modelClassify);
  const [hourly, setHourly] = useState(initial.hourlyCostBrl);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Configuração do modelo</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1">
          <Label>Provider</Label>
          <select
            className="w-full rounded-md border bg-white p-2 text-sm"
            value={provider}
            disabled={!editable}
            onChange={(e) => setProvider(e.target.value)}
          >
            <option value="">Padrão (env / mock)</option>
            <option value="anthropic">Anthropic</option>
            <option value="openai">OpenAI</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="mkey">
            API key {initial.hasKey && `(atual ••••${initial.keySuffix})`}
          </Label>
          <Input
            id="mkey"
            type="password"
            value={key}
            disabled={!editable}
            onChange={(e) => setKey(e.target.value)}
            placeholder={initial.hasKey ? "Deixe em branco para manter" : "sk-…"}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="mreason">Modelo reason</Label>
            <Input
              id="mreason"
              value={reason}
              disabled={!editable}
              onChange={(e) => setReason(e.target.value)}
              placeholder="claude-sonnet-4-5"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="mclass">Modelo classify</Label>
            <Input
              id="mclass"
              value={classify}
              disabled={!editable}
              onChange={(e) => setClassify(e.target.value)}
              placeholder="claude-haiku-4-5"
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="mhourly">Custo/hora (R$) — usado no ROI</Label>
          <Input
            id="mhourly"
            value={hourly}
            disabled={!editable}
            onChange={(e) => setHourly(e.target.value)}
            type="number"
            min="1"
            step="0.01"
            placeholder="Em branco: 46,35 (Novo CAGED 2025)"
          />
        </div>
        {editable && (
          <Button
            onClick={async () => {
              await updateModelSettingsAction({
                modelProvider: (provider || null) as
                  | "anthropic"
                  | "openai"
                  | null,
                modelKey: key || null,
                modelReason: reason || null,
                modelClassify: classify || null,
                hourlyCostBrl: hourly ? Number(hourly) : null,
              });
              toast.success("Configuração salva");
              setKey("");
            }}
          >
            Salvar
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
