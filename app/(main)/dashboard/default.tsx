import { Library } from "./library";

// What the settings window sits on when one of its addresses is opened directly (from an email, or
// after a refresh). Opened from inside the dashboard, it sits on whatever page was there.
export default function BehindSettings() {
  return <Library />;
}
