import { PricingRoute, pricingMetadata } from "@/components/localized-routes";

// The pricing page in Japanese. Rendered on every request so the price is always current.
export const dynamic = "force-dynamic";
export const metadata = pricingMetadata("ja");

export default function Page() {
  return <PricingRoute locale="ja" />;
}
