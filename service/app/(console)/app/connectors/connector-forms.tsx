"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  createConnectorAction,
  deleteConnectorAction,
  testConnectorAction,
} from "../actions";

export function ConnectorRowActions({
  id,
  canManage,
}: {
  id: string;
  canManage: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={loading}
        onClick={async () => {
          setLoading(true);
          try {
            const s = await testConnectorAction(id);
            toast.success(
              `Snapshot: ${s.systems} sistemas, ${s.processes} processos, ${s.datasets} datasets, ${s.tools} tools`,
            );
          } catch (e) {
            toast.error(String(e));
          } finally {
            setLoading(false);
          }
        }}
      >
        Testar
      </Button>
      {canManage && (
        <Button
          size="sm"
          variant="destructive"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            try {
              await deleteConnectorAction(id);
              toast.success("Conector removido");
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
  );
}

type CType = "demo" | "csv" | "postgres" | "openapi" | "mcp";

export function ConnectorForms() {
  const [type, setType] = useState<CType>("demo");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") || type);
    try {
      let config: unknown = {};
      if (type === "csv") {
        const file = fd.get("file") as File | null;
        if (file && file.size) {
          const content = await file.text();
          config = { name, files: [{ name: file.name, content }] };
        }
      } else if (type === "postgres") {
        config = {
          url: String(fd.get("url")),
          caCert: String(fd.get("caCert") || "").trim() || undefined,
        };
      } else if (type === "openapi") {
        config = {
          specUrl: String(fd.get("specUrl")),
          baseUrl: String(fd.get("baseUrl") || "") || undefined,
          headers: fd.get("headers")
            ? JSON.parse(String(fd.get("headers")))
            : undefined,
        };
      } else if (type === "mcp") {
        config = {
          url: String(fd.get("url")),
          headers: fd.get("headers")
            ? JSON.parse(String(fd.get("headers")))
            : undefined,
        };
      }
      await createConnectorAction({ type, name, config });
      toast.success("Conector adicionado");
      router.refresh();
    } catch (err) {
      toast.error(String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-4">
      <div className="space-y-1">
        <Label>Tipo</Label>
        <select
          className="w-full rounded-md border px-3 py-2 text-sm"
          value={type}
          onChange={(e) => setType(e.target.value as CType)}
        >
          <option value="demo">Demo (Acme)</option>
          <option value="csv">CSV upload</option>
          <option value="postgres">Postgres (read-only)</option>
          <option value="openapi">OpenAPI / REST</option>
          <option value="mcp">Servidor MCP</option>
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="name">Nome</Label>
        <Input id="name" name="name" required />
      </div>
      {type === "csv" && (
        <div className="space-y-1">
          <Label htmlFor="file">Arquivo CSV</Label>
          <Input id="file" name="file" type="file" accept=".csv" required />
        </div>
      )}
      {type === "postgres" && (
        <div className="space-y-1">
          <Label htmlFor="url">Connection URL</Label>
          <Input id="url" name="url" placeholder="postgres://user:pass@host/db" required />
          <p className="text-xs text-muted-foreground">
            A conexão usa TLS 1.3 e confere o certificado do servidor.
          </p>
          <Label htmlFor="caCert" className="pt-2">
            Certificado da CA (opcional)
          </Label>
          <textarea
            id="caCert"
            name="caCert"
            rows={3}
            className="w-full rounded-md border px-3 py-2 font-mono text-xs"
            placeholder="-----BEGIN CERTIFICATE-----"
          />
          <p className="text-xs text-muted-foreground">
            Preencha se o banco usa uma autoridade certificadora própria, como no Supabase e no
            Amazon RDS.
          </p>
        </div>
      )}
      {type === "openapi" && (
        <>
          <div className="space-y-1">
            <Label htmlFor="specUrl">URL do spec</Label>
            <Input id="specUrl" name="specUrl" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="baseUrl">Base URL (opcional)</Label>
            <Input id="baseUrl" name="baseUrl" />
          </div>
        </>
      )}
      {type === "mcp" && (
        <div className="space-y-1">
          <Label htmlFor="url">URL do servidor MCP</Label>
          <Input id="url" name="url" placeholder="https://…/mcp" required />
        </div>
      )}
      {(type === "openapi" || type === "mcp") && (
        <div className="space-y-1">
          <Label htmlFor="headers">Headers (JSON, opcional)</Label>
          <Input id="headers" name="headers" placeholder='{"Authorization":"Bearer …"}' />
        </div>
      )}
      <Button disabled={loading}>{loading ? "Adicionando…" : "Adicionar"}</Button>
    </form>
  );
}
