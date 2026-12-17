"use client";

import { Button } from "@/components/ui/button";

export function McpSnippet({ origin }: { origin: string }) {
  const snippet = JSON.stringify(
    {
      mcpServers: {
        forward: {
          url: `${origin}/api/mcp`,
          headers: { Authorization: "Bearer <sua-chave-fwd_>" },
        },
      },
    },
    null,
    2,
  );
  return (
    <div className="relative rounded-lg bg-neutral-900 p-4">
      <pre className="overflow-x-auto font-mono text-xs text-neutral-200">
        {snippet}
      </pre>
      <Button
        size="sm"
        variant="outline"
        className="absolute right-2 top-2"
        onClick={() => navigator.clipboard.writeText(snippet)}
      >
        Copiar
      </Button>
    </div>
  );
}
