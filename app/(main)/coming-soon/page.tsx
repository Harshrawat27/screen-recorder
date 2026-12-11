import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = {
  title: "Coming soon",
  robots: { index: false },
  alternates: { canonical: "/coming-soon" },
};

export default function ComingSoonPage() {
  return <ComingSoon />;
}
