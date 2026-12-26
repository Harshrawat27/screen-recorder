import type { Metadata } from "next";
import { languageAlternates } from "@/lib/i18n";
import { LegalPage } from "@/components/legal-page";
import { BUSINESS_FROM_INDIVIDUAL_PRICE, BUSINESS_FROM_TEAM_PRICE, BUSINESS_PRICE, INDIVIDUAL_PRICE, TEAM_PRICE, UPGRADE_PRICE } from "@/lib/pricing";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms",
  description:
    "The terms for using Showthrough: your one-time license, which updates are included, refunds within 7 days, and your responsibilities for the videos you record.",
  alternates: { canonical: "/terms", languages: languageAlternates("/terms") },
};

export default function Terms() {
  return (
    <LegalPage title="Terms" updated="26 December 2026" path="/terms">
      <p>
        These terms cover {site.name}: the website, the dashboard, the share pages and the Chrome extension. By using{" "}
        {site.name} you agree to them. They are short on purpose.
      </p>

      <h2>Your license</h2>
      <p>
        {site.name} is a one-time purchase, not a subscription. Your payment gives your team a license to use{" "}
        {site.name} for as long as the product exists.
      </p>
      <p>
        Every purchase so far includes every future update: the earlier $29 and $39 plans, Individual (${INDIVIDUAL_PRICE}),
        Team (${TEAM_PRICE}), Business (${BUSINESS_PRICE}) and the upgrades. An upgrade costs only the difference: ${UPGRADE_PRICE} from
        Individual to Team, ${BUSINESS_FROM_TEAM_PRICE} from Team or an earlier plan to Business, and ${BUSINESS_FROM_INDIVIDUAL_PRICE} from Individual to
        Business. If you bought on AppSumo, write to us for Business. Individual is for one person; Team and the earlier plans let you add team
        members; Business also covers every organization you add. If this changes for future purchases, the pricing page will say so at the time;
        whatever you bought keeps working.
      </p>
      <p>
        {site.name} includes material made by others, such as 3D models, pictures and sounds, licensed to us for use inside {site.name}. You may
        use them in the videos and pictures you make with {site.name}, but you may not extract, copy, share or reuse any of them on their own,
        outside {site.name}.
      </p>

      <h2>Payments and refunds</h2>
      <p>
        Payments are processed by Dodo Payments, which acts as the merchant of record and handles billing, taxes and
        receipts. Prices are shown in US dollars on our pricing page.
      </p>
      <p>
        You can ask for a refund within 7 days of your purchase. After 7 days, purchases can&rsquo;t be refunded. To
        ask, email <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a> from the address you
        bought with. Refunds are paid back through Dodo Payments to your original payment method. A refunded purchase
        ends your license.
      </p>
      <p>Bought on AppSumo? AppSumo handles your refund under its own policy. A refunded code ends your license.</p>

      <h2>Your Cloudflare account</h2>
      <p>
        Recordings are stored in your own Cloudflare account. You are responsible for that account, including any
        charges Cloudflare bills you beyond their free tier, and for keeping it active. If you delete the {site.name}{" "}
        video app or storage from Cloudflare, your recordings and share links stop working.
      </p>

      <h2>Your content</h2>
      <p>
        You own your recordings. Don&rsquo;t use {site.name} to record or share anything illegal, anything you
        don&rsquo;t have the right to share, or anyone who hasn&rsquo;t agreed to be recorded where the law requires
        their consent. Unless you choose who can watch, anyone with a share link can watch that video, so share links carefully.
      </p>

      <h2>Misuse</h2>
      <p>
        We may suspend or close an account that breaks these terms or uses {site.name} to harm others.
      </p>

      <h2>No warranty</h2>
      <p>
        {site.name} is provided as is. We work hard to keep it reliable, but we can&rsquo;t guarantee it will always be
        available or free of bugs. As far as the law allows, we aren&rsquo;t liable for lost recordings or other
        indirect losses, and our total liability is limited to the amount you paid us.
      </p>

      <h2>Changes</h2>
      <p>
        We may update these terms as {site.name} changes. When we do, we will update the date at the top of this page.
      </p>

      <h2>Contact</h2>
      <p>
        Questions? Email <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
      </p>
    </LegalPage>
  );
}
