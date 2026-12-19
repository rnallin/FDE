"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { saveBriefingAction, createConnectorAction } from "../actions";

const HUMAN_API_QUESTIONS = [
  { key: "whyThisWay", q: "Por que vocês fazem desse jeito hoje?" },
  { key: "whoDecides", q: "Quem decide quando algo dá errado?" },
  { key: "theaterStep", q: "Qual etapa do processo é puro teatro?" },
  { key: "exceptionPath", q: "O que acontece numa exceção?" },
  { key: "frequency", q: "Com que frequência esse processo roda?" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);

  async function saveBriefing(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const answers: Record<string, unknown> = {
      hourlyCostBrl: Number(fd.get("hourlyCostBrl")) || undefined,
    };
    for (const { key } of HUMAN_API_QUESTIONS) {
      answers[key] = String(fd.get(key) ?? "");
    }
    try {
      await saveBriefingAction({
        companyName: String(fd.get("companyName")),
        industry: String(fd.get("industry")),
        headcount: Number(fd.get("headcount")) || undefined,
        pains: String(fd.get("pains")),
        goals: String(fd.get("goals")),
        answers,
      });
      setStep(2);
    } catch (err) {
      toast.error(String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Onboarding</h1>
      <ol className="flex gap-4 text-sm">
        {["Briefing", "Conectar fontes", "Auditoria"].map((s, i) => (
          <li
            key={s}
            className={step === i + 1 ? "font-semibold" : "text-neutral-400"}
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Conte sobre sua operação</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveBriefing} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="companyName">Empresa</Label>
                  <Input id="companyName" name="companyName" required />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="industry">Setor</Label>
                  <Input id="industry" name="industry" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="headcount">Nº de funcionários</Label>
                  <Input id="headcount" name="headcount" type="number" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="hourlyCostBrl">Custo/hora (R$)</Label>
                  <Input id="hourlyCostBrl" name="hourlyCostBrl" type="number" min="1" step="0.01" />
                  <p className="text-xs text-muted-foreground">
                    Com encargos. Em branco, usamos R$ 46,35, calculado com o Novo CAGED de 2025.
                  </p>
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="pains">Dores da operação</Label>
                <Textarea id="pains" name="pains" placeholder="propostas lentas, triagem manual…" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="goals">Objetivos</Label>
                <Textarea id="goals" name="goals" />
              </div>
              <div className="space-y-3 border-t pt-4">
                <p className="text-sm font-medium">As 5 perguntas do FDE</p>
                {HUMAN_API_QUESTIONS.map(({ key, q }) => (
                  <div key={key} className="space-y-1">
                    <Label htmlFor={key}>{q}</Label>
                    <Input id={key} name={key} />
                  </div>
                ))}
              </div>
              <Button disabled={loading}>{loading ? "Salvando…" : "Continuar"}</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Conectar fontes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-neutral-600">
              Conecte sistemas via CSV, Postgres, OpenAPI ou MCP — ou use os
              dados de demonstração da Acme Distribuidora.
            </p>
            <div className="flex gap-3">
              <Button
                disabled={loading}
                onClick={async () => {
                  setLoading(true);
                  try {
                    await createConnectorAction({
                      type: "demo",
                      name: "Dados de demonstração (Acme)",
                    });
                    toast.success("Conector demo adicionado");
                    setStep(3);
                  } catch (e) {
                    toast.error(String(e));
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                Usar dados de demonstração (Acme)
              </Button>
              <Button variant="outline" onClick={() => router.push("/app/connectors")}>
                Configurar conectores
              </Button>
            </div>
            <Button variant="ghost" onClick={() => setStep(3)}>
              Pular →
            </Button>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Tudo pronto</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-neutral-600">
              O agente vai mapear a operação, ranquear oportunidades em R$ e
              pausar para sua aprovação antes de qualquer deploy.
            </p>
            <Button onClick={() => router.push("/app")}>Ir para a visão geral</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
