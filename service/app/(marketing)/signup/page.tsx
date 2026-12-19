"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { Logo } from "@/components/site/logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignupPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name"));
    const email = String(fd.get("email"));
    const password = String(fd.get("password"));
    const company = String(fd.get("company"));

    const { error: signErr } = await authClient.signUp.email({
      name,
      email,
      password,
    });
    if (signErr) {
      setLoading(false);
      return setError(signErr.message ?? "Falha ao criar conta");
    }
    const slug = company
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const org = await authClient.organization.create({
      name: company,
      slug: `${slug}-${Date.now().toString(36)}`,
    });
    if (org.error) {
      setLoading(false);
      return setError(org.error.message ?? "Falha ao criar organização");
    }
    await authClient.organization.setActive({
      organizationId: org.data!.id,
    });
    router.push("/app/onboarding");
  }

  return (
    <main className="site site-auth flex min-h-screen flex-col items-center justify-center gap-8 bg-neutral-50 p-6">
      <Link href="/" aria-label="Forward, página inicial">
        <Logo />
      </Link>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Contratar meu AI FDE</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="company">Empresa</Label>
              <Input id="company" name="company" required placeholder="Acme Ltda" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="name">Seu nome</Label>
              <Input id="name" name="name" required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" name="email" type="email" required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="password">Senha</Label>
              <Input id="password" name="password" type="password" minLength={8} required />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button className="w-full" disabled={loading}>
              {loading ? "Criando…" : "Criar conta e organização"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
