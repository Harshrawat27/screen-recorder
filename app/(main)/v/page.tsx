import type { Metadata } from "next";
import { Logo } from "@/components/header";
import { Player } from "@/components/player";

export const metadata: Metadata = {
  title: "Video",
  robots: { index: false, follow: false },
};

// Share links look like /v#src=<playlist URL>. The part after # never reaches our
// server, so we serve the same empty page for every video and never learn which one.
export default function VideoPage() {
  return (
    <div data-ui="app" className="min-h-dvh">
      <header className="flex h-14 items-center border-b border-line px-4 sm:px-5">
        <Logo />
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-12 sm:pt-6 lg:px-8">
        <Player />
      </main>
    </div>
  );
}
