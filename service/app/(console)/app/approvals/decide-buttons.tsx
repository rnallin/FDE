"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { decideApprovalAction } from "../actions";

export function DecideButtons({ id }: { id: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  async function decide(d: "approve" | "reject") {
    setLoading(true);
    try {
      await decideApprovalAction(id, d);
      toast.success(d === "approve" ? "Aprovado" : "Rejeitado");
      router.refresh();
    } catch (e) {
      toast.error(String(e));
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="flex gap-2">
      <Button size="sm" disabled={loading} onClick={() => decide("approve")}>
        Aprovar
      </Button>
      <Button
        size="sm"
        variant="destructive"
        disabled={loading}
        onClick={() => decide("reject")}
      >
        Rejeitar
      </Button>
    </div>
  );
}
