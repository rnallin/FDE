const SYSTEMS = [
  "Salesforce",
  "SAP",
  "TOTVS",
  "Omie",
  "NetSuite",
  "HubSpot",
  "Slack",
  "Microsoft Teams",
  "Google Workspace",
  "Postgres",
  "Zendesk",
  "MCP",
];

export function Marquee() {
  const row = [...SYSTEMS, ...SYSTEMS];
  return (
    <section className="border-y border-white/10 py-12">
      <p className="mb-8 text-center text-sm font-medium uppercase tracking-widest text-neutral-500">
        Pluga nos sistemas que sua empresa já usa
      </p>
      <div className="relative overflow-hidden">
        <div className="marquee flex w-max gap-14 whitespace-nowrap">
          {row.map((s, i) => (
            <span key={i} className="text-xl font-semibold text-neutral-600">
              {s}
            </span>
          ))}
        </div>
      </div>
      <style>{`
        .marquee { animation: fwd-marquee 40s linear infinite; }
        @keyframes fwd-marquee { to { transform: translateX(-50%); } }
        @media (prefers-reduced-motion: reduce) { .marquee { animation: none; } }
      `}</style>
    </section>
  );
}
