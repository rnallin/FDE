"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setAgentStatusAction } from "../actions";

export function AgentToggle({ id, next }: { id: string; next: "active" | "paused" }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        try {
          await setAgentStatusAction(id, next);
          toast.success(next === "active" ? "Agente ativado" : "Agente pausado");
          router.refresh();
        } catch (e) {
          toast.error(String(e));
        } finally {
          setLoading(false);
        }
      }}
    >
      {next === "paused" ? "Pausar" : "Ativar"}
    </Button>
  );
}
