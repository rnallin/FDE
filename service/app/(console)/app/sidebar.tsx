"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Workflow,
  GitBranch,
  Lightbulb,
  CheckCircle2,
  FlaskConical,
  TrendingUp,
  Activity,
  Bot,
  Plug,
  MessageSquare,
  ScrollText,
  Settings,
  ShieldCheck,
  Boxes,
  Users,
  LogOut,
} from "lucide-react";

const NAV = [
  { href: "/app", label: "Visão geral", icon: LayoutDashboard },
  { href: "/app/runs", label: "Auditorias", icon: Workflow },
  { href: "/app/graph", label: "Grafo da operação", icon: GitBranch },
  { href: "/app/opportunities", label: "Oportunidades", icon: Lightbulb },
  { href: "/app/approvals", label: "Aprovações", icon: CheckCircle2 },
  { href: "/app/evals", label: "Evals", icon: FlaskConical },
  { href: "/app/roi", label: "ROI", icon: TrendingUp },
  { href: "/app/monitoring", label: "Monitoramento", icon: Activity },
  { href: "/app/agents", label: "Agentes", icon: Bot },
  { href: "/app/connectors", label: "Conectores", icon: Plug },
  { href: "/app/policies", label: "Políticas", icon: ShieldCheck },
  { href: "/app/inventory", label: "Inventário de IA", icon: Boxes },
  { href: "/app/chat", label: "AI FDE", icon: MessageSquare },
  { href: "/app/audit", label: "Auditoria", icon: ScrollText },
  { href: "/app/settings/team", label: "Equipe", icon: Users },
  { href: "/app/settings/models", label: "Modelos", icon: Settings },
  { href: "/app/settings/api-keys", label: "API keys", icon: Settings },
];

export function Sidebar({ orgName, role }: { orgName: string; role: string }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <aside className="flex w-60 flex-col border-r bg-white">
      <div className="border-b p-4">
        <Link href="/app" className="text-lg font-bold">
          Forward
        </Link>
        <div className="mt-1 flex items-center gap-2">
          <span className="truncate text-sm text-neutral-600">{orgName}</span>
          <Badge variant="secondary">{role}</Badge>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-2 text-sm",
              pathname === item.href
                ? "bg-neutral-100 font-medium"
                : "text-neutral-600 hover:bg-neutral-50",
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="border-t p-2">
        <button
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-50"
          onClick={async () => {
            await authClient.signOut();
            router.push("/login");
          }}
        >
          <LogOut className="h-4 w-4" /> Sair
        </button>
      </div>
    </aside>
  );
}
