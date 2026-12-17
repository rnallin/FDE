"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { startAuditAction } from "./actions";

export function StartAuditButton() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  return (
    <Button
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        try {
          const run = await startAuditAction();
          toast.success(
            run.status === "awaiting_approval"
              ? "Auditoria pausada — aprove o plano"
              : `Auditoria: ${run.status}`,
          );
          router.push(`/app/runs/${run.id}`);
        } catch (e) {
          toast.error(String(e));
        } finally {
          setLoading(false);
        }
      }}
    >
      {loading ? "Rodando…" : "Iniciar auditoria"}
    </Button>
  );
}
