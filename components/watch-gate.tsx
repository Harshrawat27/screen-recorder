import { FocusHead, FocusPage } from "@/components/app/focus";
import { btn } from "@/components/app/ui";
import { EmailSignIn, GoogleSignInButton, OrDivider } from "@/components/auth-buttons";
import { SwitchAccountButton } from "@/components/team-ui";
import { WatchPassword } from "@/components/watch-password";

// A locked video's page, for someone who can't watch it (yet). Says nothing about the video: no
// title, no picture, not who recorded it.

export function WatchGate({
  space,
  id,
  reason,
  team,
  email,
  emailSignIn,
}: {
  space: string;
  id: string;
  reason: "password" | "sign_in" | "not_shared" | "unavailable";
  /** Only the sender's team can watch it, rather than people on a list. */
  team: boolean;
  /** Who's signed in. */
  email: string | null;
  emailSignIn: boolean;
}) {
  const back = `/v/${space}/${id}`;
  return (
    <FocusPage>
      {reason === "password" ? (
        <>
          <FocusHead icon="lock" title="This video has a password">
            Ask the person who sent it if you don&rsquo;t have it.
          </FocusHead>
          <WatchPassword space={space} id={id} />
        </>
      ) : reason === "sign_in" ? (
        <>
          <FocusHead icon="lock" title="Sign in to watch">
            {team ? "It’s only for the sender’s team. Use the email you use there." : "Use the email this video was shared with."}
          </FocusHead>
          <div className="mt-7">
            <GoogleSignInButton callbackURL={back} />
            {emailSignIn && (
              <>
                <OrDivider />
                <EmailSignIn callbackURL={back} />
              </>
            )}
          </div>
        </>
      ) : reason === "not_shared" ? (
        <>
          <FocusHead icon="lock" title="You can’t watch this video">
            {team ? (
              <>It&rsquo;s only for the sender&rsquo;s team, and {email ?? "your account"} isn&rsquo;t in it.</>
            ) : (
              <>
                It isn&rsquo;t shared with <span className="break-words">{email ?? "your account"}</span>. Ask the person who sent it to add this email.
              </>
            )}
          </FocusHead>
          <div className="mt-7">
            <SwitchAccountButton back={back} label="Use another email" primary />
          </div>
        </>
      ) : (
        <>
          <FocusHead icon="refresh-cw" title="This video can’t be opened right now">
            The place it&rsquo;s stored didn&rsquo;t answer. Try again in a moment.
          </FocusHead>
          <a href="" className={btn("primary", "lg", "mt-7 w-full")}>
            Try again
          </a>
        </>
      )}
    </FocusPage>
  );
}
