import { NextResponse } from "next/server";
import { type Access, isSumoIndividual } from "@/lib/billing";
import type { FolderRules } from "@/lib/folders";
import type { Lock } from "@/lib/plan";
import { planRequired, upgradeRequired } from "@/lib/plan-response";
import { LIST_MAX, PASSWORD_MAX, PASSWORD_MIN, cleanEntry } from "@/lib/watch";
import { hashPassword } from "@/lib/watch-access";

// "Who can watch" and "Who can open it", as the browser sends them: { access, list?, password? }.
// password: null removes it, left out keeps it. Checked here for both, before anything is saved.

const TEXT = { whoCanWatch: "Choosing who can watch comes with the Team plan.", folderLock: "Choosing who can open a folder comes with the Team plan." };
const wrong = (error: string) => ({ error: NextResponse.json({ error }, { status: 400 }) });

/** Without the plan nothing can be locked, only opened up. */
export const lockRequired = (feature: keyof typeof TEXT, lock: Lock, plan: Access) =>
  lock === "upgrade" ? upgradeRequired(TEXT[feature], isSumoIndividual(plan), feature) : planRequired(TEXT[feature], feature);

export async function readRules(raw: unknown, feature: keyof typeof TEXT, lock: Lock | null, plan: Access): Promise<{ rules: FolderRules } | { error: NextResponse }> {
  const input = (raw && typeof raw === "object" ? raw : {}) as { access?: unknown; list?: unknown; password?: unknown };
  const { access } = input;
  if (access !== "link" && access !== "team" && access !== "people") return wrong("bad_choice");
  let password: string | null | undefined = access === "link" ? (input.password === null ? null : undefined) : null;
  if (access === "link" && typeof input.password === "string") {
    if (input.password.length < PASSWORD_MIN) return wrong(`Use at least ${PASSWORD_MIN} characters.`);
    if (input.password.length > PASSWORD_MAX) return wrong("That password is too long.");
    password = input.password;
  }
  if (lock && !(access === "link" && password === null)) return { error: lockRequired(feature, lock, plan) };

  const list: string[] = [];
  if (access === "people") {
    if (!Array.isArray(input.list) || input.list.length > LIST_MAX) return wrong(`Add up to ${LIST_MAX} people or companies.`);
    for (const item of input.list) {
      const cleaned = cleanEntry(String(item));
      if ("error" in cleaned) return wrong(cleaned.error);
      if (!list.includes(cleaned.entry)) list.push(cleaned.entry);
    }
  }
  return { rules: { access, list, password: typeof password === "string" ? await hashPassword(password) : password } };
}
