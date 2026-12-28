import { NextResponse } from "next/server";

/**
 * What an API route answers when a free account uses a paid feature. `plan: true` makes the
 * browser open the upgrade popup (components/upgrade.tsx), wherever the request came from.
 * `feature`: which one, for a popup of its own.
 */
export const planRequired = (message = "This comes with the paid plan.", feature?: "whoCanWatch" | "folderLock" | "pageLook") => NextResponse.json({ error: message, plan: true, feature }, { status: 402 });

/**
 * An Individual buyer adding team members: the browser offers the upgrade to Team instead.
 * `appsumo`: they bought Individual on AppSumo, so the upgrade happens there.
 */
export const upgradeRequired = (message = "Team members come with the Team plan.", appsumo = false, feature?: "whoCanWatch" | "folderLock") =>
  NextResponse.json({ error: message, plan: true, upgrade: true, appsumo, feature }, { status: 402 });
