import type { Metadata } from "next";
import { AgendarForm } from "./form";

export const metadata: Metadata = {
  title: "Agendar diagnóstico",
  description: "Conte o seu cenário. O diagnóstico de um processo é gratuito para os primeiros clientes.",
};

export default function AgendarPage() {
  return <AgendarForm calUrl={process.env.CAL_URL} />;
}
