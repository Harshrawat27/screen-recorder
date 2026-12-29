import type { Metadata } from "next";
import { languageAlternates } from "@/lib/i18n";
import { LegalPage } from "@/components/legal-page";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What Showthrough collects, what it never sees, and how analytics and cookies work. Your videos stay in your own Cloudflare account, not on our servers.",
  alternates: { canonical: "/privacy", languages: languageAlternates("/privacy") },
};

export default function Privacy() {
  return (
    <LegalPage title="Privacy" updated="29 December 2026" path="/privacy">
      <p>
        {site.name} is a screen recorder (a website and a Chrome extension) built so that your recordings live in your
        own Cloudflare account, not ours. This page explains what we keep, what passes through our services, and what
        the extension does on your computer.
      </p>

      <h2>What we store about you</h2>
      <ul>
        <li>
          <strong>Your account:</strong> your name, email address and profile photo, so you can sign in. They come from
          Google, or from you if you sign in with an email code. Our sign-in system also keeps the sign-in details Google
          gives it, used only to sign you in.
        </li>
        <li>
          <strong>A sign-in cookie</strong> that keeps you signed in on our website.
        </li>
        <li>
          <strong>Your purchase:</strong> your plan, the amount and currency paid, the date, and the payment ID from our
          payment provider. We never see or store your card details.
        </li>
        <li>
          <strong>Your Cloudflare connection:</strong> your Cloudflare account ID and name, the name of the storage
          bucket and the address of the small video app (a Cloudflare Worker) set up in your account, and the upload key
          for that app. The upload key lets the extension upload recordings and lets your dashboard list them. It works
          only with that video app and its storage, not with the rest of your Cloudflare account.
        </li>
        <li>
          <strong>Your organizations:</strong> their names and logos, who is in them, the email addresses you invite, and
          your own domain for share links if you add one.
        </li>
        <li>
          <strong>Your pages:</strong> the logos and colors you choose for your video and folder pages, and which parts
          you show on them.
        </li>
        <li>
          <strong>Your Loom imports:</strong> which of your videos came from Loom, and their Loom ID, so the same one
          isn’t imported twice.
        </li>
        <li>
          <strong>Folders you share with certain people:</strong> the email address of each person you add, or who opens
          the folder because you added their company. We also keep when you added them, when they opened or left the
          folder, and the notifications about it. We use this to show the folder in their dashboard and for
          notifications. We keep the email address until the person is taken off the list or the folder is deleted.
        </li>
        <li>When you connected the Chrome extension to your account.</li>
      </ul>

      <h2>Cloudflare access during setup</h2>
      <p>
        When you click &ldquo;Connect Cloudflare&rdquo; (or &ldquo;Update&rdquo; when a new version is available),
        Cloudflare gives us a temporary access token. Our server uses it once, for a few seconds, to create or update
        your storage bucket, database and video app, and then discards it. We don&rsquo;t store
        it and can&rsquo;t use it afterwards. We never touch anything else in your Cloudflare account, such as websites,
        DNS or billing.
      </p>

      <h2>Your videos</h2>
      <ul>
        <li>Recordings, thumbnails and video details are stored in your Cloudflare account, not on our servers.</li>
        <li>
          When someone opens a share link, the video is streamed from your Cloudflare storage through our media address
          (media.showthrough.com), which may keep a short-lived cached copy to make playback fast.
        </li>
        <li>
          When you open your dashboard, our server asks your video app for the list of your videos (titles, dates and
          lengths) to show it to you. We don&rsquo;t keep that list.
        </li>
        <li>We don&rsquo;t copy, store, watch or analyse your videos.</li>
        <li>
          On paid plans, Cloudflare&rsquo;s AI in your own Cloudflare account turns what&rsquo;s said in a video into
          captions, a title, a summary and chapters. They&rsquo;re stored there too, and whoever can watch the video can read them. You
          can turn this off in Settings, under Share pages.
        </li>
        <li>
          Comments, reactions and view counts are stored in the video owner&rsquo;s Cloudflare account (in a database
          created during setup), not on our servers.
        </li>
        <li>
          Unless you choose who can watch, anyone with a share link can watch that video, and anyone with a
          folder&rsquo;s link can watch the videos in it. Only share links with people you want to see them.
        </li>
      </ul>

      <h2>Who can watch</h2>
      <ul>
        <li>
          With Team and Business, you can set a password for a video or a folder, or let in only your team or only people
          you add. Your choice, the emails and companies you add, and the password are stored in your Cloudflare account.
          The password is stored scrambled (as a hash), so nobody can read it there.
        </li>
        <li>
          For a video, we don&rsquo;t store any of this on our servers. For a folder, we also store email addresses, as
          described under &ldquo;What we store about you&rdquo;.
        </li>
        <li>
          When someone opens a video or folder that&rsquo;s only for a team or for certain people, our server checks the
          account they signed in with. For videos, we don&rsquo;t keep a record of these checks. For a folder, we save when
          the people it was shared with first and last opened it, and its owner can see this.
        </li>
        <li>
          Our server checks the password you type and doesn&rsquo;t keep it. If it&rsquo;s right, we set a cookie for 24
          hours, so you don&rsquo;t have to type it again.
        </li>
        <li>
          To stop people guessing passwords, wrong tries are counted in the video owner&rsquo;s Cloudflare, with a code made
          from the visitor&rsquo;s IP address. The address itself isn&rsquo;t saved.
        </li>
      </ul>

      <h2>Comments, reactions and views</h2>
      <ul>
        <li>
          You need to sign in to comment or react. Your comment or reaction is saved in the video owner&rsquo;s Cloudflare
          together with your name, profile photo and a Showthrough account ID, so the owner can see who it&rsquo;s from.
          Anyone who can open the video can see your name, photo and comments.
        </li>
        <li>
          Our server passes your comment to the owner&rsquo;s Cloudflare and checks that you&rsquo;re signed in; it
          doesn&rsquo;t keep a copy.
        </li>
        <li>You can delete your own comments, and the video owner can delete any comment on their videos.</li>
        <li>
          If you have a {site.name} organization or are in one, the last 25 videos you watched and the videos you save to
          Watch later are kept in that organization&rsquo;s Cloudflare, so you can find them again. We don&rsquo;t keep them.
        </li>
        <li>
          To count views, we set a cookie for 30 minutes after someone plays a video, so the same browser isn&rsquo;t
          counted twice. View counts are just numbers.
        </li>
        <li>
          If you&rsquo;re signed in and watch a video from your own team, whoever recorded it can see that you watched. This
          is kept in the team&rsquo;s Cloudflare. For everyone else, we don&rsquo;t record who watched.
        </li>
      </ul>

      <h2>The Chrome extension</h2>
      <ul>
        <li>
          It uses your screen, camera and microphone only while you are setting up or making a recording, and only
          after you allow it in Chrome.
        </li>
        <li>
          The recording controls appear only on the tab where you click the {site.name} icon. The extension doesn&rsquo;t
          read or collect the content of the pages you visit.
        </li>
        <li>
          While you record, parts of the recording are kept in your browser&rsquo;s storage until they have been uploaded
          to your Cloudflare. If an upload is interrupted, they stay there so the upload can finish later.
        </li>
        <li>
          It saves your connection details (the address of your video app and its upload key) and your camera,
          microphone and audio choices in your browser.
        </li>
        <li>Recordings are uploaded only to the video app in your own Cloudflare account.</li>
        <li>
          If a recording stops by itself or fails, the extension sends us a short error report so we can fix the problem: the
          error, the extension and browser versions, and technical details of the recording (such as how long it ran), linked
          to your account email. It never includes your video, sound, screenshots or the pages you visit.
        </li>
        <li>The extension has no ads, trackers or analytics, and we don&rsquo;t sell or share your data.</li>
      </ul>

      <h2 id="analytics">Our website</h2>
      <ul>
        <li>We use Vercel Web Analytics to count page visits. It doesn&rsquo;t use cookies.</li>
        <li>
          We also use PostHog to understand how people use our website: which pages they visit, where they click, and how
          they move from the home page to signing up, buying and setting up. PostHog sets a cookie (named{" "}
          <code>ph_…_posthog</code>) and receives your IP address, browser and the pages you visit. It can record your
          visit as a replay of clicks and scrolling, with anything you type hidden. PostHog stores this data in the
          United States and processes it under its own privacy policy.
        </li>
        <li>
          We advertise on Google. To see which ads lead to a signup or a purchase, we use the Google Ads tag. It sets a cookie
          (named <code>_gcl_au</code>, and <code>_gcl_aw</code> if you arrived from one of our ads), and Google receives your IP
          address, browser and the page you&rsquo;re on, which it processes under its own privacy policy. We use it only to
          measure our ads: no remarketing, no personalised ads, and we never send Google your name or email.
        </li>
        <li>
          When you sign in, we link these visits to your {site.name} account using an internal ID, never your email. We
          also note when you buy, connect Cloudflare and connect the extension, so we can see where people get stuck.
        </li>
        <li>PostHog and the Google Ads tag don&rsquo;t run on shared video and folder pages, so people watching your recordings aren&rsquo;t tracked.</li>
        <li>
          Visitors in Europe (the EU, EEA, UK and Switzerland) are asked first, and PostHog loads only if they choose
          Allow. The Google Ads tag follows the same choice. Everyone else can turn both off at any time: choose Cookie
          settings at the bottom of any page, then Decline, and the PostHog and Google Ads cookies are removed.
        </li>
        <li>
          People watching a share link don&rsquo;t need an account, unless the video is only for a team or for certain
          people. Like any website, our hosting providers (Vercel and Cloudflare) process basic request details, such as IP
          addresses, to deliver the page and the video.
        </li>
      </ul>

      <h2>Services we use</h2>
      <ul>
        <li>Google, to sign you in, and Google Ads, to measure our ads, as described above.</li>
        <li>Brevo, to send sign-in codes and team invites by email. It receives the email address and the message.</li>
        <li>Dodo Payments, to process payments. It receives your name and email for checkout and receipts.</li>
        <li>Vercel, to host our website and database.</li>
        <li>PostHog, for website analytics, as described above.</li>
        <li>Cloudflare, for your storage and video app (under your own account) and for our media address.</li>
      </ul>

      <h2>Removing access and deleting your data</h2>
      <p>
        You can delete the {site.name} video app and storage bucket from your Cloudflare dashboard at any time. The upload
        key we hold then stops working, and so do your share links.
      </p>
      <p>
        To delete your {site.name} account and everything listed under &ldquo;What we store about you&rdquo;, email{" "}
        <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>. Your videos are in your Cloudflare account and
        are yours to keep or delete there.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about privacy? Email <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
      </p>
    </LegalPage>
  );
}
