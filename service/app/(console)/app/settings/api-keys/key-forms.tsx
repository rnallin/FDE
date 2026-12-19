"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { createApiKeyAction, revokeApiKeyAction } from "../../actions";

interface Key {
  id: string;
  name: string;
  prefix: string;
  role: string;
  scopes?: string[];
  expiresAt?: Date | null;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

const OPTIONAL_SCOPES = [
  { value: "run:audit", label: "Iniciar auditorias" },
  { value: "score:calls", label: "Auditar calls de vendas" },
] as const;

export function KeyRow({ k, canManage }: { k: Key; canManage: boolean }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  return (
    <li className="flex items-center justify-between px-6 py-3">
      <div>
        <p className="text-sm font-medium">{k.name}</p>
        <p className="font-mono text-xs text-neutral-500">
          {k.prefix}… · papel {k.role}
          {k.scopes && ` · escopos ${k.scopes.join(", ")}`}
          {k.expiresAt && ` · expira ${k.expiresAt.toLocaleDateString("pt-BR")}`}
          {k.lastUsedAt &&
            ` · usado ${k.lastUsedAt.toLocaleString("pt-BR")}`}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {k.revokedAt ? (
          <Badge variant="secondary">revogada</Badge>
        ) : (
          canManage && (
            <Button
              size="sm"
              variant="destructive"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                try {
                  await revokeApiKeyAction(k.id);
                  toast.success("Chave revogada");
                  router.refresh();
                } catch (e) {
                  toast.error(String(e));
                } finally {
                  setLoading(false);
                }
              }}
            >
              Revogar
            </Button>
          )
        )}
      </div>
    </li>
  );
}

export function CreateKeyForm() {
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <form
        className="flex max-w-xl flex-wrap items-end gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setLoading(true);
          const fd = new FormData(e.currentTarget);
          try {
            const scopes = ["read", ...fd.getAll("scopes").map(String)] as Array<
              "read" | "run:audit" | "score:calls"
            >;
            const res = await createApiKeyAction(String(fd.get("name")), {
              scopes,
              expiresInDays: Number(fd.get("expiresInDays")),
            });
            setToken(res.token);
            toast.success("Chave criada — copie agora, ela não aparece de novo");
            e.currentTarget.reset();
          } catch (err) {
            toast.error(String(err));
          } finally {
            setLoading(false);
          }
        }}
      >
        <div className="flex-1 space-y-1">
          <Label htmlFor="name">Nome</Label>
          <Input id="name" name="name" required placeholder="Claude Desktop" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="expiresInDays">Validade</Label>
          <select
            id="expiresInDays"
            name="expiresInDays"
            defaultValue="90"
            className="h-9 rounded-md border border-neutral-300 bg-white px-2 text-sm"
          >
            <option value="30">30 dias</option>
            <option value="90">90 dias</option>
            <option value="365">1 ano</option>
          </select>
        </div>
        <Button disabled={loading}>Criar</Button>
        <fieldset className="w-full space-y-1 text-sm">
          <legend className="text-xs text-neutral-500">
            Escopos: leitura sempre; marque só o que a integração precisa
          </legend>
          {OPTIONAL_SCOPES.map((s) => (
            <label key={s.value} className="mr-4 inline-flex items-center gap-2">
              <input type="checkbox" name="scopes" value={s.value} />
              {s.label}
            </label>
          ))}
        </fieldset>
      </form>
      {token && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4">
          <p className="mb-1 text-xs font-medium text-emerald-800">
            Copie agora — não será exibida novamente:
          </p>
          <code className="block break-all font-mono text-sm">{token}</code>
          <Button
            size="sm"
            variant="outline"
            className="mt-2"
            onClick={() => navigator.clipboard.writeText(token)}
          >
            Copiar
          </Button>
        </div>
      )}
    </div>
  );
}
