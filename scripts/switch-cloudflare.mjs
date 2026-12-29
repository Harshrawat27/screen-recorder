// npm run cloudflare:switch
//
// Moves www.showthrough.com and showthrough.com to what npm run cloudflare:prepare put in place. Wrangler
// asks whether it may change their DNS records: yes. Going back: README.md, "Hosting".
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { look } from "./cloudflare-look.mjs";

// Every build starts that folder anew, so this is there only when the last build is the one prepare looked at.
if (!existsSync(new URL("../.open-next/ready-for-live", import.meta.url))) {
  console.error("Run npm run cloudflare:prepare first.");
  process.exit(1);
}
execFileSync("npx", ["wrangler", "deploy", "-c", "cloudflare/front.jsonc", "--env="], { stdio: "inherit" });
if (await look("www.showthrough.com")) console.log("\nwww.showthrough.com is on Cloudflare now.");
else console.log("\nNot everything is right from here yet. \"Still the old site\" only means this computer remembers the old address a little longer.");
