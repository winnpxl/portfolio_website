import type { Metadata } from "next";

import { Nav } from "@/components/Nav";
import { gameNav, socials } from "@/components/navItems";
import { PageShell } from "@/components/Page";
import { Dino } from "@/components/games/Dino";

export const metadata: Metadata = {
  title: "Chrome Dino — Samuel Winner",
  description: "Play a Chrome Dino inspired endless runner with a keyboard or touch controls.",
};

export default function DinoPage() {
  return (
    <PageShell>
      <Nav items={gameNav("Chrome Dino")} socials={socials} />
      <main className="mx-auto max-w-[1280px] px-[clamp(20px,5vw,72px)] pb-[clamp(40px,6vw,64px)] pt-[clamp(12px,2vw,24px)]">
        <Dino
          title="Chrome Dino"
          blurb="Jump the cacti, duck under birds, and see how far you can run before the desert catches up."
        />
      </main>
    </PageShell>
  );
}
