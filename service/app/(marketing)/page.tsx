import { Nav } from "@/components/marketing/nav";
import { Hero } from "@/components/marketing/hero";
import { Marquee } from "@/components/marketing/marquee";
import { Lifecycle } from "@/components/marketing/lifecycle";
import {
  Outcomes,
  Autonomy,
  LearningLoop,
  Departments,
  DevSection,
  ServiceCards,
  Security,
  StatsBand,
  Faq,
  FinalCta,
} from "@/components/marketing/sections";

export default function Landing() {
  return (
    <main className="min-h-screen bg-[#0b0f14] text-neutral-200 antialiased">
      <Nav />
      <Hero />
      <Marquee />
      <Lifecycle />
      <Outcomes />
      <Autonomy />
      <LearningLoop />
      <Departments />
      <DevSection />
      <ServiceCards />
      <Security />
      <StatsBand />
      <Faq />
      <FinalCta />
    </main>
  );
}
