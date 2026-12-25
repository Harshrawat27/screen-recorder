import { Icon } from "@/components/app/icon";
import { Empty, btn } from "@/components/app/ui";
import { type Lock, PAID_FEATURES, type PaidFeature } from "@/lib/plan";
import { MACS, UPGRADE_PRICE } from "@/lib/pricing";

// What a page shows in place of a paid feature the account doesn't have.
export function LockedFeature({
  feature,
  lock,
  member = false,
  appsumo = false,
}: {
  feature: PaidFeature;
  lock: Lock;
  member?: boolean;
  /** An AppSumo Individual buyer: the upgrade is on AppSumo. */
  appsumo?: boolean;
}) {
  const label = PAID_FEATURES[feature].label;
  if (member) {
    return (
      <Empty icon="lock" title={lock === "upgrade" ? "Your admin is on the Individual plan" : `${label} come with a paid plan`}>
        {lock === "upgrade" ? "Once they move to the Team plan, this turns on for everyone." : "Once your admin upgrades, this turns on for everyone."}
      </Empty>
    );
  }
  if (lock === "upgrade") {
    return (
      <Empty
        icon="users"
        title="Add your team"
        action={
          appsumo ? (
            <a href="https://appsumo.com/account/products/" target="_blank" rel="noreferrer" className={btn("primary")}>
              Open AppSumo
              <Icon name="arrow-up-right" size={14} />
            </a>
          ) : (
            <a href="/buy?plan=upgrade" className={btn("primary")}>
              Upgrade for ${UPGRADE_PRICE}
            </a>
          )
        }
      >
        Your Individual plan is for one person. Team adds unlimited people, your own domain and {appsumo ? MACS.mac_appsumo : `${MACS.upgrade} more`} Mac licenses.
      </Empty>
    );
  }
  return (
    <Empty
      icon="lock"
      title={lock === "plan" ? `${label} come with a paid plan` : `${label} came in a later update`}
      action={
        <a href={lock === "plan" ? "/pricing" : "/support"} className={btn("primary")}>
          {lock === "plan" ? "See pricing" : "Get help"}
        </a>
      }
    >
      {lock === "plan" ? "Recording and sharing stay free, as much as you like." : "Your purchase covers the updates from before it."}
    </Empty>
  );
}
