import { ZodError } from "zod";
import { BudgetExceededError } from "./governance/budget";
import { ForbiddenError } from "./governance/rbac";
import { ModelKeyError } from "./harness/context";

/**
 * Status and message that may leave the server. Only errors we wrote pass:
 * driver and database errors can quote SQL, parameters or addresses.
 */
export function publicError(e: unknown): { status: number; message: string } {
  if (e instanceof ForbiddenError) return { status: 403, message: e.message };
  if (e instanceof ZodError) return { status: 400, message: e.message };
  if (e instanceof BudgetExceededError) return { status: 402, message: e.message };
  if (e instanceof ModelKeyError) return { status: 409, message: e.message };
  if (e instanceof Error && e.name === "Error" && /^\S+( \S+){0,2} (não )?encontrad[oa]$/.test(e.message)) {
    return { status: 404, message: e.message };
  }
  console.error("[api]", e instanceof Error ? e.name : "error");
  return { status: 500, message: "internal error" };
}
