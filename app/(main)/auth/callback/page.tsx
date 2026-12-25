import type { Metadata } from "next";
import { FocusPage } from "@/components/app/focus";
import { CallbackStatus } from "./status";

export const metadata: Metadata = { title: "Connecting Cloudflare", robots: { index: false } };

export default function CallbackPage() {
  return (
    <FocusPage foot={false}>
      <CallbackStatus />
    </FocusPage>
  );
}
