import { AgendarForm } from "./form";

export default function AgendarPage() {
  return <AgendarForm calUrl={process.env.CAL_URL} />;
}
