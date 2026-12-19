"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { decideApprovalAction } from "../actions";

const RESULT: Record<string, string> = {
  approved: "Aprovada",
  rejected: "Rejeitada",
  expired: "Aprovação expirada",
};

export function DecideButtons({ id }: { id: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  async function decide(d: "approve" | "reject") {
    setLoading(true);
    try {
      const { status } = await decideApprovalAction(id, d);
      // Report what was recorded, not what was clicked: the approval may have
      // expired or been decided by someone else in the meantime.
      const wanted = d === "approve" ? "approved" : "rejected";
      if (status === wanted) toast.success(RESULT[status]);
      else toast.warning(`Sua decisão não foi registrada. ${RESULT[status] ?? status}.`);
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
