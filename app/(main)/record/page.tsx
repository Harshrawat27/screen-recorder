import type { Metadata } from "next";
import { FocusPage } from "@/components/app/focus";
import { RecordStage } from "@/components/record-stage";

export const metadata: Metadata = { title: "Record", robots: { index: false } };

// Opened by the extension when the current tab can't show the recording controls (Chrome's own
// pages, the Web Store, new tabs). The extension opens its panel on this page by itself.
export default function RecordPage() {
  return (
    <FocusPage foot={false}>
      <RecordStage />
    </FocusPage>
  );
}
