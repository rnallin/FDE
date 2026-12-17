"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  inviteMemberAction,
  updateMemberRoleAction,
  removeMemberAction,
} from "../../actions";
import type { Role } from "@/lib/governance/rbac";

const ROLES: Role[] = ["owner", "admin", "operator", "viewer"];

interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
}

export function MemberRow({
  member,
  canManage,
  isSelf,
}: {
  member: Member;
  canManage: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <li className="flex items-center justify-between px-6 py-3">
      <div>
        <p className="text-sm font-medium">
          {member.name} {isSelf && <span className="text-neutral-400">(você)</span>}
        </p>
        <p className="text-xs text-neutral-500">{member.email}</p>
      </div>
      <div className="flex items-center gap-2">
        {canManage && !isSelf ? (
          <select
            className="rounded border px-2 py-1 text-xs"
            value={member.role}
            disabled={loading}
            onChange={async (e) => {
              setLoading(true);
              try {
                await updateMemberRoleAction(member.id, e.target.value as Role);
                router.refresh();
              } catch (err) {
                toast.error(String(err));
              } finally {
                setLoading(false);
              }
            }}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        ) : (
          <Badge variant="secondary">{member.role}</Badge>
        )}
        {canManage && !isSelf && (
          <Button
            size="sm"
            variant="ghost"
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              try {
                await removeMemberAction(member.id);
                router.refresh();
              } catch (e) {
                toast.error(String(e));
              } finally {
                setLoading(false);
              }
            }}
          >
            Remover
          </Button>
        )}
      </div>
    </li>
  );
}

export function InviteForm() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  return (
    <form
      className="flex max-w-md items-end gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setLoading(true);
        const fd = new FormData(e.currentTarget);
        try {
          await inviteMemberAction(
            String(fd.get("email")),
            String(fd.get("role")) as Role,
          );
          toast.success("Convite criado");
          router.refresh();
          e.currentTarget.reset();
        } catch (err) {
          toast.error(String(err));
        } finally {
          setLoading(false);
        }
      }}
    >
      <div className="flex-1 space-y-1">
        <Label htmlFor="email">E-mail</Label>
        <Input id="email" name="email" type="email" required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="role">Papel</Label>
        <select id="role" name="role" className="rounded-md border px-3 py-2 text-sm">
          {ROLES.slice(1).map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>
      <Button disabled={loading}>Convidar</Button>
    </form>
  );
}
