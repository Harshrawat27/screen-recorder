import Image from "next/image";
import { WatchDemoButton } from "@/components/hero-video";
import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/lib/site";

// Blog posts. Each post has its metadata (used for the page title, sitemap and structured data)
// and its body as JSX, styled by `.prose-blog` in globals.css.
//
// Before publishing a new post: give it a unique slug and title, put images in /public/blog,
// and set `published` and `updated`. Change `updated` whenever the post's facts change.

export type Post = {
  slug: string;
  /** The page's H1. */
  title: string;
  /** The <title> tag, without the " | Showthrough" suffix. Under ~55 characters. */
  metaTitle: string;
  /** Meta description, 140 to 160 characters. */
  description: string;
  /** One or two sentences for the blog index. */
  excerpt: string;
  published: string;
  updated: string;
  readingMinutes: number;
  image: { src: string; alt: string; width: number; height: number };
  /** Plain-text FAQ, repeated from the body, for FAQPage structured data. */
  faqs: { q: string; a: string }[];
  Body: () => ReactNode;
};

function Keys({ children }: { children: ReactNode }) {
  return <kbd>{children}</kbd>;
}

const chromebookFaqs = [
  {
    q: "What is the shortcut to screen record on a Chromebook?",
    a: "Shift + Ctrl + Show windows opens Screen capture. If your keyboard has no Show windows key, use Ctrl + Shift + F5. Press Search + Shift + X to stop recording.",
  },
  {
    q: "How do I screen record on a Chromebook with audio?",
    a: "Open Screen capture, select the gear icon and choose Microphone, Device audio, or Device audio and microphone before you start recording.",
  },
  {
    q: "Can I record myself and my screen at the same time on a Chromebook?",
    a: "Yes. In the Screen capture gear menu, turn on Front camera. Your camera appears in the corner of the recording.",
  },
  {
    q: "Is there a time limit on Chromebook screen recording?",
    a: "Google's help page doesn't list one. In practice the limit is the free space on your Chromebook, so save long recordings to Google Drive if space is tight.",
  },
  {
    q: "Where do Chromebook screen recordings go?",
    a: "To the Downloads folder in the Files app, as a .webm video, unless you choose another folder in the Screen capture gear menu.",
  },
  {
    q: "Does Chrome have a built-in screen recorder on Windows or Mac?",
    a: "No. The built-in recorder is part of ChromeOS, so it only exists on Chromebooks. On Windows or Mac, use your computer's own recorder or a Chrome extension.",
  },
  {
    q: "How do I share a screen recording as a link?",
    a: "Upload the file to Google Drive and change its sharing setting, or record with a Chrome extension like Showthrough that copies a link the moment you stop.",
  },
];

const LOOM_CHECKED = "19 November 2026";

const loomPricingFaqs = [
  {
    q: "How much does Loom cost per month?",
    a: "Loom Business costs $18 per user per month and Business + AI costs $24 per user per month. The Starter plan is free, and Enterprise is priced by quote.",
  },
  {
    q: "Is Loom free?",
    a: "Loom's Starter plan is free, but it allows 25 videos per person and 5 minutes per screen recording, at up to 720p. Removing those limits needs a paid plan.",
  },
  {
    q: "Is Loom cheaper if you pay yearly?",
    a: "Yes. Loom says yearly billing saves up to 17%, which brings Business to about $15 per user per month, or $180 a year.",
  },
  {
    q: "How much does Loom cost for a team of 5?",
    a: "On Business at monthly billing, 5 people pay $90 a month, or $1,080 a year. With yearly billing it's about $900 a year.",
  },
  {
    q: "What does Loom Business + AI add?",
    a: "Automatic titles, summaries and chapters, filler-word and silence removal, editing by transcript and meeting notes. It costs $6 more per user per month than Business.",
  },
  {
    q: "Does Loom have a free trial?",
    a: "You can try Business + AI free for 14 days, according to Loom's pricing page.",
  },
];

const asyncFaqs = [
  {
    q: "What is async communication?",
    a: "Async (asynchronous) communication is any message that doesn't need a reply right away. You send it when it suits you, and the other person reads, watches and answers when it suits them. Email, recorded videos, shared documents and comments are all async.",
  },
  {
    q: "What is an example of async communication?",
    a: "A 2-minute screen recording that walks a client through changes to their website, sent as a link instead of booking a call. Others are a written daily stand-up, comments on a shared document, or a code review left on a pull request.",
  },
  {
    q: "What is the difference between sync and async communication?",
    a: "Sync communication happens live, with everyone present at the same time, like meetings and phone calls. Async communication happens on each person's own schedule, like email, recorded videos and documents.",
  },
  {
    q: "Is Slack async or sync?",
    a: "It can be either. Slack works as async communication when people reply in threads on their own schedule, and as sync communication when everyone is expected to answer within minutes.",
  },
  {
    q: "When should you not use async communication?",
    a: "Use a live call for urgent problems, for anything that has gone back and forth without progress, for sensitive conversations, and for getting to know someone new.",
  },
  {
    q: "How do you run an async stand-up?",
    a: "Each person posts a short written or video update at the same time each day: what they did, what they're doing next, and anything blocking them. Others read it when they start work and reply only where something needs a decision.",
  },
];

const isLoomFreeFaqs = [
  {
    q: "Is Loom free?",
    a: "Yes. Loom's Starter plan is free, with up to 25 videos per person, a 5-minute limit on each screen recording, and video up to 720p.",
  },
  {
    q: "What is Loom's Starter plan?",
    a: "Starter is the name of Loom's free plan. It costs $0 and isn't a trial, but it limits each person to 25 videos and each screen recording to 5 minutes, at up to 720p.",
  },
  {
    q: "How much does the Loom Starter plan cost?",
    a: "Nothing. Starter is free. The paid plans are Business at $18 per user per month and Business + AI at $24 per user per month.",
  },
  {
    q: "Does Loom's free plan expire?",
    a: "No. Loom's pricing page lists no time limit on Starter, so you can stay on it. Only the 25-video and 5-minute limits apply.",
  },
  {
    q: "What happens when you reach 25 videos on Loom's free plan?",
    a: "You can't record new videos until you delete some or upgrade. Your existing videos stay available, and archived videos still count towards the 25.",
  },
  {
    q: "What happens when a Loom recording reaches 5 minutes on the free plan?",
    a: "On Starter, the timer counts down from 5:00 and the recording ends when it reaches zero.",
  },
  {
    q: "Is Loom free for students and teachers?",
    a: "Not any more. Loom's help centre says the free education plan is no longer available to new applicants. Verified students and educators can get a discount of up to 75% on paid plans instead.",
  },
  {
    q: "Does Loom have a free trial?",
    a: "Yes. You can try Loom Business + AI free for 14 days.",
  },
  {
    q: "How much does Loom cost after the free plan?",
    a: "Loom Business costs $18 per user per month, and Business + AI costs $24 per user per month. Paying yearly saves up to 17%.",
  },
];

const FREE_ALTS_CHECKED = "22 November 2026";

const freeAltsFaqs = [
  {
    q: "What is the best free Loom alternative?",
    a: "It depends on what you need. Showthrough is free with no video or time limit and gives you a share link the moment you stop, because your videos are stored in your own Cloudflare account. Screenity is another free option inside Chrome, with no video or time limit, but it saves files to your computer instead of giving you a link. Cap gives you share links for free, up to 25 a month and 5 minutes each. OBS Studio is best for long, high-quality recordings if you don't mind a learning curve.",
  },
  {
    q: "Is there a free Loom alternative with no time limit?",
    a: "Yes. Showthrough is free with no time limit and gives you a share link. Screenity's free recorder and OBS Studio have no time limit either, but save the video as a file, so you share it yourself. Among tools that host your video, Vidyard and Screencastify allow 30 minutes per recording on their free plans.",
  },
  {
    q: "Which free Loom alternatives have no watermark?",
    a: "Showthrough, Screenity's free recorder and OBS Studio add no watermark. Screencastify's free plan adds a Castify watermark to your videos.",
  },
  {
    q: "Is Screenity really free?",
    a: "The recorder is. Screenity's recorder is free and open source under GPLv3, with no watermark and no time limit, and it records locally. Its editor is a paid upgrade with a 7-day free trial.",
  },
  {
    q: "Can I self-host a Loom alternative for free?",
    a: "Yes. Cap and Screenity are both open source, so you can run them yourself. You still pay for the server and storage you host them on, and you look after updates.",
  },
];

const loomDownloadFaqs = [
  {
    q: "Can you download Loom videos on the free plan?",
    a: "No. On Loom's free Starter plan, admins and creators can't download videos, and viewers on Starter can't download other people's videos either. Downloading needs a paid plan such as Business.",
  },
  {
    q: "Why is the Download button missing in Loom?",
    a: "Usually because of your plan or role: Starter, Creator Lite and Viewer roles can't download. It can also be missing if the video uses Variables, is a meeting recording you didn't organise, is larger than 20 GB, or is still being processed after recording.",
  },
  {
    q: "Can I download a Loom video someone else sent me?",
    a: "Only if the creator turned on downloads for that video, and you're signed in to Loom with a paid workspace role (creator or admin). Viewers who aren't signed in can't download, whatever the video's settings.",
  },
  {
    q: "What format are Loom downloads?",
    a: "MP4. Trims you made are kept, but calls to action, filler word and silence removal, chapters and closed captions are not included in the file.",
  },
  {
    q: "Can I download all my Loom videos at once?",
    a: "Not from Loom itself: bulk download is an open feature request. You download videos one at a time from your Library, or use a migration tool from another provider, such as Tella Transfer or Cap's Loom importer.",
  },
];

const windowsRecordFaqs = [
  {
    q: "How do I screen record on Windows 11?",
    a: "Press Windows + Shift + R to open the Snipping Tool's recorder, drag to select the area, select Start, then Stop when you're done. The recording is saved as an MP4 in Videos > Screen Recordings.",
  },
  {
    q: "How do I screen record on Windows 10?",
    a: "Use the Xbox Game Bar: open the app you want to record and press Windows + Alt + R to start and stop. It records one app window, not the desktop or File Explorer. Recordings go to Videos > Captures as MP4 files. PowerPoint's Insert > Screen Recording works too.",
  },
  {
    q: "How do I screen record on Windows with audio?",
    a: "In the Snipping Tool, turn on the microphone (and system audio, in recent versions) before you start. In the Xbox Game Bar, press Windows + Alt + M to toggle the microphone. PowerPoint records your microphone by default.",
  },
  {
    q: "Where do screen recordings go on Windows?",
    a: "Snipping Tool recordings go to Videos > Screen Recordings when automatic saving is on. Xbox Game Bar recordings go to Videos > Captures. Both are MP4 files.",
  },
  {
    q: "Why isn't Windows + Shift + R working?",
    a: "Screen recording in the Snipping Tool is a Windows 11 feature. Update Windows and the Snipping Tool from the Microsoft Store. On Windows 10, use the Xbox Game Bar or PowerPoint instead.",
  },
];

const chromebookRecorderFaqs = [
  {
    q: "What is the best free screen recorder for Chromebook?",
    a: "The built-in Screen capture tool is free with no sign-up and saves a file. If you want more features for free, Screenity is free and open source with no watermark or time limit, and also saves a file. For a free share link with no limits, Showthrough is free with no video or time limit. Loom, Screencastify and Vidyard have free plans with limits.",
  },
  {
    q: "Does Chromebook have a built-in screen recorder?",
    a: "Yes. Press Shift + Ctrl + Show windows, choose Screen record, pick full screen, part of the screen or a window, and start. Stop with Search + Shift + X. The video saves to Downloads as a .webm file.",
  },
  {
    q: "Can I use OBS on a Chromebook?",
    a: "Not officially. OBS Studio doesn't support ChromeOS, and Linux workarounds often break screen capture. On a Chromebook, use the built-in tool or a Chrome extension.",
  },
  {
    q: "Which Chromebook screen recorder has no watermark?",
    a: "The built-in Screen capture tool, Screenity and Showthrough add no watermark. Screencastify's free plan adds a watermark.",
  },
  {
    q: "Which Chromebook screen recorder gives you a share link?",
    a: "Showthrough, Loom, Screencastify and Vidyard all give you a link to send. The built-in tool and Screenity's free recorder save a file instead.",
  },
];

const loomExtensionFaqs = [
  {
    q: "Is the Loom Chrome extension free?",
    a: "Yes, the extension is free to install. On Loom's free Starter plan you can keep up to 25 videos per person, each screen recording stops at 5 minutes, and quality goes up to 720p. Paid plans remove those limits.",
  },
  {
    q: "What quality does the Loom Chrome extension record in?",
    a: "Up to 720p on the free Starter plan and up to 1080p on paid plans. Camera-only recordings stay at 720p. For 4K you need Loom's desktop app on a paid plan.",
  },
  {
    q: "What's the difference between the Loom Chrome extension and the desktop app?",
    a: "The extension installs in seconds and records your screen, a tab or a window from Chrome. The desktop app adds HD recording up to 4K, drawing on screen, speaker notes and more camera options. Loom suggests installing both.",
  },
  {
    q: "Does the Loom Chrome extension work on a Chromebook?",
    a: "Yes. Loom's desktop app doesn't run on ChromeOS, so the Chrome extension is the way to use Loom on a Chromebook.",
  },
  {
    q: "What's a good alternative to the Loom Chrome extension?",
    a: "Showthrough is a free Chrome extension that also gives you a link the moment you stop, with no limit on videos or length. Screenity is free and open source but saves a file. Screencastify and Vidyard have free plans with limits.",
  },
];

const macRecorderFaqs = [
  {
    q: "What is the best free screen recorder for Mac?",
    a: "The built-in Screenshot toolbar (Shift + Command + 5) is free, fast and already on your Mac. If you want a share link instead of a file, Showthrough is free with no video or time limit. If you want more control for free, OBS Studio is free and open source, and Cap has a free plan for personal use.",
  },
  {
    q: "How do I screen record on a Mac?",
    a: "Press Shift + Command + 5, choose Record Entire Screen or Record Selected Portion, pick your microphone under Options, and select Record. Stop with the button in the menu bar. The video saves as a .mov file, on your desktop by default.",
  },
  {
    q: "Can a Mac screen recording include sound from apps?",
    a: "On macOS 27 or later, yes: in Shift + Command + 5, open Options and turn on Include System Audio. Older versions record only your microphone, so use an app like OBS or Cap, or a Chrome extension that records tab audio.",
  },
  {
    q: "Which Mac screen recorder gives you a share link?",
    a: "Showthrough, Loom and Cap all give you a link to send. CleanShot X can upload to its own cloud. The built-in tool, QuickTime and OBS save a file instead.",
  },
  {
    q: "Is there a Mac screen recorder without a subscription?",
    a: "Yes. The built-in tool, QuickTime, OBS and Showthrough are free, and Showthrough's paid plan is a one-time payment, like CleanShot X. Loom, Screen Studio and Cap Pro are subscriptions.",
  },
];

const oneTimeFaqs = [
  {
    q: "What is the best one-time purchase screen recorder for Mac?",
    a: "CleanShot X ($35 once) for screenshots and short clips, ScreenFlow ($199 once) for edited tutorials, and Showthrough for sharing recordings as a link: it's free with no video or time limit, and its paid plan is a single payment.",
  },
  {
    q: "Is there a screen recorder with no subscription, no watermark and no time limit?",
    a: "Yes. The Mac and Windows built-in recorders, OBS Studio and Showthrough are free with no watermark and no time limit. CleanShot X, ScreenFlow, Cap, Bandicam and Screenpresso can be bought once.",
  },
  {
    q: "Does a one-time purchase include updates forever?",
    a: "Usually not. CleanShot X and Screenpresso include a year of updates, then optional renewal. Bandicam's perpetual license covers one yearly version. You keep using the version you bought either way.",
  },
  {
    q: "Is Snagit still a one-time purchase?",
    a: "No. TechSmith moved Snagit and Camtasia to yearly subscriptions in February 2025. Snagit is $39 a year. Perpetual versions bought before then keep working.",
  },
  {
    q: "Is Loom a one-time purchase?",
    a: "No. Loom's paid plans are per user per month: $18 for Business and $24 for Business + AI. The free Starter plan stops at 25 videos and 5-minute recordings.",
  },
  {
    q: "Are lifetime deal screen recorders worth it?",
    a: "They are if you'll use the app for years and the deal says how long updates last. Check whether sharing needs a separate cloud subscription, and whether new major versions are a paid upgrade.",
  },
];

const ssPricingFaqs = [
  {
    q: "How much does Screen Studio cost?",
    a: "Screen Studio costs $9 a month billed yearly ($108 a year), or $29 a month billed monthly. Every feature is included in both plans.",
  },
  {
    q: "Is Screen Studio free?",
    a: "No. Screen Studio's pricing page lists no free version. For free raw recordings it points Mac users to the built-in Screenshot toolbar and QuickTime Player.",
  },
  {
    q: "Does Screen Studio have a lifetime license?",
    a: "Not any more. Screen Studio no longer sells one-time licenses. Licenses bought before the change still work.",
  },
  {
    q: "Is there a Screen Studio student discount?",
    a: "Yes. Students and educators can ask for 40% off through a discount request form on the pricing page.",
  },
  {
    q: "What is the cheapest alternative to Screen Studio?",
    a: "Showthrough's Studio mode is free, with a small Showthrough mark on free exports, and one payment removes it. Open-source apps like OpenScreen and Recordly are also free.",
  },
];

const ssAltFaqs = [
  {
    q: "What is the best free alternative to Screen Studio?",
    a: "Showthrough's Studio mode is free in Chrome with auto zoom, a smooth cursor and backgrounds, with a small mark on free exports. For a free desktop app, the open-source Recordly and OpenScreen are worth a look.",
  },
  {
    q: "Is there a Screen Studio alternative with a one-time payment?",
    a: "Yes. Showthrough's paid plan is a single payment, Cursorful Pro is one payment, Canvid sells a $75 lifetime license, and FocuSee has a one-time plan at $199.99.",
  },
  {
    q: "Which Screen Studio alternative works on Windows?",
    a: "Showthrough (through Chrome), FocuSee, Cursorful, Canvid, Cap and Recordly all run on Windows. Screen Studio itself is Mac only.",
  },
  {
    q: "Which alternative gives you a share link?",
    a: "Showthrough saves a share link to your own Cloudflare with no length limit. Cap and Cursorful Pro also have share links. Most others export a file.",
  },
];

const ssWindowsFaqs = [
  {
    q: "Is Screen Studio available for Windows?",
    a: "No. Screen Studio is Mac only, and its website says there are no near-future plans to add Windows support.",
  },
  {
    q: "What is the best Screen Studio alternative for Windows?",
    a: "For web apps and websites, Showthrough's Studio mode runs in Chrome on Windows and is free to start. For any Windows app, FocuSee, Cursorful's desktop app and Canvid add auto zoom.",
  },
  {
    q: "Can I use Screen Studio on Windows with a virtual machine?",
    a: "Not in a practical way. Screen Studio needs macOS, and running macOS on non-Apple hardware breaks Apple's license terms. A Windows-native or browser-based recorder is the realistic choice.",
  },
  {
    q: "Is there a free Screen Studio alternative for Windows?",
    a: "Yes. Showthrough's Studio mode is free in Chrome, with a small mark on free exports. Recordly is a free open-source app for Windows and macOS.",
  },
];

const autoZoomFaqs = [
  {
    q: "What is an auto zoom screen recorder?",
    a: "It's a screen recorder that zooms in on where you click or type, then zooms back out, without you editing anything. The zooms are placed for you after you stop recording.",
  },
  {
    q: "Is there a free screen recorder with auto zoom?",
    a: "Yes. Showthrough's Studio mode is free in Chrome, with a small Showthrough mark on free exports. Cursorful's extension is free for non-commercial use, and Recordly is free and open source.",
  },
  {
    q: "Can I change the auto zooms after recording?",
    a: "In most auto zoom recorders, yes. In Showthrough, every zoom sits on the timeline, where you can move it, change how far it zooms or delete it.",
  },
  {
    q: "Does auto zoom work on Windows?",
    a: "Yes, with a recorder that runs on Windows. Showthrough works through Chrome on Windows; FocuSee, Cursorful and Canvid have Windows apps. Screen Studio is Mac only.",
  },
];

const demoVideoFaqs = [
  {
    q: "How long should a product demo video be?",
    a: "Usually 1 to 3 minutes for a homepage or launch video, and up to 5 to 10 minutes for a sales walkthrough. Show one job from start to finish rather than every feature.",
  },
  {
    q: "What software do I need to make a product demo video?",
    a: "A screen recorder that adds zooms and a clean background, like Showthrough's Studio mode, Screen Studio or FocuSee. Add a microphone, and a camera if you want your face in it.",
  },
  {
    q: "Can I make a product demo video for free?",
    a: "Yes. Showthrough's Studio mode is free in Chrome, with auto zoom, a smooth cursor, backgrounds and MP4 export, with a small Showthrough mark on free exports.",
  },
  {
    q: "Should I show my face in a product demo?",
    a: "For sales and onboarding videos, a small camera bubble builds trust. For homepage loops and social clips, the product alone usually works better.",
  },
];

const proposalFaqs = [
  {
    q: "What should a freelance project proposal include?",
    a: "The client's problem in their words, what you'll do, what they'll get, a timeline, the price and payment terms, what isn't included, and the next step. Seven short sections is enough for most projects.",
  },
  {
    q: "How long should a freelance proposal be?",
    a: "One to two pages for most freelance projects. The client should be able to read it in a few minutes and know what they're paying for, by when.",
  },
  {
    q: "Should I give one price or several options?",
    a: "Both work. One price keeps the decision simple. Two or three options, such as a basic and a full version, let the client choose instead of deciding yes or no, but keep them clearly different.",
  },
  {
    q: "How do I make my proposal stand out?",
    a: "Restate the client's problem in their own words, keep it short, and send it fast. A two-minute video walking through the proposal also helps, because the client hears your voice and sees you understood the brief.",
  },
  {
    q: "When should I ask for payment in a proposal?",
    a: "Put payment terms in the proposal itself. A common setup is part of the fee upfront before work starts and the rest at delivery, or payments tied to milestones for longer projects.",
  },
];

const macHowToFaqs = [
  {
    q: "How do I screen record on a Mac?",
    a: "Press Shift + Command + 5, choose Record Entire Screen, Record Selected Window or Record Selected Portion, and click Record. To stop, click the Stop button in the menu bar or press Command + Control + Esc.",
  },
  {
    q: "How do I screen record on a Mac with sound?",
    a: "For your voice, open Options in the Shift + Command + 5 toolbar and pick a microphone. For sound from apps, turn on Include System Audio in Options on macOS 27 or later. On older versions, use OBS Studio, a virtual audio driver like BlackHole, or a Chrome extension that records tab audio.",
  },
  {
    q: "Where do Mac screen recordings go?",
    a: "To your Desktop by default, named \"Screen Recording [date] at [time].mov\". You can change the folder under Options > Save to.",
  },
  {
    q: "Why is my Mac screen recording silent?",
    a: "Usually because no microphone was selected in Options, or because you expected sound from an app on a macOS version older than 27, which can't record system audio with the built-in tool.",
  },
  {
    q: "How do I stop a screen recording on a Mac?",
    a: "Click the Stop button in the menu bar at the top of the screen, or press Command + Control + Esc.",
  },
];

const loomVsVidyardFaqs = [
  {
    q: "Is Loom or Vidyard better?",
    a: "Loom is better for teams sending quick updates and walkthroughs to each other. Vidyard is better for sales teams that send video to prospects and want to track who watched and connect it to their CRM.",
  },
  {
    q: "Is Vidyard cheaper than Loom?",
    a: "No. Vidyard's Starter plan is $59 per user per month billed yearly, or $89 monthly. Loom Business is $18 per user per month, or about $15 billed yearly. Both have free plans.",
  },
  {
    q: "Which has the better free plan, Loom or Vidyard?",
    a: "It depends on what you record. Loom's free plan keeps up to 25 videos, each up to 5 minutes. Vidyard's free plan gives you 5 videos a month, each up to 30 minutes. For a few longer videos, Vidyard's is better; for many short ones, Loom's is.",
  },
  {
    q: "Does Loom have sales features like Vidyard?",
    a: "Loom has some, like seeing who viewed a video, but it isn't built around sales. Vidyard adds sales-focused analytics, branded sharing pages, calls to action and CRM integrations on its paid plans.",
  },
  {
    q: "Is there an alternative to Loom and Vidyard without a monthly fee?",
    a: "Yes. Showthrough is a free Chrome extension that gives you a share link the moment you stop recording, with no limit on videos or length, and its paid plan is a one-time payment. It has no sales analytics or CRM integrations.",
  },
];

const bestRecorderFaqs = [
  {
    q: "What is the best screen recorder in 2026?",
    a: "It depends on what you record. For sending updates to clients or a team, a recorder that gives you a link, like Showthrough or Loom. For free, full control, OBS Studio. For edited tutorials, Camtasia. For polished product demos on a Mac, Screen Studio.",
  },
  {
    q: "What is the best free screen recorder?",
    a: "To send a link, Showthrough is free with no video or time limit, and copies the link the moment you stop. To save a file, OBS Studio is the most capable free recorder, on Windows, Mac and Linux, with no watermark or time limit. The tools built into Windows, macOS and ChromeOS are free too and quicker for simple recordings.",
  },
  {
    q: "Which screen recorder has no watermark and no time limit?",
    a: "OBS Studio, the built-in tools on Windows, Mac and Chromebook, Screenity, and Showthrough all record without a watermark or a time limit. Many free plans, like Screencastify's and ScreenPal's, add a watermark or cap the length.",
  },
  {
    q: "Which screen recorder is best for freelancers and agencies?",
    a: "One that gives you a share link the moment you stop, so a client can watch without downloading anything. Showthrough does this free, with no limit on videos or length; Loom does it on a per-user monthly plan.",
  },
  {
    q: "Is there a good screen recorder without a subscription?",
    a: "Yes. OBS Studio, the built-in tools and Showthrough are free, and CleanShot X and Showthrough's paid plan are one-time payments. Loom, Screen Studio, Camtasia, Cap Pro and ScreenPal's paid plans are subscriptions.",
  },
];

const remoteBestPracticesFaqs = [
  {
    q: "What are the most important remote work best practices?",
    a: "Write things down and default to async, agree on a few hours of overlap and on how fast people should reply, keep one place where decisions and documents live, and replace status meetings with short written or video updates.",
  },
  {
    q: "How do remote teams communicate well?",
    a: "By choosing the right channel for each message: chat for quick questions, a short screen recording for anything you'd otherwise explain on a call, a doc for decisions, and a live meeting only for discussion that really needs it.",
  },
  {
    q: "How do you reduce meetings on a remote team?",
    a: "Turn status updates into a written or recorded update people check on their own time, give every meeting an agenda and a decision to make, and record walkthroughs once instead of repeating them on calls.",
  },
  {
    q: "How do you work across time zones?",
    a: "Agree on two to four hours of overlap for live work, default to async for everything else, write dates and times with the time zone, and hand off work at the end of your day with a short update so the next person can carry on.",
  },
  {
    q: "What tools do remote teams need?",
    a: "Usually chat, video calls, an async video recorder, a shared docs or wiki tool, and a project management tool. Most have free plans. See our guide to remote collaboration tools.",
  },
];

const remoteCollabFaqs = [
  {
    q: "What are remote collaboration tools?",
    a: "Software that lets people work together without being in the same place: chat, video calls, async video, shared docs, whiteboards, project management and scheduling tools.",
  },
  {
    q: "What are the best free remote collaboration tools?",
    a: "Slack's free plan for chat (90 days of history), Google Meet for calls, Showthrough for async screen recordings with no video or time limit, Notion or Google Docs for docs, Miro for whiteboards (3 editable boards), and Trello for tasks (up to 10 collaborators per workspace).",
  },
  {
    q: "What tools does a small remote team need?",
    a: "Five is usually enough: chat, video calls, an async video recorder, a docs tool and a task tool. Add a whiteboard or design tool only if your work needs one.",
  },
  {
    q: "How do you collaborate remotely without more meetings?",
    a: "Use async tools for most work: post updates in chat or a doc, record a short screen video instead of explaining on a call, and keep live meetings for discussions that need a decision.",
  },
  {
    q: "Is Slack or Microsoft Teams better for remote teams?",
    a: "Teams is the natural choice if you already pay for Microsoft 365. Slack is popular with startups and agencies for its integrations and shared channels with clients. Both have free versions.",
  },
];

export const posts: Post[] = [
  {
    slug: "how-to-screen-record-on-chromebook",
    title: "How to screen record on a Chromebook (and in Chrome on any computer)",
    metaTitle: "How to screen record on a Chromebook, with audio",
    description:
      "Record your Chromebook screen with the built-in tool, add your voice and camera, and share a link instead of a file. Works in Chrome on Windows and Mac too.",
    excerpt:
      "The built-in Chromebook recorder step by step, the same job in Chrome on Windows and Mac, and how to send a link instead of a file.",
    published: "2026-11-18",
    updated: "2026-11-27",
    readingMinutes: 7,
    image: {
      src: "/blog/showthrough-recording-panel.webp",
      alt: "The Showthrough recording panel open on a web page, with camera, microphone and tab audio settings and a Start recording button",
      width: 1600,
      height: 912,
    },
    faqs: chromebookFaqs,
    Body: () => (
      <>
        <p>
          Every Chromebook has a screen recorder built in. You don&rsquo;t need to install anything to capture your screen, your voice and even your
          face. This guide shows the built-in way step by step, how to do the same in Chrome on Windows and Mac, and what to use when someone else
          needs to watch the recording.
        </p>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> press <Keys>Shift</Keys> + <Keys>Ctrl</Keys> + <Keys>Show windows</Keys> (the key with a rectangle and two
            lines). Select <strong>Screen record</strong>, choose full screen, part of the screen or one window, and start recording. Press{" "}
            <Keys>Search</Keys> + <Keys>Shift</Keys> + <Keys>X</Keys> to stop. The video saves to your <strong>Downloads</strong> folder as a .webm
            file. To share a link instead of a file, <Link href="/">Showthrough</Link> is free with no video or time limit.
          </p>
        </div>

        <h2>How to screen record on a Chromebook with the built-in tool</h2>
        <p>
          ChromeOS calls its recorder <strong>Screen capture</strong>. These steps follow{" "}
          <a href="https://support.google.com/chromebook/answer/10474268?hl=en" target="_blank" rel="noopener noreferrer">
            Google&rsquo;s Chromebook help page
          </a>
          .
        </p>
        <ol>
          <li>
            <strong>Open Screen capture.</strong> Press <Keys>Shift</Keys> + <Keys>Ctrl</Keys> + <Keys>Show windows</Keys>. If your keyboard has no
            Show windows key, press <Keys>Ctrl</Keys> + <Keys>Shift</Keys> + <Keys>F5</Keys>. You can also select the time in the bottom-right corner,
            then <strong>Screen capture</strong>.
          </li>
          <li>
            <strong>Switch to video.</strong> In the toolbar at the bottom, select <strong>Screen record</strong> (the video camera icon). The plain
            camera icon only takes screenshots.
          </li>
          <li>
            <strong>Choose what to record:</strong> <strong>Record the full screen</strong>, <strong>Record a partial screen</strong> or{" "}
            <strong>Record a window</strong>.
          </li>
          <li>
            <strong>Add sound and your camera.</strong> Select the gear icon. Under audio, pick <strong>Microphone</strong> for your voice,{" "}
            <strong>Device audio</strong> for sound playing on the Chromebook, or <strong>Device audio and microphone</strong> for both. Turn on{" "}
            <strong>Front camera</strong> to show your face. Turn on <strong>Show clicks and keys</strong> if you&rsquo;re teaching someone
            shortcuts.
          </li>
          <li>
            <strong>Start recording.</strong> For full screen, click anywhere. For part of the screen, drag to select the area, then select Record.
            For a window, click the window.
          </li>
          <li>
            <strong>Stop.</strong> Select <strong>Stop recording</strong> at the bottom right of the screen, or press <Keys>Search</Keys> +{" "}
            <Keys>Shift</Keys> + <Keys>X</Keys>.
          </li>
        </ol>
        <p>
          <strong>Where your recording goes:</strong> the Downloads folder, as a .webm video. To save somewhere else, such as Google Drive, open
          Screen capture, select the gear icon and choose <strong>Select folder</strong>.
        </p>
        <p>
          <strong>Want a GIF instead?</strong> Choose <strong>Record a partial screen</strong>, then <strong>Record GIF</strong> in the settings.
          GIFs don&rsquo;t include sound or your camera, but they&rsquo;re handy for showing a short click path in a document.
        </p>

        <h2>How to screen record in Chrome on Windows or Mac</h2>
        <p>Chrome itself has no record button. On Windows and Mac you have two choices: the recorder built into your computer, or a Chrome extension.</p>
        <p>
          <strong>Windows 11:</strong> press <Keys>Windows</Keys> + <Keys>Shift</Keys> + <Keys>R</Keys> to open the{" "}
          <a
            href="https://support.microsoft.com/en-us/windows/use-snipping-tool-to-capture-screenshots-00246869-1843-655f-f220-97299b865f6b"
            target="_blank"
            rel="noopener noreferrer"
          >
            Snipping Tool
          </a>
          &rsquo;s recorder. Select the area to record, then <strong>Start</strong>, and <strong>Stop</strong> when you&rsquo;re done. Recent versions
          can also record your microphone and PC sound. On Windows 10, the Xbox Game Bar (<Keys>Windows</Keys> + <Keys>G</Keys>) records a single app
          window.
        </p>
        <p>
          <strong>Mac:</strong> press <Keys>Shift</Keys> + <Keys>Command</Keys> + <Keys>5</Keys>, choose <strong>Record Entire Screen</strong> or{" "}
          <strong>Record Selected Portion</strong>, and pick a microphone under <strong>Options</strong>. Stop with the button in the menu bar or{" "}
          <Keys>Command</Keys> + <Keys>Control</Keys> + <Keys>Esc</Keys> (see{" "}
          <a href="https://support.apple.com/102618" target="_blank" rel="noopener noreferrer">
            Apple&rsquo;s guide
          </a>
          ). The Mac&rsquo;s built-in recorder captures your microphone but not sound playing from a browser tab, which catches many people out when
          recording a demo or a video call.
        </p>
        <p>
          <strong>A Chrome extension</strong> works the same way on every computer, Chromebooks included. Extensions can record a single tab with its
          sound, and many give you a share link instead of a file. <Link href="/">Showthrough</Link>, the one we make, does that for free with no video or time limit.
        </p>

        <h2>When you need a link, not a file</h2>
        <p>
          The built-in recorders give you a video file. That&rsquo;s fine for keeping a copy, but awkward when someone else needs to watch it. A
          ten-minute recording is too big for most email attachments, and uploading it to Drive and fixing the sharing settings takes longer than the
          recording did.
        </p>
        <p>
          I ran into this every day as a freelancer. Clients want small updates all the time: a change you made, a bug you fixed, a daily stand-up.
          The alternatives were booking a call for a two-minute update, or writing a message so long it was nearly an article. A short recording with a
          link is quicker for me and easier for the client to follow.
        </p>
        <p>
          For a while I used Loom. Its free plan stops at 25 videos and 5 minutes per recording, and the paid plan is $18 per user every month, which
          adds up fast for one person and faster for a team (see{" "}
          <Link href="/alternatives/loom">how Showthrough compares with Loom</Link>). So I built Showthrough. It&rsquo;s a Chrome extension, so it
          works the same on a Chromebook, a Windows laptop or a Mac:
        </p>
        <ol>
          <li>Click the Showthrough icon on any tab. A small panel opens on the page.</li>
          <li>Pick your camera and microphone, and turn on tab or system audio if you need it.</li>
          <li>
            Press <strong>Start recording</strong> and choose a tab, a window or your whole screen.
          </li>
        </ol>
        <figure>
          <Image
            src="/blog/showthrough-recording-panel.webp"
            alt="The Showthrough recording panel open on a web page, with camera, microphone and tab audio settings and a Start recording button"
            width={1600}
            height={912}
            sizes="(min-width: 768px) 720px, 100vw"
          />
          <figcaption>The Showthrough panel opens on the page you&rsquo;re on. Pick a camera and microphone, then start.</figcaption>
        </figure>
        <ol start={4}>
          <li>
            Talk through what you&rsquo;re showing. Your camera shows in a round bubble, and the control bar lets you pause, restart the take or delete
            it.
          </li>
          <li>
            Press <strong>Finish</strong>. The link is already copied, because the video uploaded while you were talking. Paste it into Slack, email or
            a ticket.
          </li>
        </ol>
        <figure>
          <Image
            src="/blog/showthrough-recording-controls.webp"
            alt="A Showthrough recording in progress, with the control bar for pause, restart, delete and stop on the left and a round camera bubble below it"
            width={1600}
            height={852}
            sizes="(min-width: 768px) 720px, 100vw"
          />
          <figcaption>While you record: pause, restart, delete or stop from the control bar, with your camera in the bubble.</figcaption>
        </figure>
        <p>
          Anyone with the link can watch in any browser, on any device, without an account. They can leave a comment at the exact moment in the video
          they&rsquo;re asking about.
        </p>
        <p>
          Two things are different from most recorders. There&rsquo;s no limit on the number of videos or their length. And the videos are stored in
          your own Cloudflare account, not on our servers, so they stay yours. {site.name} is free forever, and its paid plan is a one-time purchase with no subscription.{" "}
          <WatchDemoButton className="cursor-pointer font-medium text-text underline underline-offset-2">See how it works</WatchDemoButton>.
        </p>
        <p>
          If you only record now and then for yourself, the free Chromebook recorder above does the job. {site.name} is for when you send recordings
          to other people often.
        </p>

        <h2>Which way should you record?</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col" />
                <th scope="col">Chromebook built-in</th>
                <th scope="col">Windows Snipping Tool</th>
                <th scope="col">Mac Shift + Command + 5</th>
                <th scope="col">{site.name}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Cost</th>
                <td>Free</td>
                <td>Free</td>
                <td>Free</td>
                <td>Free, no limits</td>
              </tr>
              <tr>
                <th scope="row">Your voice</th>
                <td>Yes</td>
                <td>Yes, in recent versions</td>
                <td>Yes</td>
                <td>Yes</td>
              </tr>
              <tr>
                <th scope="row">Sound from a tab or the computer</th>
                <td>Yes</td>
                <td>Yes, in recent versions</td>
                <td>No</td>
                <td>Yes</td>
              </tr>
              <tr>
                <th scope="row">Your camera</th>
                <td>Yes</td>
                <td>No</td>
                <td>No</td>
                <td>Yes, in a bubble</td>
              </tr>
              <tr>
                <th scope="row">What you get</th>
                <td>A .webm file</td>
                <td>A video file</td>
                <td>A .mov file</td>
                <td>A link, ready when you stop</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Use the built-in tool when you&rsquo;re keeping the recording yourself. Use an extension when someone else needs to watch it today. If
          you&rsquo;re comparing extensions, see <Link href="/alternatives/screencastify">Showthrough vs Screencastify</Link> or{" "}
          <Link href="/alternatives">all the alternatives we compare</Link>.
        </p>

        <h2>If it isn&rsquo;t working</h2>
        <ul>
          <li>
            <strong>No sound in the recording.</strong> Open the gear icon before you record and check that an audio option is selected.
          </li>
          <li>
            <strong>The camera option is missing.</strong> On Chromebooks managed by a school or company, the administrator can turn the camera off.
            Ask your IT team.
          </li>
          <li>
            <strong>Screen capture won&rsquo;t open.</strong> Use the menu instead of the shortcut: select the time, then Screen capture. On managed
            Chromebooks, screen capture itself can be turned off.
          </li>
          <li>
            <strong>You can&rsquo;t find the file.</strong> Open the Files app and look in Downloads, or check where <strong>Select folder</strong> in
            the gear menu points.
          </li>
          <li>
            <strong>The .webm file won&rsquo;t play for someone.</strong> Most browsers play it, but some older video players don&rsquo;t. Send a link
            instead, or upload it to Google Drive and share that.
          </li>
        </ul>

        <h2>Questions people ask</h2>
        {chromebookFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "loom-pricing",
    title: "Loom pricing explained: what each plan costs and what you get",
    metaTitle: "Loom pricing explained: plans, limits and team costs",
    description:
      "Loom's Starter, Business, Business + AI and Enterprise plans compared: prices, free-plan limits, what a team really pays per year, and how to pay less.",
    excerpt:
      "Every Loom plan, what the free plan stops you doing, what a team of 5 or 10 really pays, and the cheaper ways to send screen recordings.",
    published: "2026-11-19",
    updated: "2026-11-27",
    readingMinutes: 6,
    image: {
      src: "/blog/loom-pricing.webp",
      alt: "Loom pricing explained: Starter at $0 a month, Business at $18 per user per month, and Enterprise with custom pricing",
      width: 1600,
      height: 900,
    },
    faqs: loomPricingFaqs,
    Body: () => (
      <>
        <p>
          Loom has four plans: a free Starter plan, Business, Business + AI and Enterprise. The paid plans are charged per user, every month, so the
          price you see on the pricing page is only the start of what a team pays. This guide shows what each plan costs, what the free plan stops
          you doing, and what a real team pays in a year.
        </p>

        <figure>
          <Image
            src="/blog/loom-pricing.webp"
            alt="Loom pricing explained: Starter at $0 a month, Business at $18 per user per month, and Enterprise with custom pricing"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> Starter is free, with 25 videos per person and a 5-minute limit on screen recordings. Business costs{" "}
            <strong>$18 per user per month</strong> and removes those limits. Business + AI costs <strong>$24 per user per month</strong> and adds
            Loom&rsquo;s AI tools. Enterprise is priced by quote. Paying yearly saves up to 17%. If you&rsquo;d rather not pay at all, <Link href="/">Showthrough</Link> is free with no video or time limit.
          </p>
        </div>

        <p className="text-sm">
          Prices checked on {LOOM_CHECKED} on{" "}
          <a href="https://www.loom.com/pricing" target="_blank" rel="noopener noreferrer nofollow">
            Loom&rsquo;s pricing page
          </a>
          , in US dollars, before tax. Prices change, so check there before you buy.
        </p>

        <h2>Loom&rsquo;s plans at a glance</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Plan</th>
                <th scope="col">Billed monthly</th>
                <th scope="col">Billed yearly</th>
                <th scope="col">Best for</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Starter</th>
                <td>Free</td>
                <td>Free</td>
                <td>Trying Loom, or a few short videos a month</td>
              </tr>
              <tr>
                <th scope="row">Business</th>
                <td>$18 per user</td>
                <td>About $15 per user ($180 a year)</td>
                <td>Teams that record often and need longer videos</td>
              </tr>
              <tr>
                <th scope="row">Business + AI</th>
                <td>$24 per user</td>
                <td>About $20 per user ($240 a year)</td>
                <td>Teams that want AI titles, summaries and editing</td>
              </tr>
              <tr>
                <th scope="row">Enterprise</th>
                <td colSpan={2}>Contact sales</td>
                <td>Large companies that need SSO and admin controls</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Loom&rsquo;s page says yearly billing saves up to 17% but doesn&rsquo;t print the yearly amount. The yearly figures above are the ones
          pricing trackers report, and they match a 17% discount.
        </p>

        <h2>What the free Starter plan includes</h2>
        <p>
          Starter is a real product, not just a trial, but its limits are tight if you record every day (full details in{" "}
          <Link href="/blog/is-loom-free">Is Loom free?</Link>):
        </p>
        <ul>
          <li>
            <strong>25 videos per person.</strong> Once you reach 25, you delete old videos or upgrade.
          </li>
          <li>
            <strong>5 minutes per screen recording.</strong> Meeting recordings aren&rsquo;t limited, but a screen recording stops at 5 minutes.
          </li>
          <li>
            <strong>Up to 720p video.</strong> 4K needs a paid plan.
          </li>
          <li>
            <strong>Up to 50 members</strong> in the workspace, or 10 if your account is linked to Atlassian, according to Loom&rsquo;s help
            centre.
          </li>
        </ul>
        <p>
          Starter does include transcripts, comments and emoji reactions, viewer insights, folders and integrations such as Slack, Jira and GitHub.
          It doesn&rsquo;t include password-protected videos, removing Loom&rsquo;s branding, or any AI features.
        </p>
        <p>
          When I was freelancing, the free plan was enough to understand Loom but not to use it. Five minutes isn&rsquo;t long enough to walk a
          client through a website handover, and 25 videos go quickly when clients want updates every day.
        </p>

        <h2>Business vs Business + AI: what the extra $6 buys</h2>
        <p>
          <strong>Business ($18)</strong> removes the Starter limits: unlimited videos, unlimited recording length and 4K. It adds uploading and
          downloading videos, password-protected videos, your own logo and player colours instead of Loom&rsquo;s branding, and more detailed
          engagement insights.
        </p>
        <p>
          <strong>Business + AI ($24)</strong> adds Loom AI on top: automatic titles, summaries and chapters, filler-word and silence removal, editing
          by transcript, and meeting notes. Loom marks it as its most popular plan, and you can try it free for 14 days.
        </p>
        <p>
          The AI tools are useful if your videos get searched and skimmed later, like training videos or product docs. For quick updates that people
          watch once, Business is usually enough.
        </p>

        <h2>What Loom really costs a team</h2>
        <p>Because Loom charges per user, the bill grows with every person who records. Here&rsquo;s what a year costs on Business:</p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">People recording</th>
                <th scope="col">Business, billed monthly</th>
                <th scope="col">Business, billed yearly</th>
                <th scope="col">Business + AI, billed monthly</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">1</th>
                <td>$216 a year</td>
                <td>$180 a year</td>
                <td>$288 a year</td>
              </tr>
              <tr>
                <th scope="row">3</th>
                <td>$648 a year</td>
                <td>$540 a year</td>
                <td>$864 a year</td>
              </tr>
              <tr>
                <th scope="row">5</th>
                <td>$1,080 a year</td>
                <td>$900 a year</td>
                <td>$1,440 a year</td>
              </tr>
              <tr>
                <th scope="row">10</th>
                <td>$2,160 a year</td>
                <td>$1,800 a year</td>
                <td>$2,880 a year</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          My own team of 5 was on Business at monthly billing: $90 a month, or $1,080 a year, just to send screen recordings to clients. That bill
          is what pushed me to build something else.
        </p>

        <h2>How to pay less for Loom</h2>
        <ul>
          <li>
            <strong>Pay yearly</strong> if you&rsquo;re sure you&rsquo;ll keep it. It saves up to 17%, but you commit to every seat for the year.
          </li>
          <li>
            <strong>Only pay for people who record.</strong> People who just watch don&rsquo;t need a paid seat. Check who on your team actually
            creates videos.
          </li>
          <li>
            <strong>Skip the AI plan</strong> unless you&rsquo;ll use the summaries and chapters. It&rsquo;s $6 more per person, every month.
          </li>
          <li>
            <strong>Stay on Starter</strong> if you record a few short videos a month and can live with 25 videos and 5 minutes.
          </li>
        </ul>

        <h2>Cheaper ways to send screen recordings</h2>
        <p>
          If per-user pricing is the problem, there are tools that charge differently. Some are free with no limits, some open-source recorders
          are free if you host them yourself, and others charge once instead of every month.
        </p>
        <p>
          That&rsquo;s why I built <Link href="/">Showthrough</Link>. It&rsquo;s a Chrome extension that records your screen, camera and voice and
          copies the link the moment you stop. There&rsquo;s no limit on the number of videos or their length, videos are stored in your own
          Cloudflare account, and it&rsquo;s free, with a <Link href="/pricing">one-time payment</Link> for extras instead of a monthly bill per person. That payment
          also adds AI captions, titles, summaries and chapters. There&rsquo;s a <Link href="/mac">Mac app</Link> for polished demos, but no
          Windows or mobile app yet.
        </p>
        <p>
          For a side-by-side look, see <Link href="/alternatives/loom">Showthrough vs Loom</Link> or{" "}
          <Link href="/alternatives">all the Loom alternatives we compare</Link>.
        </p>

        <h2>Questions people ask</h2>
        {loomPricingFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "async-communication",
    title: "What is async communication? Examples, benefits and how to do it well",
    metaTitle: "What is async communication? Examples and tips",
    description:
      "Async communication explained: what it means, how it differs from sync, real examples for remote teams and freelancers, and when a meeting is still better.",
    excerpt:
      "What async communication means, how it compares with meetings, real examples, and the habits that make it work for teams and freelancers.",
    published: "2026-11-21",
    updated: "2026-11-27",
    readingMinutes: 7,
    image: {
      src: "/blog/async-communication.webp",
      alt: "What is async communication? A message thread showing a message sent at 9:02 AM, seen at 2:14 PM and replied to at 6:40 PM",
      width: 1600,
      height: 900,
    },
    faqs: asyncFaqs,
    Body: () => (
      <>
        <p>
          Async communication is how most good remote work gets done. Instead of pulling everyone into a meeting, you send a message, a document or a
          short video, and people respond when they&rsquo;re ready. This guide explains what it means, when it works better than a meeting, and how
          to do it well.
        </p>

        <figure>
          <Image
            src="/blog/async-communication.webp"
            alt="What is async communication? A message thread showing a message sent at 9:02 AM, seen at 2:14 PM and replied to at 6:40 PM"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> async (asynchronous) communication is any message that doesn&rsquo;t need a reply right away. You send it
            when it suits you, and the other person reads, watches and answers when it suits them. Email, recorded video updates, shared documents
            and comments are async. Meetings, phone calls and live chats are <strong>sync</strong> (synchronous): everyone has to be there at the
            same time.
          </p>
        </div>

        <h2>Async vs sync communication</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col" />
                <th scope="col">Async</th>
                <th scope="col">Sync</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Examples</th>
                <td>Email, recorded videos, documents, comments, project boards</td>
                <td>Meetings, video calls, phone calls, live chat</td>
              </tr>
              <tr>
                <th scope="row">When people respond</th>
                <td>When it suits them, often within hours</td>
                <td>Right away</td>
              </tr>
              <tr>
                <th scope="row">Best for</th>
                <td>Updates, reviews, feedback, decisions that can wait a day</td>
                <td>Urgent problems, brainstorming, sensitive conversations</td>
              </tr>
              <tr>
                <th scope="row">Downside</th>
                <td>Slower back-and-forth; needs clear writing</td>
                <td>Interrupts focus; hard across time zones</td>
              </tr>
              <tr>
                <th scope="row">Leaves a record</th>
                <td>Yes, by default</td>
                <td>Only if someone takes notes or records it</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>Examples of async communication at work</h2>
        <ul>
          <li>
            <strong>A video walkthrough instead of a meeting.</strong> Record 2 minutes showing a design, a bug or a finished feature, and send the
            link.
          </li>
          <li>
            <strong>A written stand-up.</strong> Each person posts what they did, what&rsquo;s next and what&rsquo;s blocking them, instead of a daily
            call.
          </li>
          <li>
            <strong>Comments on a document.</strong> People review a proposal in the doc itself, on their own time.
          </li>
          <li>
            <strong>Code review.</strong> Developers leave comments on a pull request instead of reviewing it together live.
          </li>
          <li>
            <strong>A client update.</strong> A short recording of this week&rsquo;s progress, which the client watches whenever they open their
            inbox.
          </li>
        </ul>

        <h2>Why teams switch to async</h2>
        <ul>
          <li>
            <strong>Fewer interruptions.</strong> People get long stretches of focused work instead of a day broken up by calls.
          </li>
          <li>
            <strong>Time zones stop mattering.</strong> Nobody has to join a meeting at 11 pm to give a five-minute update.
          </li>
          <li>
            <strong>Better thinking.</strong> People answer after they&rsquo;ve thought it through, not on the spot.
          </li>
          <li>
            <strong>A record by default.</strong> Decisions and explanations stay findable, so new teammates can catch up on their own.
          </li>
        </ul>
        <p>
          GitLab, a company that works fully remotely, makes async its default and documents how in its public{" "}
          <a href="https://handbook.gitlab.com/handbook/company/culture/all-remote/asynchronous/" target="_blank" rel="noopener noreferrer">
            handbook on asynchronous communication
          </a>
          . It&rsquo;s one of the most thorough guides on the subject.
        </p>

        <h2>When a meeting is still better</h2>
        <p>Async is a default, not a rule. Switch to a live call when:</p>
        <ul>
          <li>Something is urgent, or broken right now.</li>
          <li>A thread has gone back and forth three times without getting anywhere.</li>
          <li>You&rsquo;re brainstorming, or making a big decision with many opinions.</li>
          <li>The conversation is sensitive, like feedback on someone&rsquo;s work or a difficult client issue.</li>
          <li>You&rsquo;re meeting someone for the first time and building trust.</li>
        </ul>

        <h2>How freelancers use async communication</h2>
        <p>
          I freelanced for five years, and clients wanted small updates all the time: a change I&rsquo;d made, a bug I&rsquo;d fixed, where the
          project stood today. The choice was usually between booking a call for a two-minute update or writing a message so long it was nearly an
          article.
        </p>
        <p>
          A short screen recording fixed both problems. The client sees exactly what changed, hears why, and watches it when it suits them. I keep
          my focus, and there&rsquo;s a record of what we agreed. These are the updates I&rsquo;d send async:
        </p>
        <ul>
          <li>
            <strong>Daily or weekly progress</strong>: what&rsquo;s done, what&rsquo;s next, what I need from them.
          </li>
          <li>
            <strong>Design and website reviews</strong>: walk through the page and explain each decision.
          </li>
          <li>
            <strong>Handover</strong>: how to edit the site, where things live, what to do if something breaks.
          </li>
          <li>
            <strong>Bug reports</strong>: show the problem happening instead of describing it.
          </li>
        </ul>

        <h2>How to do async communication well</h2>
        <ol>
          <li>
            <strong>Give full context.</strong> Write or record as if the reader knows nothing about the last conversation. Link the doc, the design
            or the ticket.
          </li>
          <li>
            <strong>Lead with the ask.</strong> Start with what you need: a decision, feedback, or nothing (just an update).
          </li>
          <li>
            <strong>Set a reply-by time.</strong> &ldquo;Can you reply by Thursday?&rdquo; stops async from turning into waiting forever.
          </li>
          <li>
            <strong>Keep videos short.</strong> Two to five minutes, one topic each. If it needs twenty minutes, it might need a meeting.
          </li>
          <li>
            <strong>Show, don&rsquo;t describe.</strong> A screen recording beats three paragraphs explaining where to click.
          </li>
          <li>
            <strong>Agree on response times.</strong> For example: messages within a working day, urgent things by phone.
          </li>
        </ol>

        <h3>A simple async stand-up</h3>
        <p>Post this at the same time each day, in writing or as a one-minute video:</p>
        <ul>
          <li>
            <strong>Done:</strong> what I finished since yesterday
          </li>
          <li>
            <strong>Next:</strong> what I&rsquo;m working on today
          </li>
          <li>
            <strong>Blocked:</strong> anything I need from someone, and by when
          </li>
        </ul>

        <h2>Tools for async communication</h2>
        <ul>
          <li>
            <strong>Writing:</strong> email, threaded chat in Slack or Teams, shared documents like Google Docs or Notion.
          </li>
          <li>
            <strong>Project tracking:</strong> boards and issue trackers like Trello, Linear or Jira, where status updates live next to the work.
          </li>
          <li>
            <strong>Video:</strong> screen recorders that give you a link to share, so you can show instead of write.
          </li>
        </ul>
        <p>
          For video, I built <Link href="/">Showthrough</Link>, a Chrome extension that records your screen, camera and voice and copies the link the
          moment you stop. It&rsquo;s free, with no limit on the number of videos or their length, and on the paid plan viewers can comment at the exact
          moment they&rsquo;re asking about. If you&rsquo;re comparing options, see <Link href="/alternatives">the screen recorders we compare</Link>.
        </p>

        <h2>Questions people ask</h2>
        {asyncFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "is-loom-free",
    title: "Is Loom free? Loom's free Starter plan and its limits, explained",
    metaTitle: "Is Loom free? Loom Starter plan limits explained",
    description:
      "Loom's free plan is called Starter: $0, but it stops at 25 videos and 5-minute recordings. What it includes, how it compares with Business, and when to pay.",
    excerpt:
      "What Loom's free plan includes, what happens when you hit 25 videos or 5 minutes, and whether you'll need to pay.",
    published: "2026-11-21",
    updated: "2026-12-08",
    readingMinutes: 6,
    image: {
      src: "/blog/is-loom-free.webp",
      alt: "Is Loom free? A free plan card showing 25 of 25 videos used, a 5-minute recording timer at 0:00 and 720p video, with a recording limit reached warning",
      width: 1600,
      height: 900,
    },
    faqs: isLoomFreeFaqs,
    Body: () => (
      <>
        <p>
          Yes, Loom has a free plan. It&rsquo;s called Starter, and it&rsquo;s enough to try Loom and send the occasional short video. But it has
          two limits that most people hit quickly: 25 videos and 5 minutes per recording. Here&rsquo;s what the free plan includes, what happens at
          those limits, and when it&rsquo;s worth paying.
        </p>

        <figure>
          <Image
            src="/blog/is-loom-free.webp"
            alt="Is Loom free? A free plan card showing 25 of 25 videos used, a 5-minute recording timer at 0:00 and 720p video, with a recording limit reached warning"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> Loom&rsquo;s Starter plan is free, with up to <strong>25 videos per person</strong>, a{" "}
            <strong>5-minute limit</strong> on each screen recording, and video up to <strong>720p</strong>. Removing those limits costs $18 per user
            per month on the Business plan. For a free alternative without those limits, <Link href="/">Showthrough</Link> is free with no video or time limit.
          </p>
        </div>

        <p className="text-sm">
          Prices and plan limits rechecked on 8 December 2026 against{" "}
          <a href="https://www.loom.com/pricing" target="_blank" rel="noopener noreferrer nofollow">
            Loom&rsquo;s pricing page
          </a>
          ; other details checked on 21 November 2026 against{" "}
          <a href="https://support.atlassian.com/loom/docs/how-long-can-i-record/" target="_blank" rel="noopener noreferrer nofollow">
            Loom&rsquo;s help centre
          </a>
          .
        </p>

        <h2>What is Loom&rsquo;s Starter plan?</h2>
        <p>
          Starter is the name of Loom&rsquo;s free plan. It costs $0, needs no card, and Loom&rsquo;s pricing page lists no time limit on it, so
          it isn&rsquo;t a trial: you can stay on it as long as you like. If you see &ldquo;Loom Starter plan cost&rdquo; anywhere, the answer is
          nothing; the limits below are what you pay with instead.
        </p>

        <h2>Loom Starter vs Business: what changes when you pay</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col"></th>
                <th scope="col">Starter (free)</th>
                <th scope="col">Business</th>
                <th scope="col">Business + AI</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Price</th>
                <td>$0</td>
                <td>$18 per user per month</td>
                <td>$24 per user per month</td>
              </tr>
              <tr>
                <th scope="row">Videos</th>
                <td>25 per person</td>
                <td>Unlimited</td>
                <td>Unlimited</td>
              </tr>
              <tr>
                <th scope="row">Recording length</th>
                <td>5 minutes</td>
                <td>Unlimited</td>
                <td>Unlimited</td>
              </tr>
              <tr>
                <th scope="row">Video quality</th>
                <td>Up to 720p</td>
                <td>Up to 4K</td>
                <td>Up to 4K</td>
              </tr>
              <tr>
                <th scope="row">Loom&rsquo;s AI tools</th>
                <td>No</td>
                <td>No</td>
                <td>Yes</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Paying yearly saves up to 17%. For what a whole team pays in a year, see <Link href="/blog/loom-pricing">Loom pricing explained</Link>.
        </p>

        <h2>What Loom&rsquo;s free plan includes</h2>
        <ul>
          <li>Screen, camera and microphone recording, shared as a link</li>
          <li>Transcripts, comments and emoji reactions</li>
          <li>Viewer insights, folders and privacy controls</li>
          <li>Integrations such as Slack, Jira, GitHub and Gmail</li>
          <li>Unlimited screenshots</li>
        </ul>
        <p>
          It doesn&rsquo;t include password-protected videos, removing Loom&rsquo;s branding, uploading or downloading videos, 4K, or any of
          Loom&rsquo;s AI tools.
        </p>

        <h2>The limits you&rsquo;ll hit</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Limit</th>
                <th scope="col">Free Starter plan</th>
                <th scope="col">What happens</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Videos</th>
                <td>25 per person</td>
                <td>At 25, you can&rsquo;t record until you delete videos or upgrade. Archived videos still count.</td>
              </tr>
              <tr>
                <th scope="row">Recording length</th>
                <td>5 minutes</td>
                <td>The timer counts down from 5:00 and the recording ends at zero.</td>
              </tr>
              <tr>
                <th scope="row">Video quality</th>
                <td>Up to 720p</td>
                <td>Fine for most screens; small text can look soft.</td>
              </tr>
              <tr>
                <th scope="row">Members</th>
                <td>Up to 50 on the pricing page</td>
                <td>Loom&rsquo;s help centre says accounts linked to Atlassian are limited to 10 users on Starter.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          The 5-minute limit is the one that hurts most. A website handover, a code review or a walkthrough of a new feature rarely fits in five
          minutes, and when the timer runs out the recording simply stops.
        </p>
        <p>
          When I was freelancing, I found the free plan was more for understanding Loom than for using it. Clients wanted updates every day, so 25
          videos went quickly, and deleting old videos to make room meant deleting the record of what I&rsquo;d sent.
        </p>

        <h2>Is there a free trial of the paid plans?</h2>
        <p>
          Yes. You can try Business + AI free for 14 days. After the trial, you&rsquo;re moved back to Starter unless you pay, and the 25-video and
          5-minute limits apply again. If you already have more than 25 videos, you keep access to them, but you can&rsquo;t record new ones until
          you&rsquo;re back under 25.
        </p>

        <h2>Is Loom free for teachers and students?</h2>
        <p>
          Not any more. Loom used to offer a free education plan, but its help centre now says that plan is closed to new applicants. Verified
          teachers and students can get{" "}
          <a href="https://support.atlassian.com/loom/docs/loom-education-discount-verification/" target="_blank" rel="noopener noreferrer nofollow">
            a discount of up to 75%
          </a>{" "}
          on paid plans instead. Some school websites still describe the old free plan, so check the date on anything you read.
        </p>

        <h2>Is the free plan enough for you?</h2>
        <p>
          <strong>Stay on free</strong> if you send a few short videos a month, mostly under five minutes, and don&rsquo;t mind deleting old ones.
        </p>
        <p>
          <strong>You&rsquo;ll outgrow it</strong> if you send updates daily, record walkthroughs longer than five minutes, or want to keep every
          video you&rsquo;ve sent. Then the options are Loom Business at $18 per user per month (see{" "}
          <Link href="/blog/loom-pricing">Loom pricing explained</Link>), or a different tool.
        </p>

        <h2>Alternatives without the limits</h2>
        <p>
          Some screen recorders are free and open source if you host them yourself; others charge once instead of every month. I built{" "}
          <Link href="/">Showthrough</Link> after hitting Loom&rsquo;s limits: there&rsquo;s no cap on the number of videos or their length, your
          videos are stored in your own Cloudflare account, and it&rsquo;s free forever (the paid plan is a <Link href="/pricing">one-time payment</Link>). That
          payment also adds AI captions, titles, summaries and chapters. For a full comparison, see <Link href="/alternatives/loom">Showthrough vs Loom</Link> or{" "}
          <Link href="/alternatives">all the alternatives we compare</Link>.
        </p>

        <h2>Questions people ask</h2>
        {isLoomFreeFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "free-loom-alternatives",
    title: "8 free Loom alternatives, and what each free plan really allows",
    metaTitle: "8 free Loom alternatives and their real limits",
    description:
      "Eight free Loom alternatives compared: Showthrough, Screenity, OBS, Cap, Vidyard, Screencastify, ScreenPal and Zight. The real limits on each free plan, and who each suits.",
    excerpt:
      "Eight screen recorders with a free plan, the limits on each one, and which to pick for client updates, tutorials or long recordings.",
    published: "2026-11-22",
    updated: "2026-11-27",
    readingMinutes: 7,
    image: {
      src: "/blog/free-loom-alternatives.webp",
      alt: "Screen recorder cards labelled with free-plan limits such as 5 min, 30 min and 10 videos, and one card highlighted in orange labelled no limit",
      width: 1600,
      height: 900,
    },
    faqs: freeAltsFaqs,
    Body: () => (
      <>
        <p>
          Loom&rsquo;s free plan stops at 25 videos and 5 minutes per recording (see{" "}
          <Link href="/blog/is-loom-free">Is Loom free?</Link>). If that&rsquo;s too tight, there are free screen recorders that go further. Each one
          has its own catch: a monthly cap, a watermark, or no share link at all. Here are eight worth trying, with the real limits on each free plan.
        </p>

        <figure>
          <Image
            src="/blog/free-loom-alternatives.webp"
            alt="Screen recorder cards labelled with free-plan limits such as 5 min, 30 min and 10 videos, and one card highlighted in orange labelled no limit"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> for free share links with no video or time limit, use <strong><Link href="/">Showthrough</Link></strong>: it records in Chrome and
            copies the link the moment you stop. To record to a file in Chrome, use <strong>Screenity</strong>, which is free and open source. For long,
            high-quality recordings on a desktop, use <strong>OBS Studio</strong>. <strong>Cap</strong> gives you 25 free share links a month, 5 minutes
            each.
          </p>
        </div>

        <p className="text-sm">Free plans checked on {FREE_ALTS_CHECKED} on each tool&rsquo;s own website. Free plans change often, so check before you rely on one.</p>

        <h2>The free plans at a glance</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                <th scope="col">Free plan limit</th>
                <th scope="col">Share link</th>
                <th scope="col">Best for</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Showthrough</th>
                <td>No video or time limit</td>
                <td>Yes, the moment you stop</td>
                <td>Client and team updates with no limits</td>
              </tr>
              <tr>
                <th scope="row">Screenity</th>
                <td>No video or time limit</td>
                <td>No, saves a file</td>
                <td>Recording in Chrome without limits</td>
              </tr>
              <tr>
                <th scope="row">OBS Studio</th>
                <td>No limits</td>
                <td>No, saves a file</td>
                <td>Long, high-quality desktop recordings</td>
              </tr>
              <tr>
                <th scope="row">Cap</th>
                <td>25 share links a month, 5 minutes each</td>
                <td>Yes</td>
                <td>Developers who want open source</td>
              </tr>
              <tr>
                <th scope="row">Vidyard</th>
                <td>5 videos a month, 30 minutes each</td>
                <td>Yes</td>
                <td>Sales outreach videos</td>
              </tr>
              <tr>
                <th scope="row">Screencastify</th>
                <td>10 videos, 30 minutes each, watermark</td>
                <td>Yes</td>
                <td>Teachers and classrooms</td>
              </tr>
              <tr>
                <th scope="row">ScreenPal</th>
                <td>15 minutes per recording</td>
                <td>Yes</td>
                <td>Tutorials with light editing</td>
              </tr>
              <tr>
                <th scope="row">Zight</th>
                <td>5 minutes per recording, 720p, 1 GB storage</td>
                <td>Yes</td>
                <td>Quick screenshots, GIFs and clips</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>1. Showthrough: free share links with no limits</h2>
        <p>
          <Link href="/">Showthrough</Link> is the one we make, so read this with that in mind. It&rsquo;s a Chrome extension that records your screen,
          camera and voice and copies a share link the moment you stop. The free plan has no limit on how many videos you record or how long they
          are, no watermark, and viewers watch in any browser without an account. It can do that because your videos are stored in your own
          Cloudflare account, which you connect in one click while we handle the setup.
        </p>
        <p>
          <strong>The catch:</strong> you need a free Cloudflare account. Comments, reactions, team members, notifications, and AI captions
          and summaries are on the paid plan, which is a <Link href="/pricing">one-time payment</Link>, not a subscription.
        </p>

        <h2>2. Screenity: free and unlimited in Chrome</h2>
        <p>
          <a href="https://screenity.io/extension" target="_blank" rel="noopener noreferrer nofollow">
            Screenity
          </a>{" "}
          is a Chrome extension that records your screen, a tab or your camera. The recorder is free and open source, with no watermark and no time
          limit, and you don&rsquo;t need an account. You can draw on the screen, blur parts of it and highlight clicks while you record.
        </p>
        <p>
          <strong>The catch:</strong> your video is saved to your computer, so to send it you have to upload it somewhere yourself. The editor, with
          zooms and captions, is a paid upgrade.
        </p>

        <h2>3. OBS Studio: free, powerful, and harder to learn</h2>
        <p>
          <a href="https://obsproject.com" target="_blank" rel="noopener noreferrer nofollow">
            OBS Studio
          </a>{" "}
          is a free, open-source app for Windows, Mac and Linux. It has no limits on the number or length of recordings, and it&rsquo;s the tool most
          streamers and YouTubers use. You can mix your screen, camera and several microphones into one video.
        </p>
        <p>
          <strong>The catch:</strong> setting up scenes and sources takes time, and it has no editor or share links. It&rsquo;s overkill for a
          two-minute update to a client.
        </p>

        <h2>4. Cap: open source, with free share links</h2>
        <p>
          <a href="https://cap.so/pricing" target="_blank" rel="noopener noreferrer nofollow">
            Cap
          </a>{" "}
          is the closest open-source match to Loom: record on Mac, Windows or Linux and get a link to share. The free plan is for personal use and
          gives you 25 share links a month, each up to 5 minutes. You can also host Cap yourself.
        </p>
        <p>
          <strong>The catch:</strong> 5 minutes per shared video is the same limit as Loom&rsquo;s free plan. For a full comparison, see{" "}
          <Link href="/alternatives/cap">Showthrough vs Cap</Link>.
        </p>

        <h2>5. Vidyard: 30-minute videos, 5 a month</h2>
        <p>
          <a href="https://www.vidyard.com/pricing/" target="_blank" rel="noopener noreferrer nofollow">
            Vidyard
          </a>{" "}
          is built for sales teams. Its free plan lets you record up to 30 minutes per video, which is six times longer than Loom&rsquo;s free plan.
        </p>
        <p>
          <strong>The catch:</strong> you get 5 videos a month, and most of the extras, such as captions, custom thumbnails and the analytics
          dashboard, are on paid plans. See <Link href="/alternatives/vidyard">Showthrough vs Vidyard</Link>.
        </p>

        <h2>6. Screencastify: made for classrooms</h2>
        <p>
          <a href="https://www.screencastify.com/pricing" target="_blank" rel="noopener noreferrer nofollow">
            Screencastify
          </a>{" "}
          is a Chrome recorder popular with teachers. The free plan lets you create or upload 10 videos of up to 30 minutes each, and you can keep and
          share them for as long as you like. Inviting colleagues adds 5 bonus videos for each one, up to 20 in total.
        </p>
        <p>
          <strong>The catch:</strong> free videos carry a Castify watermark, which looks odd in front of a client. See{" "}
          <Link href="/alternatives/screencastify">Showthrough vs Screencastify</Link>.
        </p>

        <h2>7. ScreenPal: 15-minute recordings with an editor</h2>
        <p>
          <a href="https://screenpal.com/plans" target="_blank" rel="noopener noreferrer nofollow">
            ScreenPal
          </a>
          , formerly Screencast-O-Matic, lets you record up to 15 minutes at a time on the free plan. It includes a basic editor for cutting, cropping,
          adding text and recording a voiceover.
        </p>
        <p>
          <strong>The catch:</strong> the free plan doesn&rsquo;t record system audio, so sound playing on your computer won&rsquo;t be captured.
          Its pricing page is also unclear about how many videos free users can host. See{" "}
          <Link href="/alternatives/screenpal">Showthrough vs ScreenPal</Link>.
        </p>

        <h2>8. Zight: screenshots, GIFs and short videos</h2>
        <p>
          <a href="https://zight.com/pricing/" target="_blank" rel="noopener noreferrer nofollow">
            Zight
          </a>
          , formerly CloudApp, puts screenshots, GIFs and screen recordings in one app. The free plan allows 5-minute recordings at up to 720p, with
          1 GB of storage in total and access to your last 50 captures.
        </p>
        <p>
          <strong>The catch:</strong> 5 minutes and 1 GB fill up fast if you record every day. See{" "}
          <Link href="/alternatives/zight">Showthrough vs Zight</Link>.
        </p>

        <h2>Your computer may already have a free recorder</h2>
        <p>
          Windows 11 (<Keys>Windows</Keys> + <Keys>Shift</Keys> + <Keys>R</Keys>), Mac (<Keys>Shift</Keys> + <Keys>Command</Keys> + <Keys>5</Keys>)
          and every Chromebook come with a screen recorder. They&rsquo;re free and have no time limit, but like Screenity and OBS they give you a file,
          not a link. The steps are in{" "}
          <Link href="/blog/how-to-screen-record-on-chromebook">how to screen record on a Chromebook, Windows or Mac</Link>.
        </p>

        <h2>Which one should you pick?</h2>
        <ul>
          <li>
            <strong>Updates to clients or teammates every day, with a link and no limits:</strong> Showthrough.
          </li>
          <li>
            <strong>Short updates to clients, a few a month:</strong> Cap, or stay on Loom&rsquo;s free plan.
          </li>
          <li>
            <strong>Long walkthroughs or handovers:</strong> Vidyard or Screencastify (30 minutes), or Screenity if you don&rsquo;t need a link.
          </li>
          <li>
            <strong>Tutorials you want to edit:</strong> ScreenPal or OBS Studio.
          </li>
          <li>
            <strong>Screenshots and quick GIFs as well as video:</strong> Zight.
          </li>
        </ul>
        <p>
          When I started freelancing, I sent client updates mostly as text messages, Google Docs or Google Meet calls. Writing out something that
          was easier to show took a long time, and booking a call for a two-minute update wasted everyone&rsquo;s time. Loom fixed that, but its
          free plan ran out quickly: clients wanted small updates every day, so the 25-video and 5-minute limits came up within a week or two.
          That&rsquo;s the trade-off with almost every tool on this list. The ones with no limits give you a file to upload yourself, and the ones
          that give you a link cap how much you can record. Showthrough is the exception, and it&rsquo;s why I built it.
        </p>

        <h2>What Showthrough&rsquo;s paid plan adds</h2>
        <p>
          Everything above is free in <Link href="/">Showthrough</Link>, for good. If you want more, the paid plan is a 
          <Link href="/pricing">one-time payment</Link> instead of a monthly fee, and it covers your whole team. It adds comments and reactions at the
          exact moment in the video, live notifications when someone watches, team members with no per-seat pricing, and folders. For more
          options, see <Link href="/alternatives">all the Loom alternatives we compare</Link>.
        </p>

        <h2>Questions people ask</h2>
        {freeAltsFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "download-loom-videos",
    title: "How to download a Loom video (and why the button is missing)",
    metaTitle: "How to download a Loom video, step by step",
    description:
      "Download your Loom videos as MP4 in three steps, let viewers download them, and fix a missing Download button. Plus what the free plan allows and bulk export.",
    excerpt:
      "The three steps to download a Loom video, who's allowed to, why the button disappears, and how to get your whole library out.",
    published: "2026-11-22",
    updated: "2026-11-27",
    readingMinutes: 6,
    image: {
      src: "/blog/download-loom-videos.webp",
      alt: "A video player with its menu open and Download highlighted, saving the video as an .mp4 file, with a lock badge for plans that can't download",
      width: 1600,
      height: 900,
    },
    faqs: loomDownloadFaqs,
    Body: () => (
      <>
        <p>
          Loom lets you download your videos as MP4 files, but only on some plans and roles. That&rsquo;s why so many people go looking for the
          Download button and can&rsquo;t find it. This guide shows the steps, who&rsquo;s allowed to download, why the button goes missing, and
          what to do if you want your whole library.
        </p>

        <figure>
          <Image
            src="/blog/download-loom-videos.webp"
            alt="A video player with its menu open and Download highlighted, saving the video as an .mp4 file, with a lock badge for plans that can't download"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> open the video from your Loom Library, open the menu above the video, and choose{" "}
            <strong>Download</strong>. You get an MP4 file. This works for admins and creators on Business and Business + AI, admins on
            Education, and admins and members on Enterprise. On the free Starter plan, nobody can download. <Link href="/">Showthrough</Link> is free, and you can download any of
            your videos as an MP4.
          </p>
        </div>

        <p className="text-sm">
          Checked on 22 November 2026 against{" "}
          <a href="https://support.atlassian.com/loom/docs/download-your-loom-video/" target="_blank" rel="noopener noreferrer nofollow">
            Loom&rsquo;s help centre
          </a>
          .
        </p>

        <h2>How to download your own Loom video</h2>
        <ol>
          <li>
            <strong>Open your Library</strong> at loom.com/my-videos and select the video.
          </li>
          <li>
            <strong>Open the menu above the video.</strong>
          </li>
          <li>
            <strong>Select Download.</strong> The video saves to your computer as an MP4.
          </li>
        </ol>
        <p>
          If you see a &ldquo;Polishing pixels&rdquo; message, the file isn&rsquo;t ready yet. Long videos can take a while to process; Loom
          suggests allowing up to 30 minutes before the download is available.
        </p>

        <h2>Who can download, by plan</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Plan</th>
                <th scope="col">Who can download</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Starter (free)</th>
                <td>Nobody, not even the video&rsquo;s creator</td>
              </tr>
              <tr>
                <th scope="row">Business and Business + AI</th>
                <td>Admins and creators</td>
              </tr>
              <tr>
                <th scope="row">Education</th>
                <td>Admins only</td>
              </tr>
              <tr>
                <th scope="row">Enterprise</th>
                <td>Admins and members (unless an admin turns downloads off for everyone)</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          The Creator Lite and Viewer roles can&rsquo;t download on any plan. If you&rsquo;re weighing an upgrade just to get your videos out, see{" "}
          <Link href="/blog/loom-pricing">Loom pricing explained</Link> for what each plan costs.
        </p>

        <h2>How to let viewers download your video</h2>
        <p>If you&rsquo;re on a paid plan, you can let the people you share with download too:</p>
        <ul>
          <li>
            <strong>For one video:</strong> open it, select <strong>Settings</strong>, turn on <strong>Allow downloads</strong>, then refresh
            the page.
          </li>
          <li>
            <strong>For all your videos:</strong> open any video, go to <strong>Settings</strong>, scroll down to{" "}
            <strong>Set defaults&hellip;</strong>, open the <strong>Audience</strong> tab, turn on <strong>Downloads</strong> and save.
          </li>
        </ul>
        <p>
          There&rsquo;s a catch: viewers can only download if they&rsquo;re signed in to Loom with a paid workspace role (creator or admin). A
          client who just opens your link without a Loom account can&rsquo;t download, whatever your settings say.
        </p>

        <h2>Why the Download button is missing</h2>
        <ul>
          <li>
            <strong>You&rsquo;re on the free plan,</strong> or your role is Creator Lite or Viewer.
          </li>
          <li>
            <strong>The video is still processing.</strong> Wait a few minutes, up to 30 for long recordings.
          </li>
          <li>
            <strong>It uses Variables</strong> (personalised versions of one video). These can&rsquo;t be downloaded.
          </li>
          <li>
            <strong>It&rsquo;s a meeting recording</strong> and you weren&rsquo;t the organiser.
          </li>
          <li>
            <strong>It&rsquo;s larger than 20 GB,</strong> roughly three hours of 4K. Loom&rsquo;s support team has to help with those.
          </li>
          <li>
            <strong>Your Enterprise admin has turned downloads off</strong> for the organisation.
          </li>
        </ul>
        <p>
          If the button is there but no file appears, Loom suggests clearing your cache and cookies or trying another browser.
        </p>

        <h2>What you lose in the downloaded file</h2>
        <p>
          The MP4 keeps any trims you made, but not the extras Loom adds on top: calls to action, filler word and silence removal, chapters and
          closed captions. If you recorded at an unusual screen shape, the file keeps that shape, so it can look stretched in other players. Loom
          recommends recording at a 16:9 resolution to avoid this.
        </p>

        <h2>Can you download all your Loom videos at once?</h2>
        <p>
          Not from Loom itself. Bulk download is still an{" "}
          <a href="https://jira.atlassian.com/browse/LOOM-168" target="_blank" rel="noopener noreferrer nofollow">
            open feature request
          </a>
          , so you download videos one at a time. If you have hundreds, some competitors offer migration tools, such as{" "}
          <a href="https://www.tella.com/tools/tella-transfer" target="_blank" rel="noopener noreferrer nofollow">
            Tella Transfer
          </a>{" "}
          and Cap&rsquo;s Loom importer.
        </p>
        <p>
          Be careful with third-party &ldquo;Loom downloader&rdquo; sites and extensions. Most only work on public videos, and some ask for your
          Loom password or browser cookies to reach private ones. Never hand those over to a tool you don&rsquo;t trust; it&rsquo;s full access
          to your account.
        </p>

        <h2>Why owning your videos matters</h2>
        <p>
          When I was freelancing, I paid for Loom, and my library became a record of everything I&rsquo;d sent clients: changes, fixes,
          handovers. I never once downloaded a video. I only realised later that all of it lived in Loom&rsquo;s account, not mine. If I&rsquo;d
          wanted to stop paying, I&rsquo;d first have had to download hundreds of videos one by one, because once you drop to the free plan,
          nobody can download at all.
        </p>
        <p>
          That&rsquo;s one reason I built <Link href="/">Showthrough</Link> to store videos in your own Cloudflare account instead of ours.
          Connecting it is one click, and we handle the setup. A plan change can&rsquo;t lock you out of your own recordings, because they never
          sat on our servers, and you can download any video as a file whenever you like. It&rsquo;s free forever, and the paid plan is a <Link href="/pricing">one-time payment</Link>. For other options, see{" "}
          <Link href="/alternatives">the best Loom alternatives</Link>.
        </p>

        <h2>Questions people ask</h2>
        {loomDownloadFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "how-to-screen-record-on-windows",
    title: "How to screen record on Windows 11 and 10 (with audio)",
    metaTitle: "How to screen record on Windows 11 and 10, with audio",
    description:
      "Screen record on Windows 11 with the Snipping Tool, or on Windows 10 with the Xbox Game Bar or PowerPoint. Add your voice, find your recordings and share a link.",
    excerpt:
      "Three free ways to record your screen on Windows, with sound, where the files go, and what to do when something doesn't work.",
    published: "2026-11-23",
    updated: "2026-11-27",
    readingMinutes: 7,
    image: {
      src: "/blog/how-to-screen-record-on-windows.webp",
      alt: "A laptop screen with a dashed orange selection box around one app window, an orange record button, and a microphone with a sound wave beside the laptop",
      width: 1600,
      height: 900,
    },
    faqs: windowsRecordFaqs,
    Body: () => (
      <>
        <p>
          Windows has screen recording built in, so you don&rsquo;t need to install anything. Which tool you use depends on your version: Windows 11
          has the Snipping Tool, and both Windows 11 and 10 have the Xbox Game Bar. If you have Microsoft Office, PowerPoint can record too. This
          guide covers all three, how to include sound, where your recordings go, and what to do when you need to send one to someone.
        </p>

        <figure>
          <Image
            src="/blog/how-to-screen-record-on-windows.webp"
            alt="A laptop screen with a dashed orange selection box around one app window, an orange record button, and a microphone with a sound wave beside the laptop"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> on Windows 11, press <Keys>Windows</Keys> + <Keys>Shift</Keys> + <Keys>R</Keys>, drag to select part
            of the screen, select <strong>Start</strong>, then <strong>Stop</strong>. The video saves as an MP4 in{" "}
            <strong>Videos &gt; Screen Recordings</strong>. On Windows 10, open the app you want to record and press <Keys>Windows</Keys> +{" "}
            <Keys>Alt</Keys> + <Keys>R</Keys> to record with the Xbox Game Bar. To share a link instead of a file, <Link href="/">Showthrough</Link> is free with no video or time limit.
          </p>
        </div>

        <h2>Method 1: the Snipping Tool (Windows 11)</h2>
        <p>
          The Snipping Tool is the easiest way to record on Windows 11. These steps follow{" "}
          <a
            href="https://support.microsoft.com/en-us/windows/use-snipping-tool-to-capture-screenshots-00246869-1843-655f-f220-97299b865f6b"
            target="_blank"
            rel="noopener noreferrer"
          >
            Microsoft&rsquo;s Snipping Tool guide
          </a>
          .
        </p>
        <ol>
          <li>
            <strong>Open the recorder.</strong> Press <Keys>Windows</Keys> + <Keys>Shift</Keys> + <Keys>R</Keys>. Or open the Snipping Tool,
            select <strong>Record</strong>, then <strong>New</strong>.
          </li>
          <li>
            <strong>Select the area.</strong> Drag a rectangle over the part of the screen you want to record. Drag across the whole screen to
            record everything.
          </li>
          <li>
            <strong>Turn on sound if you need it.</strong> In recent versions, the toolbar has a microphone button for your voice and a button for
            system audio (sound playing on the computer). If you don&rsquo;t see them, update the Snipping Tool from the Microsoft Store.
          </li>
          <li>
            <strong>Select Start.</strong> You can pause and resume from the toolbar while you record.
          </li>
          <li>
            <strong>Select Stop</strong> when you&rsquo;re done. The recording opens in the Snipping Tool, where you can save it, copy it or open it
            in Clipchamp to edit.
          </li>
        </ol>
        <p>
          <strong>Where it goes:</strong> Videos &gt; Screen Recordings, as an MP4, if automatic saving is on. If a recording seems to have
          vanished, open the Snipping Tool&rsquo;s settings and check that <strong>Automatically save original screen recordings</strong> is
          turned on; without it, an unsaved recording is lost when you close the window.
        </p>

        <h2>Method 2: the Xbox Game Bar (Windows 10 and 11)</h2>
        <p>
          Despite the name, the Game Bar records any app, not just games. It&rsquo;s the built-in option on Windows 10. See{" "}
          <a
            href="https://support.microsoft.com/en-us/windows/record-your-screen-with-xbox-game-bar-5328cd25-9046-4472-8a14-c485f138802c"
            target="_blank"
            rel="noopener noreferrer"
          >
            Microsoft&rsquo;s Game Bar guide
          </a>{" "}
          for the full details.
        </p>
        <ol>
          <li>
            <strong>Turn it on</strong> in Settings: search for &ldquo;Xbox Game Bar&rdquo; and switch it on.
          </li>
          <li>
            <strong>Open the app you want to record,</strong> such as your browser.
          </li>
          <li>
            <strong>Press</strong> <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>R</Keys> to start recording.
          </li>
          <li>
            <strong>Toggle your microphone</strong> with <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>M</Keys>. To see the controls, press{" "}
            <Keys>Windows</Keys> + <Keys>G</Keys>.
          </li>
          <li>
            <strong>Press</strong> <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>R</Keys> again to stop.
          </li>
        </ol>
        <p>
          <strong>Where it goes:</strong> Videos &gt; Captures, as an MP4.
        </p>
        <p>
          <strong>The catch:</strong> the Game Bar records one app window at a time. It won&rsquo;t record the desktop or File Explorer, so it&rsquo;s
          no good for showing someone how to move between apps.
        </p>

        <h2>Method 3: PowerPoint (if you have Microsoft Office)</h2>
        <p>
          PowerPoint has a screen recorder that works on Windows 10 and 11, and it can record the whole screen, which the Game Bar can&rsquo;t.
        </p>
        <ol>
          <li>
            Open PowerPoint and go to <strong>Insert &gt; Screen Recording</strong>.
          </li>
          <li>
            Choose <strong>Select Area</strong> and drag over what you want to record. PowerPoint records your microphone and mouse pointer by
            default.
          </li>
          <li>
            Select <strong>Record</strong>. Stop with <Keys>Windows</Keys> + <Keys>Shift</Keys> + <Keys>Q</Keys>.
          </li>
          <li>
            The recording is added to your slide. Right-click it and choose <strong>Save Media as</strong> to keep it as a video file.
          </li>
        </ol>
        <p>
          PowerPoint records your microphone, but sound playing on the computer usually needs extra Windows sound settings, so use the Snipping Tool
          if you need system audio.
        </p>

        <h2>Which one should you use?</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                <th scope="col">Windows</th>
                <th scope="col">Records</th>
                <th scope="col">Sound</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Snipping Tool</th>
                <td>11</td>
                <td>Any area or the full screen</td>
                <td>Microphone and system audio in recent versions</td>
              </tr>
              <tr>
                <th scope="row">Xbox Game Bar</th>
                <td>10 and 11</td>
                <td>One app window, not the desktop</td>
                <td>System audio, microphone on demand</td>
              </tr>
              <tr>
                <th scope="row">PowerPoint</th>
                <td>10 and 11, with Office</td>
                <td>Any area or the full screen</td>
                <td>Microphone</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>Common problems</h2>
        <ul>
          <li>
            <strong>Windows + Shift + R does nothing.</strong> Screen recording in the Snipping Tool needs Windows 11. Update Windows, then update the
            Snipping Tool from the Microsoft Store. On Windows 10, use the Game Bar or PowerPoint.
          </li>
          <li>
            <strong>There&rsquo;s no sound.</strong> Check the microphone and system audio buttons before you press Start; they&rsquo;re easy to
            miss. In the Game Bar, the microphone is off until you press <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>M</Keys>.
          </li>
          <li>
            <strong>The Game Bar won&rsquo;t record.</strong> It doesn&rsquo;t work on the desktop or in File Explorer. Click into an app window
            first.
          </li>
          <li>
            <strong>You can&rsquo;t find the file.</strong> Look in Videos &gt; Screen Recordings (Snipping Tool) or Videos &gt; Captures (Game Bar).
          </li>
        </ul>

        <h2>When you need to send it to someone</h2>
        <p>
          All three tools give you a video file. That&rsquo;s fine for keeping a copy, but awkward when a client or teammate needs to watch it. A
          ten-minute recording is too big for most email attachments, and uploading it to a drive and fixing the sharing settings takes longer than
          the recording did.
        </p>
        <p>
          That&rsquo;s why most people who record to explain something use a recorder that gives them a link instead. I built{" "}
          <Link href="/">Showthrough</Link> for that: it&rsquo;s a Chrome extension, so it works the same on Windows, Mac and Chromebook. It
          records your screen, camera and voice, uploads while you talk, and copies a share link the moment you stop. Videos are stored in your
          own Cloudflare account, connected in one click while we handle the setup. It&rsquo;s free with no limit on videos or length, and the paid plan is a{" "}
          <Link href="/pricing">one-time payment</Link>. For
          other options, see <Link href="/alternatives">the best Loom alternatives</Link>, or{" "}
          <Link href="/blog/how-to-screen-record-on-chromebook">how to screen record on a Chromebook</Link>.
        </p>

        <h2>Questions people ask</h2>
        {windowsRecordFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "best-screen-recorders-for-chromebook",
    title: "The 6 best screen recorders for Chromebook in 2026",
    metaTitle: "The 6 best screen recorders for Chromebook (2026)",
    description:
      "The best screen recorders for Chromebook compared: the built-in tool, Showthrough, Loom, Screencastify, Screenity and Vidyard. Free plans, limits and sharing.",
    excerpt:
      "Six screen recorders that work on a Chromebook, what each free plan allows, and which to pick for school, work or client updates.",
    published: "2026-11-23",
    updated: "2026-11-27",
    readingMinutes: 7,
    image: {
      src: "/blog/best-screen-recorders-for-chromebook.webp",
      alt: "A laptop playing a video, surrounded by six screen recorder icons for recording, camera, playback, drawing, links and film, with the drawing icon highlighted in orange",
      width: 1600,
      height: 900,
    },
    faqs: chromebookRecorderFaqs,
    Body: () => (
      <>
        <p>
          A Chromebook can&rsquo;t run Windows or Mac recording apps, and OBS Studio{" "}
          <a href="https://streamyard.com/blog/best-screen-recording-software-for-chromebook" target="_blank" rel="noopener noreferrer nofollow">
            doesn&rsquo;t officially support ChromeOS
          </a>
          . So your choices are the recorder built into ChromeOS, or a Chrome extension. Here are the six worth using, what each free plan really
          allows, and which one fits what you&rsquo;re recording.
        </p>

        <figure>
          <Image
            src="/blog/best-screen-recorders-for-chromebook.webp"
            alt="A laptop playing a video, surrounded by six screen recorder icons for recording, camera, playback, drawing, links and film, with the drawing icon highlighted in orange"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> for a quick recording you&rsquo;ll keep yourself, use the <strong>built-in Screen capture</strong>{" "}
            tool. To send a link with no limits, use <strong><Link href="/">Showthrough</Link></strong>, which is free with no video or time limit. To record to a file with
            more features, use <strong>Screenity</strong>. <strong>Loom</strong> and <strong>Screencastify</strong> also give you links, on free
            plans with limits.
          </p>
        </div>

        <p className="text-sm">
          We make Showthrough, so it&rsquo;s on this list, with its trade-offs stated like everyone else&rsquo;s. Free plans checked on 23 November
          2026 on each tool&rsquo;s own website.
        </p>

        <h2>The six at a glance</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Recorder</th>
                <th scope="col">Free plan</th>
                <th scope="col">Share link</th>
                <th scope="col">Best for</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Built-in Screen capture</th>
                <td>Free, no sign-up</td>
                <td>No, saves a .webm file</td>
                <td>Quick recordings you keep</td>
              </tr>
              <tr>
                <th scope="row">Showthrough</th>
                <td>No video or time limit</td>
                <td>Yes, the moment you stop</td>
                <td>Daily updates with no limits</td>
              </tr>
              <tr>
                <th scope="row">Loom</th>
                <td>25 videos, 5 minutes each</td>
                <td>Yes</td>
                <td>Short work videos</td>
              </tr>
              <tr>
                <th scope="row">Screencastify</th>
                <td>10 videos, 30 minutes each, watermark</td>
                <td>Yes</td>
                <td>Teachers and students</td>
              </tr>
              <tr>
                <th scope="row">Screenity</th>
                <td>Free and open source, no limits</td>
                <td>No, saves a file</td>
                <td>Free recording with drawing tools</td>
              </tr>
              <tr>
                <th scope="row">Vidyard</th>
                <td>5 videos a month, 30 minutes each</td>
                <td>Yes</td>
                <td>Sales outreach</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>1. Built-in Screen capture: free and already there</h2>
        <p>
          Every Chromebook has a recorder. Press <Keys>Shift</Keys> + <Keys>Ctrl</Keys> + <Keys>Show windows</Keys>, choose{" "}
          <strong>Screen record</strong>, and record the full screen, part of it or one window, with your microphone, device audio and front camera.
          Stop with <Keys>Search</Keys> + <Keys>Shift</Keys> + <Keys>X</Keys>. The full steps are in{" "}
          <Link href="/blog/how-to-screen-record-on-chromebook">how to screen record on a Chromebook</Link>.
        </p>
        <p>
          <strong>The catch:</strong> it saves a .webm file to your Downloads folder, with no editing and no link. Fine for yourself, awkward for
          sending to someone.
        </p>

        <h2>2. Showthrough: a link the moment you stop, and no limits</h2>
        <p>
          <Link href="/">Showthrough</Link> is our Chrome extension. It records your screen, a tab or a window with your camera and voice, uploads
          while you talk, and copies a share link the moment you stop. There&rsquo;s no limit on how many videos you record or how long they run,
          and viewers watch in any browser without an account. Videos are stored in your own Cloudflare account, connected in one click while we
          handle the setup.
        </p>
        <p>
          <strong>The catch:</strong> you need a free Cloudflare account. Comments, team members, notifications, and AI captions and
          summaries are on the paid plan, a <Link href="/pricing">one-time payment</Link> instead of a subscription.
        </p>

        <h2>3. Loom: the best-known option, with tight free limits</h2>
        <p>
          Loom works on Chromebooks through its{" "}
          <a href="https://www.loom.com/blog/screen-capture-chromebook" target="_blank" rel="noopener noreferrer nofollow">
            Chrome extension
          </a>
          ; its desktop app doesn&rsquo;t run on ChromeOS. It&rsquo;s polished, with comments, reactions and a big library of integrations.
        </p>
        <p>
          <strong>The catch:</strong> the free plan stops at 25 videos and 5 minutes per recording (see{" "}
          <Link href="/blog/is-loom-free">Is Loom free?</Link>), and paid plans cost $18 per user per month (see{" "}
          <Link href="/blog/loom-pricing">Loom pricing explained</Link>).
        </p>

        <h2>4. Screencastify: built for classrooms</h2>
        <p>
          <a href="https://www.screencastify.com/buy" target="_blank" rel="noopener noreferrer nofollow">
            Screencastify
          </a>{" "}
          is the recorder many schools use on Chromebooks. The free plan lets you create up to 10 videos of up to 30 minutes each and share them with
          a link, and paid plans add quizzes, assignments and LMS grade sync.
        </p>
        <p>
          <strong>The catch:</strong> free videos carry a Castify watermark, and you&rsquo;re capped at 10 videos. See{" "}
          <Link href="/alternatives/screencastify">Showthrough vs Screencastify</Link>.
        </p>

        <h2>5. Screenity: free, open source and unlimited</h2>
        <p>
          <a href="https://screenity.io/extension" target="_blank" rel="noopener noreferrer nofollow">
            Screenity
          </a>{" "}
          is a free, open-source Chrome extension with no watermark and no time limit. You can draw on the screen, blur sensitive parts and
          highlight clicks while you record.
        </p>
        <p>
          <strong>The catch:</strong> the free recorder saves the video to your Chromebook, so you upload it somewhere yourself to share it. Its
          editor is a paid upgrade.
        </p>

        <h2>6. Vidyard: for sales videos</h2>
        <p>
          <a href="https://www.vidyard.com/pricing/" target="_blank" rel="noopener noreferrer nofollow">
            Vidyard
          </a>{" "}
          has a Chrome extension and a free plan with 5 videos a month of up to 30 minutes each. It&rsquo;s built for sales teams, with viewer
          tracking and CRM integrations on paid plans.
        </p>
        <p>
          <strong>The catch:</strong> 5 videos a month goes quickly, and its paid prices aren&rsquo;t listed publicly. See{" "}
          <Link href="/alternatives/vidyard">Showthrough vs Vidyard</Link>.
        </p>

        <h2>How to choose</h2>
        <ul>
          <li>
            <strong>Recording for yourself, or once in a while:</strong> the built-in tool or Screenity.
          </li>
          <li>
            <strong>School work and lessons:</strong> Screencastify.
          </li>
          <li>
            <strong>A few short work videos a month:</strong> Loom&rsquo;s free plan.
          </li>
          <li>
            <strong>Sales outreach:</strong> Vidyard.
          </li>
          <li>
            <strong>Updates to clients or teammates every day, or recordings longer than 5 minutes:</strong> Showthrough, free with no limits.
          </li>
        </ul>
        <p>
          When I was freelancing, the free plans ran out within a week or two, because clients wanted small updates every day. The free tools with
          no limits solved that, but then I was uploading files and fixing sharing settings for every update. That&rsquo;s why I made <Link href="/">Showthrough</Link> free,
          with a link and no limits. If you&rsquo;re comparing more than
          Chromebook options, see <Link href="/alternatives">the best Loom alternatives</Link>.
        </p>

        <h2>How to add a screen recorder extension to a Chromebook</h2>
        <ol>
          <li>Open the Chrome Web Store and search for the recorder&rsquo;s name.</li>
          <li>
            Select <strong>Add to Chrome</strong>, then <strong>Add extension</strong>.
          </li>
          <li>
            Select the puzzle-piece icon next to the address bar and pin the extension so it&rsquo;s one click away.
          </li>
          <li>Open it and allow access to your camera and microphone the first time you record.</li>
        </ol>
        <p>
          On a school or work Chromebook, your administrator may block new extensions. If <strong>Add to Chrome</strong> is greyed out, ask your IT
          team, or use the built-in recorder.
        </p>

        <h2>Questions people ask</h2>
        {chromebookRecorderFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "loom-chrome-extension",
    title: "Loom Chrome extension: what it does, its limits, and alternatives",
    metaTitle: "Loom Chrome extension: how it works, limits and alternatives",
    description:
      "How the Loom Chrome extension works, what the free plan allows (25 videos, 5 minutes, 720p), how it differs from the desktop app, and the best alternatives.",
    excerpt:
      "What the Loom Chrome extension does, what you get for free, where it falls short of the desktop app, and alternatives if the limits get in the way.",
    published: "2026-11-24",
    updated: "2026-11-27",
    readingMinutes: 6,
    image: {
      src: "/blog/loom-chrome-extension.webp",
      alt: "A browser window with the extensions menu open and a record extension highlighted, above three recording choices: screen, screen with camera, and camera only",
      width: 1600,
      height: 900,
    },
    faqs: loomExtensionFaqs,
    Body: () => (
      <>
        <p>
          The Loom Chrome extension is the quickest way to start using Loom: install it, click the icon, and record your screen and camera from
          the browser. When you stop, you get a link to send. It&rsquo;s free to install, but the free plan has firm limits, and some features only
          exist in Loom&rsquo;s desktop app. Here&rsquo;s what you get, what you don&rsquo;t, and what to use if the limits get in your way.
        </p>

        <figure>
          <Image
            src="/blog/loom-chrome-extension.webp"
            alt="A browser window with the extensions menu open and a record extension highlighted, above three recording choices: screen, screen with camera, and camera only"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> the Loom Chrome extension is free and records your screen, a tab, a window or your camera. On the free
            Starter plan you get{" "}
            <a href="https://www.loom.com/products/chrome-screen-recorder" target="_blank" rel="noopener noreferrer nofollow">
              25 videos per person
            </a>
            , 5 minutes per recording, and up to 720p. Paid plans start at $18 per user per month. For 4K, drawing or speaker notes you need the
            desktop app. For a Chrome extension without those limits, <Link href="/">Showthrough</Link> is free with no video or time limit.
          </p>
        </div>

        <p className="text-sm">Checked on 24 November 2026 against Loom&rsquo;s own help pages.</p>

        <h2>What the Loom Chrome extension does</h2>
        <ul>
          <li>Records your full screen, one window or one Chrome tab, with or without your camera.</li>
          <li>Records your camera on its own, for a quick talking-head message.</li>
          <li>Records your voice through your microphone.</li>
          <li>Uploads as you record, then gives you a link to share.</li>
          <li>Lets viewers comment and react on the video page.</li>
        </ul>

        <h2>How to install and use it</h2>
        <ol>
          <li>
            Open the Chrome Web Store, search for <strong>Loom</strong>, and select <strong>Add to Chrome</strong>.
          </li>
          <li>Pin the extension from the puzzle-piece icon next to the address bar, then sign in or create a free account.</li>
          <li>
            Click the Loom icon and choose what to record: <strong>Screen and Camera</strong>, <strong>Screen only</strong> or{" "}
            <strong>Camera only</strong>.
          </li>
          <li>Pick your microphone and camera, then select Start recording and choose a tab, window or your entire screen.</li>
          <li>Stop from the Loom controls. The video opens in Loom, ready to share with a link.</li>
        </ol>

        <h2>Its limits on the free plan</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Limit</th>
                <th scope="col">Free Starter plan</th>
                <th scope="col">Paid plans</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Videos you can keep</th>
                <td>25 per person</td>
                <td>Unlimited</td>
              </tr>
              <tr>
                <th scope="row">Length per screen recording</th>
                <td>5 minutes</td>
                <td>Unlimited</td>
              </tr>
              <tr>
                <th scope="row">Quality in the extension</th>
                <td>Up to 720p</td>
                <td>Up to 1080p</td>
              </tr>
              <tr>
                <th scope="row">Price</th>
                <td>$0</td>
                <td>From $18 per user per month</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Loom&rsquo;s help centre also says{" "}
          <a
            href="https://support.atlassian.com/loom/kb/adjust-and-troubleshoot-loom-video-recording-resolution-settings/"
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            camera-only recordings in the extension stay at 720p
          </a>{" "}
          on every plan. For the full breakdown, see <Link href="/blog/is-loom-free">Is Loom free?</Link> and{" "}
          <Link href="/blog/loom-pricing">Loom pricing explained</Link>.
        </p>

        <h2>Chrome extension vs desktop app</h2>
        <p>
          Loom{" "}
          <a href="https://www.atlassian.com/software/loom/screen-recorder" target="_blank" rel="noopener noreferrer nofollow">
            describes the extension as its basic option
          </a>
          . The desktop app, for Mac and Windows, adds the extras:
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col">Chrome extension</th>
                <th scope="col">Desktop app</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Install</th>
                <td>Seconds, from the Chrome Web Store</td>
                <td>Download and install</td>
              </tr>
              <tr>
                <th scope="row">Best quality</th>
                <td>1080p on paid plans</td>
                <td>Up to 4K on paid plans</td>
              </tr>
              <tr>
                <th scope="row">Drawing on screen</th>
                <td>No</td>
                <td>Yes</td>
              </tr>
              <tr>
                <th scope="row">Speaker notes</th>
                <td>No</td>
                <td>Yes</td>
              </tr>
              <tr>
                <th scope="row">Works on a Chromebook</th>
                <td>Yes</td>
                <td>No</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          If you only record quick updates in Chrome, the extension is enough. If you want polished demos, Loom itself points you to the desktop app.
        </p>

        <h2>Alternatives to the Loom Chrome extension</h2>
        <p>
          The usual reasons to look elsewhere are the 25-video cap, the 5-minute limit, or paying $18 for every person on the team, every month.
        </p>
        <ul>
          <li>
            <strong>
              <Link href="/">Showthrough</Link>
            </strong>{" "}
            is a Chrome extension that works the same way: record your screen, a tab or a window with your camera, and a link is copied the moment
            you stop. It&rsquo;s free with no limit on videos or length, and the paid plan is one payment instead of every month (see{" "}
            <Link href="/pricing">pricing</Link>). The catch: you need a free Cloudflare account, which is where your videos are stored. We make it.
          </li>
          <li>
            <strong>Screenity</strong> is free and open source with no time limit, but it saves a file you have to upload and share yourself.
          </li>
          <li>
            <strong>Screencastify</strong> has a free plan with 10 videos of up to 30 minutes each, with a watermark. It&rsquo;s popular in schools.
          </li>
          <li>
            <strong>Vidyard</strong> has a free plan with 5 videos a month and is built for sales teams.
          </li>
        </ul>
        <p>
          For the full comparison, including desktop apps, see <Link href="/alternatives">the best Loom alternatives</Link>.
        </p>

        <h2>Questions people ask</h2>
        {loomExtensionFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "best-screen-recorders-for-mac",
    title: "The 8 best screen recorders for Mac in 2026",
    metaTitle: "The 8 best screen recorders for Mac (2026), free and paid",
    description:
      "The best screen recorders for Mac compared: the built-in tool, QuickTime, Showthrough, Loom, CleanShot X, Screen Studio, OBS and Cap. Prices, limits and sharing.",
    excerpt:
      "Eight screen recorders for Mac, from the free built-in tool to polished demo apps, with what each costs and which to pick for what you're recording.",
    published: "2026-11-24",
    updated: "2026-11-27",
    readingMinutes: 8,
    image: {
      src: "/blog/best-screen-recorders-for-mac.webp",
      alt: "A laptop playing a video, with eight screen recorder app icons in an arc above it and the link icon highlighted in orange",
      width: 1600,
      height: 900,
    },
    faqs: macRecorderFaqs,
    Body: () => (
      <>
        <p>
          Every Mac comes with a screen recorder, and for a lot of people it&rsquo;s enough. You reach for something else when you want to send a
          link instead of a file, record sound from apps, or make a demo that looks polished. Here are the eight worth knowing, what each costs, and
          which one fits what you&rsquo;re recording.
        </p>

        <figure>
          <Image
            src="/blog/best-screen-recorders-for-mac.webp"
            alt="A laptop playing a video, with eight screen recorder app icons in an arc above it and the link icon highlighted in orange"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> for a quick recording you keep yourself, use the free <strong>Shift + Command + 5</strong> toolbar. To
            send a link to a client or teammate, use <strong>Showthrough</strong> (free, no limits) or <strong>Loom</strong>. For polished product demos, use{" "}
            <strong>Screen Studio</strong>. For screenshots and recordings in one app, use <strong>CleanShot X</strong>. For full control for free,
            use <strong>OBS</strong>.
          </p>
        </div>

        <p className="text-sm">
          We make Showthrough, so it&rsquo;s on this list, with its trade-offs stated like everyone else&rsquo;s. Prices checked on 24 November 2026.
        </p>

        <h2>The eight at a glance</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Recorder</th>
                <th scope="col">Price</th>
                <th scope="col">Share link</th>
                <th scope="col">Best for</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Screenshot toolbar</th>
                <td>Free, built in</td>
                <td>No, saves a .mov</td>
                <td>Quick recordings you keep</td>
              </tr>
              <tr>
                <th scope="row">QuickTime Player</th>
                <td>Free, built in</td>
                <td>No, saves a .mov</td>
                <td>Recording plus a quick trim</td>
              </tr>
              <tr>
                <th scope="row">Showthrough</th>
                <td>Free, no limits</td>
                <td>Yes, the moment you stop</td>
                <td>Updates to clients and teams</td>
              </tr>
              <tr>
                <th scope="row">Loom</th>
                <td>Free plan; $18 per user per month</td>
                <td>Yes</td>
                <td>Teams already on Loom</td>
              </tr>
              <tr>
                <th scope="row">CleanShot X</th>
                <td>$35 once, 1 year of updates</td>
                <td>Yes, via its cloud</td>
                <td>Screenshots and short recordings</td>
              </tr>
              <tr>
                <th scope="row">Screen Studio</th>
                <td>$9 a month yearly, or $29 monthly</td>
                <td>Yes</td>
                <td>Polished product demos</td>
              </tr>
              <tr>
                <th scope="row">OBS Studio</th>
                <td>Free, open source</td>
                <td>No, saves a file</td>
                <td>Full control, streaming</td>
              </tr>
              <tr>
                <th scope="row">Cap</th>
                <td>Free for personal use; Pro from $8.16 a month</td>
                <td>Yes</td>
                <td>Open-source Loom-style recording</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>1. Screenshot toolbar: free and already on your Mac</h2>
        <p>
          Press <Keys>Shift</Keys> + <Keys>Command</Keys> + <Keys>5</Keys>, choose <strong>Record Entire Screen</strong> or{" "}
          <strong>Record Selected Portion</strong>, pick your microphone under <strong>Options</strong>, and select <strong>Record</strong>. Stop
          from the button in the menu bar. The video saves as a .mov file, on your desktop by default.
        </p>
        <p>
          <strong>The catch:</strong> it saves a file, with no link. Recording sound from apps needs{" "}
          <a href="https://support.apple.com/102618" target="_blank" rel="noopener noreferrer nofollow">
            macOS 27 or later
          </a>
          , where Options has an Include System Audio choice. Older versions record only your microphone. See{" "}
          <Link href="/blog/how-to-screen-record-on-mac">how to screen record on Mac with audio</Link>.
        </p>

        <h2>2. QuickTime Player: the built-in tool with a trim button</h2>
        <p>
          Open QuickTime Player and choose <strong>File &gt; New Screen Recording</strong>. It opens the same toolbar as Shift + Command + 5, but
          the recording opens in QuickTime afterwards, where you can trim the start and end before saving.
        </p>
        <p>
          <strong>The catch:</strong> it saves a file, not a link, and it records your microphone, not sound from apps.
        </p>

        <h2>3. Showthrough: a link the moment you stop</h2>
        <p>
          <Link href="/">Showthrough</Link> is a Chrome extension, so it works on any Mac with Chrome. It records your screen, a tab or a window
          with your camera, voice and tab audio, uploads while you talk, and copies a share link the moment you stop. There&rsquo;s no limit on how
          many videos you record or how long they run, and viewers watch in any browser without an account. Videos are stored in your own
          Cloudflare account, set up in one click.
        </p>
        <p>
          <strong>The catch:</strong> you need a free Cloudflare account, and comments and teams are on the paid plan, one payment instead of every
          month (see <Link href="/pricing">pricing</Link>). For polished demos, its Studio mode adds auto zoom, a smooth cursor and backgrounds, and the Mac app does the same for any app on your Mac. We make it.
        </p>

        <h2>4. Loom: the best-known option for teams</h2>
        <p>
          Loom has a Mac desktop app and a <Link href="/blog/loom-chrome-extension">Chrome extension</Link>. The desktop app records{" "}
          <a href="https://support.loom.com/hc/en-us/articles/360002241197" target="_blank" rel="noopener noreferrer nofollow">
            up to 4K on paid plans
          </a>
          , with drawing tools, camera filters and comments on every video.
        </p>
        <p>
          <strong>The catch:</strong> the free plan stops at 25 videos and 5 minutes per recording, at up to 720p, and paid plans cost $18 per user
          per month (see <Link href="/blog/loom-pricing">Loom pricing explained</Link>).
        </p>

        <h2>5. CleanShot X: screenshots and recordings in one app</h2>
        <p>
          <a href="https://cleanshot.com/pricing" target="_blank" rel="noopener noreferrer nofollow">
            CleanShot X
          </a>{" "}
          replaces the built-in screenshot tool with a better one: scrolling screenshots, annotations, text recognition, and screen recording as
          video or GIF. Its Basic license costs{" "}
          <a href="https://academy.techpresso.co/reviews/is-cleanshot-x-worth-it" target="_blank" rel="noopener noreferrer nofollow">
            $35 once with a year of updates
          </a>
          , and you can upload recordings to CleanShot Cloud to share a link.
        </p>
        <p>
          <strong>The catch:</strong> it&rsquo;s built for screenshots and short clips first. For long recordings with your camera, a dedicated
          video recorder suits better. For other apps you pay for once, see{" "}
          <Link href="/blog/one-time-purchase-screen-recorders">screen recorders with no subscription</Link>.
        </p>

        <h2>6. Screen Studio: the prettiest demos</h2>
        <p>
          <a href="https://screen.studio" target="_blank" rel="noopener noreferrer nofollow">
            Screen Studio
          </a>{" "}
          is what many product launch videos are made with. It zooms in on your clicks automatically, smooths your cursor and adds backgrounds, so
          a plain recording looks edited without editing.
        </p>
        <p>
          <strong>The catch:</strong> it&rsquo;s a subscription now,{" "}
          <a href="https://www.softwares.com/software/screen-studio/pricing" target="_blank" rel="noopener noreferrer nofollow">
            $9 a month billed yearly or $29 monthly
          </a>
          , with a 14-day trial. It&rsquo;s Mac-only, and it&rsquo;s more than you need for a quick update.
        </p>

        <h2>7. OBS Studio: free and powerful</h2>
        <p>
          <a href="https://obsproject.com" target="_blank" rel="noopener noreferrer nofollow">
            OBS Studio
          </a>{" "}
          is free and open source. You can combine your screen, camera, images and several audio sources into scenes, record at high quality, and
          stream live.
        </p>
        <p>
          <strong>The catch:</strong> it takes real setup to get right, and it saves a file, so sharing is up to you.
        </p>

        <h2>8. Cap: open source, Loom-style</h2>
        <p>
          <a href="https://cap.so/pricing" target="_blank" rel="noopener noreferrer nofollow">
            Cap
          </a>{" "}
          is an open-source recorder for Mac and Windows with an editor and share links. The free plan is for personal use, with{" "}
          <a href="https://androidexperto.com/apps/cap/" target="_blank" rel="noopener noreferrer nofollow">
            local recording with no time limit and share links up to 5 minutes
          </a>
          .
        </p>
        <p>
          <strong>The catch:</strong> commercial use and longer share links need Cap Pro, at $12 per user per month or $8.16 billed yearly. See{" "}
          <Link href="/alternatives/cap">Showthrough vs Cap</Link>.
        </p>

        <h2>How to choose</h2>
        <ul>
          <li>
            <strong>Recording for yourself, now and then:</strong> the Screenshot toolbar or QuickTime.
          </li>
          <li>
            <strong>Sending updates to clients or teammates:</strong> Showthrough, free with no limits, or Loom, if your team already
            uses it.
          </li>
          <li>
            <strong>Product demos and launch videos:</strong> Screen Studio.
          </li>
          <li>
            <strong>Lots of screenshots, some short clips:</strong> CleanShot X.
          </li>
          <li>
            <strong>Full control for free, or live streaming:</strong> OBS.
          </li>
        </ul>
        <p>
          Comparing tools for a whole team? See <Link href="/alternatives">the best Loom alternatives</Link>.
        </p>

        <h2>Questions people ask</h2>
        {macRecorderFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "freelance-project-proposal-template",
    title: "Freelance project proposal template (free, with an example)",
    metaTitle: "Freelance project proposal template, free with an example",
    description:
      "A free project proposal template for freelancers: the seven sections to include, a filled-in example for a website project, and one trick that makes proposals stand out.",
    excerpt:
      "Seven sections that make a freelance proposal easy to say yes to, a template to copy, a filled-in example, and why a two-minute video helps you win.",
    published: "2026-11-24",
    updated: "2026-11-27",
    readingMinutes: 7,
    image: {
      src: "/blog/freelance-project-proposal-template.webp",
      alt: "A proposal document with seven checked sections, a pen, and a video thumbnail clipped to the corner",
      width: 1600,
      height: 900,
    },
    faqs: proposalFaqs,
    Body: () => (
      <>
        <p>
          A good proposal doesn&rsquo;t need to be long or clever. It needs to show the client you understood their problem, tell them exactly what
          they&rsquo;ll get, by when and for how much, and make saying yes easy. After four years and 150+ freelance projects, this is the template
          I&rsquo;d use.
        </p>

        <figure>
          <Image
            src="/blog/freelance-project-proposal-template.webp"
            alt="A proposal document with seven checked sections, a pen, and a video thumbnail clipped to the corner"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> a freelance project proposal needs seven sections: the problem, your solution, deliverables, timeline,
            price and payment terms, what&rsquo;s not included, and next steps. Keep it to one or two pages, send it within a day, and add a short
            video walking through it.
          </p>
          <p>
            <strong>Free templates:</strong> <a href="#download">download the proposal template</a> as a Word file or as 3 ready-made Figma
            designs.
          </p>
        </div>

        <h2>The 7 sections of a freelance proposal</h2>
        <ol>
          <li>
            <strong>The problem.</strong> Two or three sentences in the client&rsquo;s own words. This is where they decide whether you listened.
          </li>
          <li>
            <strong>Your solution.</strong> What you&rsquo;ll do, in plain language. Not your process, just the plan.
          </li>
          <li>
            <strong>Deliverables.</strong> The exact things they&rsquo;ll receive: pages, screens, files, rounds of changes.
          </li>
          <li>
            <strong>Timeline.</strong> Dates for each stage, and what you need from them to hit those dates.
          </li>
          <li>
            <strong>Price and payment terms.</strong> The total, what&rsquo;s paid when, and how they pay.
          </li>
          <li>
            <strong>Not included.</strong> The things that look included but aren&rsquo;t. This section prevents most scope arguments.
          </li>
          <li>
            <strong>Next steps.</strong> What happens when they say yes, and how long the proposal stays valid.
          </li>
        </ol>

        <h2>The template</h2>
        <p>Copy this into a doc and replace everything in [brackets].</p>

        <div className="callout">
          <p>
            <strong>Proposal: [Project name] for [Client name]</strong>
            <br />
            [Your name] &middot; [Date] &middot; Valid until [date, 14 days from now]
          </p>
          <p>
            <strong>1. The problem</strong>
            <br />
            You told me [their problem, in their words]. Right now this means [the cost to them: lost sales, wasted time, a launch that&rsquo;s
            stuck].
          </p>
          <p>
            <strong>2. What I&rsquo;ll do</strong>
            <br />
            I&rsquo;ll [your solution in one or two sentences], so that [the result they care about].
          </p>
          <p>
            <strong>3. What you&rsquo;ll get</strong>
            <br />
            &bull; [Deliverable 1]
            <br />
            &bull; [Deliverable 2]
            <br />
            &bull; [Number] rounds of changes
          </p>
          <p>
            <strong>4. Timeline</strong>
            <br />
            &bull; [Stage 1]: [date]
            <br />
            &bull; [Stage 2]: [date]
            <br />
            &bull; Launch or handover: [date]
            <br />
            To keep to these dates, I&rsquo;ll need [content, logins, feedback within X days] from you.
          </p>
          <p>
            <strong>5. Price</strong>
            <br />
            [Total price]. [Part] upfront to start, [part] on [milestone or delivery]. Paid by [bank transfer, Payoneer, card].
          </p>
          <p>
            <strong>6. Not included</strong>
            <br />
            [Hosting, copywriting, extra pages, ongoing maintenance]. Happy to quote for these separately.
          </p>
          <p>
            <strong>7. Next steps</strong>
            <br />
            Reply &ldquo;yes&rdquo; and I&rsquo;ll send the invoice for the first payment. I can start on [date].
          </p>
        </div>

        <h2 id="download">Download the free templates</h2>
        <ul>
          <li>
            <strong>
              <a href="/templates/freelance-proposal-template.docx" download>
                Word file (.docx)
              </a>
            </strong>
            : opens in Word, Pages or Google Docs (upload it to Google Drive, then open it with Google Docs).
          </li>
          <li>
            <strong>
              <a href="https://www.figma.com/design/NUfXuNKp9sXmqYDHJGNYGu" target="_blank" rel="noopener noreferrer">
                Figma file with 3 designs
              </a>
            </strong>
            : Classic, Bold and Split layouts, A4 size. Duplicate it to your own Figma, edit the text in brackets, and export as PDF.
          </li>
        </ul>

        <h2>A filled-in example</h2>
        <p>Here&rsquo;s the template used for a small website project:</p>
        <ul>
          <li>
            <strong>The problem:</strong> &ldquo;Our site looks outdated and people leave before booking a call.&rdquo; Visitors can&rsquo;t tell
            what the agency does from the homepage.
          </li>
          <li>
            <strong>What I&rsquo;ll do:</strong> redesign and rebuild the homepage, services page and contact page so visitors understand the
            offer in five seconds and can book a call from any page.
          </li>
          <li>
            <strong>What you&rsquo;ll get:</strong> designs for 3 pages, the built pages on your current platform, a booking button on every page,
            and 2 rounds of changes.
          </li>
          <li>
            <strong>Timeline:</strong> designs in week 1, build in weeks 2 and 3, launch at the end of week 3. I need your logo, photos and
            service descriptions before day 2.
          </li>
          <li>
            <strong>Price:</strong> one fixed price, half upfront and half at launch.
          </li>
          <li>
            <strong>Not included:</strong> new copywriting, a blog, and changes after launch.
          </li>
          <li>
            <strong>Next steps:</strong> reply yes, I send the first invoice, and we start Monday.
          </li>
        </ul>

        <h2>The trick that helps you win: send a 2-minute video with it</h2>
        <p>
          Most clients get several proposals that look alike. A short screen recording walking through yours stands out: they hear your voice,
          see you understood the brief, and get their questions answered before they ask. It also works for clients in other time zones, because
          they watch it when it suits them. We wrote more about this in{" "}
          <Link href="/blog/async-communication">async communication</Link>.
        </p>
        <p>Keep it simple:</p>
        <ol>
          <li>Open the proposal and record your screen with your camera on.</li>
          <li>Spend 20 seconds restating their problem.</li>
          <li>Scroll through the deliverables, timeline and price, explaining anything that could raise a question.</li>
          <li>End with the next step: &ldquo;If this looks right, just reply yes.&rdquo;</li>
          <li>Put the link at the top of your email or message.</li>
        </ol>
        <p>
          You can do this with any screen recorder that gives you a link. <Link href="/">Showthrough</Link> is the one we make: it copies a link
          the moment you stop, has no limit on videos or length, and it&rsquo;s free (see <Link href="/pricing">pricing</Link>).
        </p>

        <h2>Five mistakes that lose proposals</h2>
        <ul>
          <li>
            <strong>Talking about yourself first.</strong> Start with their problem. Your experience belongs in a line or a link.
          </li>
          <li>
            <strong>Vague deliverables.</strong> &ldquo;A modern website&rdquo; invites arguments. &ldquo;3 pages, 2 rounds of changes&rdquo;
            doesn&rsquo;t.
          </li>
          <li>
            <strong>No &ldquo;not included&rdquo; section.</strong> Whatever you leave unsaid, the client will assume is included.
          </li>
          <li>
            <strong>No deadline on the offer.</strong> A validity date gives the client a reason to decide now.
          </li>
          <li>
            <strong>Sending it days later.</strong> The client is most interested right after your call. Send it the same day if you can.
          </li>
        </ul>

        <h2>Questions people ask</h2>
        {proposalFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "how-to-screen-record-on-mac",
    title: "How to screen record on Mac (with audio)",
    metaTitle: "How to screen record on Mac, with sound from apps and your mic",
    description:
      "How to screen record on a Mac with Shift + Command + 5 or QuickTime, how to record your voice and sound from apps, where recordings save, and fixes for common problems.",
    excerpt:
      "The two built-in ways to record your Mac's screen, how to get sound from apps as well as your voice, where the file goes, and what to do when something goes wrong.",
    published: "2026-11-25",
    updated: "2026-11-27",
    readingMinutes: 7,
    image: {
      src: "/blog/how-to-screen-record-on-mac.webp",
      alt: "A laptop with a floating screen recording toolbar and an orange record button, next to a speaker and a microphone with sound waves",
      width: 1600,
      height: 900,
    },
    faqs: macHowToFaqs,
    Body: () => (
      <>
        <p>
          Every Mac has a screen recorder built in, and it takes about three seconds to start. The part that trips people up is sound: by default
          you get your microphone, and recording sound from apps depends on your macOS version. Here&rsquo;s how to record your screen, get the
          audio you want, and find the file afterwards.
        </p>

        <figure>
          <Image
            src="/blog/how-to-screen-record-on-mac.webp"
            alt="A laptop with a floating screen recording toolbar and an orange record button, next to a speaker and a microphone with sound waves"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> press <strong>Shift + Command + 5</strong>, choose what to record, pick your microphone under{" "}
            <strong>Options</strong>, and click <strong>Record</strong>. Stop with <strong>Command + Control + Esc</strong>. The video saves to your
            Desktop as a .mov file. For sound from apps, turn on <strong>Include System Audio</strong> in Options on macOS 27 or later. To share a
            link instead of a file, <Link href="/">Showthrough</Link> is free with no video or time limit.
          </p>
        </div>

        <p className="text-sm">Steps checked on 25 November 2026 against Apple&rsquo;s own support page.</p>

        <h2>Method 1: the Screenshot toolbar (Shift + Command + 5)</h2>
        <p>This is the quickest way and works on macOS Mojave and later.</p>
        <ol>
          <li>
            Press <Keys>Shift</Keys> + <Keys>Command</Keys> + <Keys>5</Keys>. A toolbar appears at the bottom of the screen.
          </li>
          <li>
            Choose <strong>Record Entire Screen</strong>, <strong>Record Selected Window</strong> (macOS Tahoe 26 or later) or{" "}
            <strong>Record Selected Portion</strong>, and drag the edges to adjust a portion.
          </li>
          <li>
            Click <strong>Options</strong> to pick your microphone, turn on system audio (macOS 27 or later), set a timer, show mouse clicks, or
            change where the file saves.
          </li>
          <li>
            Click <strong>Record</strong>. For a selected window, click the window you want.
          </li>
          <li>
            To stop, click the Stop button in the menu bar or press <Keys>Command</Keys> + <Keys>Control</Keys> + <Keys>Esc</Keys>.
          </li>
        </ol>
        <p>
          A thumbnail appears in the corner. Click it to trim the recording, or leave it and the video saves to your Desktop. Apple&rsquo;s{" "}
          <a href="https://support.apple.com/102618" target="_blank" rel="noopener noreferrer nofollow">
            support page
          </a>{" "}
          lists every option.
        </p>

        <h2>Method 2: QuickTime Player</h2>
        <ol>
          <li>Open QuickTime Player from Applications.</li>
          <li>
            Choose <strong>File &gt; New Screen Recording</strong>, or press <Keys>Control</Keys> + <Keys>Command</Keys> + <Keys>N</Keys>. On
            recent macOS versions this opens the same toolbar as Method 1.
          </li>
          <li>
            On older versions, click the arrow next to the Record button to pick a microphone and show mouse clicks, then click Record and either
            click to record the full screen or drag to select an area.
          </li>
          <li>Stop from the menu bar. The recording opens in QuickTime, where you can trim it before saving.</li>
        </ol>

        <h2>How to record sound from apps (system audio)</h2>
        <p>
          Recording your voice is easy: pick a microphone in Options. Recording the sound your Mac plays, like a video, a browser tab or a call,
          depends on your macOS version.
        </p>
        <ul>
          <li>
            <strong>macOS 27 or later:</strong> in the Shift + Command + 5 toolbar, open Options and turn on <strong>Include System Audio</strong>.
            You can record it together with your microphone.
          </li>
          <li>
            <strong>Older versions:</strong> the built-in tools record your microphone only. You have three options:
            <ul>
              <li>
                <strong>OBS Studio:</strong> free, and records sound from apps on recent macOS versions. It takes some setup.
              </li>
              <li>
                <strong>BlackHole:</strong> a free virtual audio driver that routes your Mac&rsquo;s sound into the recorder. It works with the
                built-in tools but needs setup in Audio MIDI Setup.
              </li>
              <li>
                <strong>A Chrome extension that records tab audio:</strong> if the sound is playing in a browser tab, a recorder like{" "}
                <Link href="/">Showthrough</Link> captures the tab&rsquo;s sound and your voice with no extra setup.
              </li>
            </ul>
          </li>
        </ul>

        <h2>Which method to use</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Method</th>
                <th scope="col">Cost</th>
                <th scope="col">Sound from apps</th>
                <th scope="col">You get</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Shift + Command + 5</th>
                <td>Free</td>
                <td>macOS 27 or later</td>
                <td>A .mov file</td>
              </tr>
              <tr>
                <th scope="row">QuickTime Player</th>
                <td>Free</td>
                <td>Microphone only</td>
                <td>A .mov file, easy to trim</td>
              </tr>
              <tr>
                <th scope="row">OBS Studio</th>
                <td>Free</td>
                <td>Yes</td>
                <td>A file, with full control</td>
              </tr>
              <tr>
                <th scope="row">Showthrough (Chrome)</th>
                <td>Free, no limits</td>
                <td>Tab audio</td>
                <td>A share link the moment you stop</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          For more options, including paid apps like CleanShot X and Screen Studio, see{" "}
          <Link href="/blog/best-screen-recorders-for-mac">the 8 best screen recorders for Mac</Link>.
        </p>

        <h2>If it isn&rsquo;t working</h2>
        <ul>
          <li>
            <strong>No sound:</strong> open Options and check a microphone is selected. For sound from apps, check your macOS version (above).
          </li>
          <li>
            <strong>An app asks for permission, or records a blank screen:</strong> open System Settings &gt; Privacy &amp; Security &gt; Screen
            &amp; System Audio Recording, and turn the app on.
          </li>
          <li>
            <strong>A window records as black:</strong> some apps, like the Apple TV app, don&rsquo;t allow their windows to be recorded.
          </li>
          <li>
            <strong>You can&rsquo;t find the file:</strong> look on your Desktop for &ldquo;Screen Recording [date] at [time].mov&rdquo;, or check
            Options &gt; Save to.
          </li>
          <li>
            <strong>The file is too big to send:</strong> record a smaller area, or send a link instead of a file (below).
          </li>
        </ul>

        <h2>Need to send it to someone? Send a link, not a file</h2>
        <p>
          A few minutes of Mac screen recording can be hundreds of megabytes, too big for most email and slow to upload to chat. If you&rsquo;re
          recording to show a client or teammate something, a recorder that gives you a link saves the upload step.
        </p>
        <p>
          <Link href="/">Showthrough</Link> is the one we make. It&rsquo;s a Chrome extension: record your screen, a window or a tab with your camera
          and voice, and a share link is copied the moment you stop. There&rsquo;s no limit on videos or length, viewers watch in any browser, and
          it&rsquo;s free, with a one-time paid plan for extras (see <Link href="/pricing">pricing</Link>). For polished demos, its Studio mode adds auto zoom,
          a smooth cursor and backgrounds.
        </p>

        <h2>Questions people ask</h2>
        {macHowToFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "loom-vs-vidyard",
    title: "Loom vs Vidyard: which should you pick in 2026?",
    metaTitle: "Loom vs Vidyard (2026): pricing, free plans and which to pick",
    description:
      "Loom vs Vidyard compared on price, free plans, recording limits, analytics and integrations, with a clear answer on which suits your team, and an option without a monthly fee.",
    excerpt:
      "Loom is built for team updates, Vidyard for sales. Here's how they compare on price, free plans and features, and how to choose.",
    published: "2026-11-25",
    updated: "2026-11-27",
    readingMinutes: 6,
    image: {
      src: "/blog/loom-vs-vidyard.webp",
      alt: "Two browser windows with video players side by side and a balance scale between them, with a third smaller video link card below",
      width: 1600,
      height: 900,
    },
    faqs: loomVsVidyardFaqs,
    Body: () => (
      <>
        <p>
          Loom and Vidyard both let you record your screen and camera and send a link. They look alike, but they&rsquo;re built for different
          jobs, and their prices are far apart. Here&rsquo;s how they compare, and which one fits what you&rsquo;re doing.
        </p>

        <figure>
          <Image
            src="/blog/loom-vs-vidyard.webp"
            alt="Two browser windows with video players side by side and a balance scale between them, with a third smaller video link card below"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> pick <strong>Loom</strong> for quick updates, walkthroughs and feedback inside a team. It&rsquo;s{" "}
            $18 per user per month. Pick <strong>Vidyard</strong> if you&rsquo;re in sales and want to track who watched your videos and connect
            them to your CRM. Its paid plans start at $59 per user per month, billed yearly. If you just want to send screen recordings without a
            monthly bill, <Link href="/">Showthrough</Link> is free with no video or time limit.
          </p>
        </div>

        <p className="text-sm">
          Prices checked on 25 November 2026 on{" "}
          <a href="https://www.vidyard.com/pricing/" target="_blank" rel="noopener noreferrer nofollow">
            Vidyard&rsquo;s pricing page
          </a>{" "}
          and Loom&rsquo;s. We make Showthrough, a third option mentioned near the end.
        </p>

        <h2>Loom vs Vidyard at a glance</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col"></th>
                <th scope="col">Loom</th>
                <th scope="col">Vidyard</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Built for</th>
                <td>Team updates and walkthroughs</td>
                <td>Sales outreach</td>
              </tr>
              <tr>
                <th scope="row">Free plan</th>
                <td>25 videos, up to 5 minutes each</td>
                <td>5 videos a month, up to 30 minutes each</td>
              </tr>
              <tr>
                <th scope="row">Paid from</th>
                <td>$18 per user per month (about $15 yearly)</td>
                <td>$59 per user per month yearly, or $89 monthly</td>
              </tr>
              <tr>
                <th scope="row">Recording</th>
                <td>Chrome extension, desktop and mobile apps</td>
                <td>Chrome extension and desktop app</td>
              </tr>
              <tr>
                <th scope="row">Analytics</th>
                <td>Views and viewers</td>
                <td>Full video and team analytics on paid plans</td>
              </tr>
              <tr>
                <th scope="row">CRM integrations</th>
                <td>Not the focus</td>
                <td>On the Teams plan and up</td>
              </tr>
              <tr>
                <th scope="row">AI features</th>
                <td>Titles, summaries, chapters on Business + AI ($24)</td>
                <td>AI scripts and avatars; paid Video Agent add-on</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>Pricing</h2>
        <p>
          <strong>Loom</strong> has a free Starter plan, Business at $18 per user per month (about $15 billed yearly) and Business + AI at $24.
          See <Link href="/blog/loom-pricing">Loom pricing explained</Link> for the details.
        </p>
        <p>
          <strong>Vidyard</strong> has a free plan, Starter at{" "}
          <a href="https://www.vidyard.com/pricing.md" target="_blank" rel="noopener noreferrer nofollow">
            $59 per seat per month billed yearly, or $89 monthly
          </a>
          , and Teams and Enterprise plans priced by quote. A 5-person team pays about $900 a year on Loom Business and about $3,540 on Vidyard
          Starter.
        </p>

        <h2>Free plans</h2>
        <p>
          The two free plans limit different things. Loom&rsquo;s keeps up to 25 videos in total, each up to 5 minutes, at up to 720p (see{" "}
          <Link href="/blog/is-loom-free">Is Loom free?</Link>). Vidyard&rsquo;s resets every month: 5 videos, each up to 30 minutes.
        </p>
        <p>
          If you record a few longer videos, Vidyard&rsquo;s free plan goes further. If you record lots of short ones, Loom&rsquo;s does, until you
          hit 25.
        </p>
        <p>
          If neither limit works for you, <Link href="/">Showthrough</Link> is free with no video or time limit, and it gives you a share link the moment you stop. We make it.
        </p>

        <h2>Where Loom wins</h2>
        <ul>
          <li>
            <strong>Price.</strong> About a third of Vidyard&rsquo;s cost per person.
          </li>
          <li>
            <strong>Team use.</strong> Comments, reactions, shared libraries and integrations with tools like Slack make it easy for a team to
            reply to each other&rsquo;s videos.
          </li>
          <li>
            <strong>More ways to record.</strong> A Chrome extension, desktop apps and a mobile app. See{" "}
            <Link href="/blog/loom-chrome-extension">the Loom Chrome extension</Link>.
          </li>
        </ul>

        <h2>Where Vidyard wins</h2>
        <ul>
          <li>
            <strong>Sales analytics.</strong> Paid plans show who watched, how much, and how your team&rsquo;s videos perform.
          </li>
          <li>
            <strong>Branded pages and calls to action.</strong> Send prospects to a page with your branding and a button to book a call.
          </li>
          <li>
            <strong>CRM integrations.</strong> On Teams and Enterprise, video activity can flow into your CRM.
          </li>
          <li>
            <strong>Longer free videos.</strong> 30 minutes each on the free plan, against Loom&rsquo;s 5.
          </li>
        </ul>

        <h2>Which should you pick?</h2>
        <ul>
          <li>
            <strong>A team sending updates, bug reports and walkthroughs:</strong> Loom.
          </li>
          <li>
            <strong>A sales team sending video to prospects:</strong> Vidyard, if you&rsquo;ll use the analytics and CRM features enough to justify
            the price.
          </li>
          <li>
            <strong>Just a few videos a month:</strong> either free plan may be enough.
          </li>
        </ul>

        <h2>Or neither: video updates without a monthly bill</h2>
        <p>
          If you&rsquo;re comparing these two because of the price, and you mostly need to record a quick video and send a link, there&rsquo;s a
          third option. <Link href="/">Showthrough</Link> is a Chrome extension that copies a share link the moment you stop recording. There&rsquo;s
          no limit on videos or length, it&rsquo;s free, and its paid plan is one payment instead of every month (see{" "}
          <Link href="/pricing">pricing</Link>).
        </p>
        <p>
          To be clear about the trade-off: it has no sales analytics, CRM integrations or AI avatars. If you need those, Vidyard or Loom is the
          better pick. We make Showthrough. Compare it directly with{" "}
          <Link href="/alternatives/loom">Loom</Link> or <Link href="/alternatives/vidyard">Vidyard</Link>, or see{" "}
          <Link href="/alternatives">the best Loom alternatives</Link>.
        </p>

        <h2>Questions people ask</h2>
        {loomVsVidyardFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "best-screen-recorders",
    title: "The 10 best screen recorders in 2026 (free and paid)",
    metaTitle: "The 10 best screen recorders in 2026, free and paid, compared",
    description:
      "The best screen recorders of 2026 compared: Showthrough, Loom, OBS, Camtasia, Screen Studio, CleanShot X, ScreenPal, Screencastify, Cap and the built-in tools. Prices, limits and who each is for.",
    excerpt:
      "Ten screen recorders worth using in 2026, what each costs, and which to pick for client updates, tutorials, product demos or recording for free.",
    published: "2026-11-26",
    updated: "2026-11-27",
    readingMinutes: 10,
    image: {
      src: "/blog/best-screen-recorders.webp",
      alt: "A row of ten screen recorder app icons with the link icon highlighted in orange, above a desktop monitor, a laptop and a smaller laptop, each with a record button on screen",
      width: 1600,
      height: 900,
    },
    faqs: bestRecorderFaqs,
    Body: () => (
      <>
        <p>
          The best screen recorder depends on what happens after you press stop. If you&rsquo;re sending the video to someone, you want a link. If
          you&rsquo;re editing a tutorial, you want an editor. If you&rsquo;re making a launch video, you want it to look polished. Here are the ten
          worth using in 2026, what each costs, and which one fits what you record.
        </p>

        <figure>
          <Image
            src="/blog/best-screen-recorders.webp"
            alt="A row of ten screen recorder app icons with the link icon highlighted in orange, above a desktop monitor, a laptop and a smaller laptop, each with a record button on screen"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> to send updates to clients or a team, use <strong>Showthrough</strong> (free, no limits) or{" "}
            <strong>Loom</strong> (monthly). For free with full control, use <strong>OBS Studio</strong>. For edited tutorials, use{" "}
            <strong>Camtasia</strong>. For polished Mac demos, use <strong>Screen Studio</strong>. For a quick recording you keep, use the tool
            already built into your computer.
          </p>
        </div>

        <p className="text-sm">
          We make Showthrough, so it&rsquo;s on this list, with its trade-offs stated like everyone else&rsquo;s. Prices checked on 26 November 2026
          on each tool&rsquo;s own website.
        </p>

        <h2>The ten at a glance</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Recorder</th>
                <th scope="col">Works on</th>
                <th scope="col">Price</th>
                <th scope="col">Best for</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Showthrough</th>
                <td>Chrome (Windows, Mac, Chromebook)</td>
                <td>Free, no limits</td>
                <td>Client and team updates</td>
              </tr>
              <tr>
                <th scope="row">Loom</th>
                <td>Chrome, Windows, Mac, mobile</td>
                <td>Free plan; $18 per user per month</td>
                <td>Teams already on Loom</td>
              </tr>
              <tr>
                <th scope="row">OBS Studio</th>
                <td>Windows, Mac, Linux</td>
                <td>Free</td>
                <td>Free recording with full control</td>
              </tr>
              <tr>
                <th scope="row">Camtasia</th>
                <td>Windows, Mac</td>
                <td>From $179.88 a year to edit without a watermark</td>
                <td>Edited tutorials and training</td>
              </tr>
              <tr>
                <th scope="row">Screen Studio</th>
                <td>Mac</td>
                <td>$9 a month yearly, or $29 monthly</td>
                <td>Polished product demos</td>
              </tr>
              <tr>
                <th scope="row">CleanShot X</th>
                <td>Mac</td>
                <td>$35 once, 1 year of updates</td>
                <td>Screenshots and short clips</td>
              </tr>
              <tr>
                <th scope="row">ScreenPal</th>
                <td>Windows, Mac, Chrome</td>
                <td>Free plan; paid from a few dollars a month</td>
                <td>Simple edits on a budget</td>
              </tr>
              <tr>
                <th scope="row">Screencastify</th>
                <td>Chrome</td>
                <td>Free plan; paid from $7 a month</td>
                <td>Teachers and students</td>
              </tr>
              <tr>
                <th scope="row">Cap</th>
                <td>Windows, Mac</td>
                <td>Free for personal use; Pro from $8.16 a month</td>
                <td>Open-source, Loom-style recording</td>
              </tr>
              <tr>
                <th scope="row">Built-in tools</th>
                <td>Windows, Mac, Chromebook</td>
                <td>Free</td>
                <td>Quick recordings you keep</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>1. Showthrough: a link the moment you stop</h2>
        <p>
          <Link href="/">Showthrough</Link> is a Chrome extension, so it works on Windows, Mac and Chromebook. It records your screen, a tab or a
          window with your camera, voice and tab audio, uploads while you talk, and copies a share link the moment you stop. There&rsquo;s no limit
          on videos or length, viewers watch in any browser without an account, and videos are stored in your own Cloudflare account, set up in one
          click.
        </p>
        <p>
          <strong>The catch:</strong> you need a free Cloudflare account, and comments and teams are on the paid plan, one payment instead of every
          month (see <Link href="/pricing">pricing</Link>). For polished videos, its Studio mode adds auto zoom, a smooth cursor and backgrounds. We make it.
        </p>

        <h2>2. Loom: the best-known video messaging tool</h2>
        <p>
          Loom records from a Chrome extension, desktop apps or your phone, gives you a link, and lets viewers comment and react. It integrates
          with tools like Slack, which makes it easy for teams to reply to each other. See{" "}
          <Link href="/blog/loom-chrome-extension">the Loom Chrome extension</Link> for how it works in the browser.
        </p>
        <p>
          <strong>The catch:</strong> the free plan stops at 25 videos and 5 minutes per recording, and paid plans are $18 per user per month (see{" "}
          <Link href="/blog/loom-pricing">Loom pricing explained</Link>). For sales teams, compare{" "}
          <Link href="/blog/loom-vs-vidyard">Loom vs Vidyard</Link>.
        </p>

        <h2>3. OBS Studio: the most powerful free recorder</h2>
        <p>
          <a href="https://obsproject.com" target="_blank" rel="noopener noreferrer nofollow">
            OBS Studio
          </a>{" "}
          is free and open source on Windows, Mac and Linux. You build scenes from your screen, camera, images and several audio sources, record at
          high quality with no watermark or time limit, and stream live.
        </p>
        <p>
          <strong>The catch:</strong> it takes real setup to get right, and it saves a file, so sharing is up to you.
        </p>

        <h2>4. Camtasia: record and edit in one app</h2>
        <p>
          <a href="https://www.techsmith.com/camtasia-pricing.html" target="_blank" rel="noopener noreferrer nofollow">
            Camtasia
          </a>{" "}
          is a recorder and a full video editor, popular for tutorials, courses and training videos. You can cut, add callouts, zoom, captions and
          music in the same app you record with.
        </p>
        <p>
          <strong>The catch:</strong> it&rsquo;s a yearly subscription. The $39 Starter plan watermarks videos made in the editor, so clean edited
          exports start with Essentials at $179.88 a year.
        </p>

        <h2>5. Screen Studio: the prettiest demos (Mac)</h2>
        <p>
          <a href="https://screen.studio" target="_blank" rel="noopener noreferrer nofollow">
            Screen Studio
          </a>{" "}
          zooms in on your clicks automatically, smooths your cursor and adds backgrounds, so a plain recording looks edited. It&rsquo;s behind many
          product launch videos.
        </p>
        <p>
          <strong>The catch:</strong> it&rsquo;s Mac-only and a subscription, $9 a month billed yearly or $29 monthly, and more than you need for a
          quick update.
        </p>

        <h2>6. CleanShot X: screenshots and short clips (Mac)</h2>
        <p>
          <a href="https://cleanshot.com/pricing" target="_blank" rel="noopener noreferrer nofollow">
            CleanShot X
          </a>{" "}
          replaces the Mac&rsquo;s screenshot tool with scrolling capture, annotations, text recognition, and screen recording as video or GIF. It
          costs $35 once with a year of updates.
        </p>
        <p>
          <strong>The catch:</strong> it&rsquo;s built for screenshots first. For long recordings with your camera, a dedicated video recorder suits
          better.
        </p>

        <h2>7. ScreenPal: simple editing on a budget</h2>
        <p>
          ScreenPal, formerly Screencast-O-Matic, gives you a recorder, a simple editor and video hosting on Windows, Mac and Chrome. Paid plans
          cost only a few dollars a month. See <Link href="/alternatives/screenpal">Showthrough vs ScreenPal</Link>.
        </p>
        <p>
          <strong>The catch:</strong> the free plan limits recordings to 15 minutes and adds a watermark.
        </p>

        <h2>8. Screencastify: built for classrooms</h2>
        <p>
          Screencastify is the recorder many schools use, with quizzes, assignments and grade sync on paid plans. The free plan gives you 10 videos
          of up to 30 minutes each. See <Link href="/alternatives/screencastify">Showthrough vs Screencastify</Link>.
        </p>
        <p>
          <strong>The catch:</strong> free videos carry a watermark, and it&rsquo;s Chrome-only.
        </p>

        <h2>9. Cap: open source, Loom-style</h2>
        <p>
          <a href="https://cap.so/pricing" target="_blank" rel="noopener noreferrer nofollow">
            Cap
          </a>{" "}
          is an open-source recorder for Mac and Windows with an editor and share links. The free plan is for personal use, with local recording
          and no time limit.
        </p>
        <p>
          <strong>The catch:</strong> free share links stop at 5 minutes, and commercial use needs Cap Pro, at $12 per user per month or $8.16
          billed yearly. See <Link href="/alternatives/cap">Showthrough vs Cap</Link>.
        </p>

        <h2>10. The tools built into your computer</h2>
        <p>Every computer can already record its screen for free, with no watermark:</p>
        <ul>
          <li>
            <strong>Windows:</strong> Snipping Tool and Xbox Game Bar. See{" "}
            <Link href="/blog/how-to-screen-record-on-windows">how to screen record on Windows</Link>.
          </li>
          <li>
            <strong>Mac:</strong> Shift + Command + 5 and QuickTime Player. See{" "}
            <Link href="/blog/how-to-screen-record-on-mac">how to screen record on Mac</Link>.
          </li>
          <li>
            <strong>Chromebook:</strong> Screen capture, with Shift + Ctrl + Show windows. See{" "}
            <Link href="/blog/how-to-screen-record-on-chromebook">how to screen record on a Chromebook</Link>.
          </li>
        </ul>
        <p>
          <strong>The catch:</strong> they save a file, with no link and little or no editing.
        </p>

        <h2>Best for&hellip;</h2>
        <ul>
          <li>
            <strong>Freelancers and agencies sending client updates:</strong> Showthrough or Loom. Clients get a link and watch without installing
            anything.
          </li>
          <li>
            <strong>Remote teams:</strong> Loom, if the whole team will reply in videos and comments. Showthrough, if you&rsquo;d rather not pay per
            person every month: it&rsquo;s free, and its paid plan is one payment.
          </li>
          <li>
            <strong>Tutorials, courses and YouTube:</strong> Camtasia for record-and-edit in one app, or OBS for free.
          </li>
          <li>
            <strong>Product demos and launch videos:</strong> Screen Studio on a Mac.
          </li>
          <li>
            <strong>Sales outreach:</strong> Vidyard. See <Link href="/blog/loom-vs-vidyard">Loom vs Vidyard</Link>.
          </li>
          <li>
            <strong>Schools:</strong> Screencastify.
          </li>
          <li>
            <strong>Recording for free:</strong> Showthrough for a share link with no limits, or OBS or your computer&rsquo;s built-in tool for a file.
          </li>
        </ul>
        <p>
          By platform, see <Link href="/blog/best-screen-recorders-for-mac">the best screen recorders for Mac</Link> and{" "}
          <Link href="/blog/best-screen-recorders-for-chromebook">for Chromebook</Link>.
        </p>

        <h2>How to choose</h2>
        <ol>
          <li>
            <strong>What happens after you stop?</strong> Sending it to someone means you want a link. Keeping or editing it means a file is fine.
          </li>
          <li>
            <strong>How polished does it need to be?</strong> A quick update needs no editor. A course or a launch video does.
          </li>
          <li>
            <strong>How often will you record?</strong> Free plans with video or length limits run out fast if you record every day.
          </li>
          <li>
            <strong>Monthly or once?</strong> Per-user monthly plans add up for teams. Some tools are free with no limits, and some are one-time payments
            (see <Link href="/blog/one-time-purchase-screen-recorders">screen recorders with no subscription</Link>).
          </li>
        </ol>
        <p>
          If you&rsquo;re leaving Loom specifically, see <Link href="/alternatives">the best Loom alternatives</Link>.
        </p>

        <h2>Questions people ask</h2>
        {bestRecorderFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "remote-work-best-practices",
    title: "Remote work best practices: 12 habits that make remote teams work",
    metaTitle: "Remote work best practices: 12 habits for remote teams (2026)",
    description:
      "Twelve remote work best practices for teams and individuals: async by default, overlap hours, fewer meetings, video updates, clear documentation and healthy working hours.",
    excerpt:
      "The habits that make remote teams fast and calm: write it down, default to async, meet less, show instead of tell, and protect your working hours.",
    published: "2026-11-27",
    updated: "2026-11-27",
    readingMinutes: 8,
    image: {
      src: "/blog/remote-work-best-practices.webp",
      alt: "Three home-office desks with clocks showing different times, connected by a dashed line carrying a chat message, a document and a video",
      width: 1600,
      height: 900,
    },
    faqs: remoteBestPracticesFaqs,
    Body: () => (
      <>
        <p>
          Remote work doesn&rsquo;t fail because people work from home. It fails when a team copies office habits onto a screen: back-to-back
          calls, decisions made in a meeting nobody wrote down, and questions that wait until someone is online. The teams that do it well work
          differently. Here are the twelve habits that make the difference, for teams and for each person on them.
        </p>

        <figure>
          <Image
            src="/blog/remote-work-best-practices.webp"
            alt="Three home-office desks with clocks showing different times, connected by a dashed line carrying a chat message, a document and a video"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> write things down, default to async, agree on a few overlap hours and reply times, keep one place for
            decisions, meet only to discuss and decide, and replace status meetings with short written or video updates. As a person: set clear
            working hours, share progress before you&rsquo;re asked, and end each day with a short handoff.
          </p>
        </div>

        <h2>For the team</h2>

        <h3>1. Default to async</h3>
        <p>
          Most work doesn&rsquo;t need everyone online at once. Make written messages, docs and recorded videos the default, and save live calls
          for the few things that need them. People get long blocks of focus time, and nobody waits for a meeting to get an answer. We explain the
          idea in <Link href="/blog/async-communication">what async communication is</Link>.
        </p>

        <h3>2. Write it down</h3>
        <p>
          If a decision lives only in someone&rsquo;s memory or a call, it doesn&rsquo;t exist for anyone who wasn&rsquo;t there. Write down what
          was decided, why, and who owns it, in the place your team already looks.
        </p>

        <h3>3. Keep one source of truth</h3>
        <p>
          Pick one home for docs and decisions and one for tasks, and link everything there. &ldquo;Which version is right?&rdquo; is one of the
          biggest time sinks on a remote team.
        </p>

        <h3>4. Agree on overlap hours</h3>
        <p>
          Across time zones, agree on two to four hours when everyone is reachable for quick questions and the few live calls you need. Outside
          those hours, people work on their own schedule.
        </p>

        <h3>5. Set reply-time expectations</h3>
        <p>
          Async only works if people know how fast to reply. A simple rule helps: chat within a few hours, email or comments within a day, and
          &ldquo;call me&rdquo; only for real emergencies. Then nobody feels they must watch chat all day.
        </p>

        <h3>6. Meet less, and meet better</h3>
        <p>
          Before booking a meeting, ask whether a message, a doc or a short video would do. When you do meet, share an agenda, end with a written
          decision, and send a summary to the people who weren&rsquo;t there.
        </p>

        <h3>7. Replace status meetings with updates</h3>
        <p>
          The daily stand-up is often the first meeting to go. Ask everyone to post a short update instead: what they did, what&rsquo;s next, and
          what&rsquo;s blocking them. People read it when it suits them, and everyone gets that meeting time back.
        </p>

        <h3>8. Show, don&rsquo;t write a wall of text</h3>
        <p>
          Some things are slow to explain in writing: a bug, a design change, a walkthrough of how something works. A two-minute screen recording
          with your voice explains them faster than a long message or a call, and teammates can watch it whenever they&rsquo;re online.
        </p>
        <p>
          I used Loom for this as a freelancer, until its per-person pricing got expensive once a couple of people worked with me. That&rsquo;s why I
          built <Link href="/">Showthrough</Link>, a free Loom alternative. It&rsquo;s a Chrome extension that copies a share link the moment you stop
          recording, with no limit on videos or length, and anyone can watch without an account. A paid plan, a{" "}
          <Link href="/pricing">one-time payment</Link>, adds comments, notifications and your whole team.
        </p>

        <h3>9. Onboard with docs and videos, not calls</h3>
        <p>
          New teammates ask the same questions every time. Record the walkthroughs once (how to set up, how the product works, how the team
          works) and keep them next to your docs. Each new hire watches them at their own pace, and the team stops repeating the same calls.
        </p>

        <h2>For each person</h2>

        <h3>10. Set clear working hours</h3>
        <p>
          Put your hours and time zone in your chat profile and calendar, and stick to them. When work and home share a room, the end of the day
          has to be a decision, not something that happens when you run out of messages.
        </p>

        <h3>11. Share progress before you&rsquo;re asked</h3>
        <p>
          Nobody can see you working. A short update when something moves forward, or gets stuck, builds more trust than being online all day.
          Remote managers mostly worry when they hear nothing.
        </p>

        <h3>12. End each day with a handoff</h3>
        <p>
          When I was freelancing for clients in other time zones, this was the habit that mattered most. I sent every client an update at the end
          of my day, so it was waiting for them when they woke up, and they never had to chase me for progress.
        </p>
        <p>Before you log off, post three lines, so the next person in another time zone can carry on without waiting for you:</p>
        <ul>
          <li>
            <strong>Done today:</strong> what moved forward.
          </li>
          <li>
            <strong>Next:</strong> what you&rsquo;ll pick up tomorrow.
          </li>
          <li>
            <strong>Blocked by:</strong> anything you need from someone else.
          </li>
        </ul>

        <h2>The tools that make these habits easy</h2>
        <p>
          You don&rsquo;t need many tools, and most have free plans: chat for quick questions, video calls for the few meetings you keep, an async
          video recorder for walkthroughs and updates, a docs tool for decisions, and a project tool for tasks. See{" "}
          <Link href="/blog/remote-collaboration-tools">the best remote collaboration tools</Link> for options in each category.
        </p>

        <h2>Questions people ask</h2>
        {remoteBestPracticesFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "remote-collaboration-tools",
    title: "The best remote collaboration tools in 2026, by job",
    metaTitle: "Best remote collaboration tools (2026): free and paid, by job",
    description:
      "The best remote collaboration tools for 2026, sorted by job: chat, video calls, async video, docs, whiteboards, project management and scheduling, with what each free plan includes.",
    excerpt:
      "The tools remote teams actually need, one job at a time, with what each free plan really includes and a simple stack you can start with today.",
    published: "2026-11-27",
    updated: "2026-11-27",
    readingMinutes: 9,
    image: {
      src: "/blog/remote-collaboration-tools.webp",
      alt: "A laptop connected by dashed lines to seven tool icons: chat, video call, video playback in orange, calendar, document, checklist and sticky notes",
      width: 1600,
      height: 900,
    },
    faqs: remoteCollabFaqs,
    Body: () => (
      <>
        <p>
          A remote team doesn&rsquo;t need dozens of apps. It needs one good tool for each job: talking quickly, meeting when it matters,
          explaining without a meeting, writing things down, planning work, and booking time. Here are the best remote collaboration tools for
          each job in 2026, with what their free plans really include.
        </p>

        <figure>
          <Image
            src="/blog/remote-collaboration-tools.webp"
            alt="A laptop connected by dashed lines to seven tool icons: chat, video call, video playback in orange, calendar, document, checklist and sticky notes"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> a simple, mostly free stack for a small remote team is <strong>Slack</strong> for chat,{" "}
            <strong>Google Meet</strong> for calls, <strong>Showthrough</strong> for async video updates, <strong>Notion</strong> or{" "}
            <strong>Google Docs</strong> for docs, <strong>Trello</strong> for tasks and <strong>Calendly</strong> for booking calls. Add{" "}
            <strong>Miro</strong> or <strong>Figma</strong> if you brainstorm or design together.
          </p>
        </div>

        <p className="text-sm">
          We make Showthrough, so it&rsquo;s on this list, with its limits stated like everyone else&rsquo;s. Free plans checked on 27 November 2026.
        </p>

        <h2>The tools at a glance</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Job</th>
                <th scope="col">Tool</th>
                <th scope="col">Free plan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Chat</th>
                <td>Slack</td>
                <td>90 days of message history, 1:1 huddles only</td>
              </tr>
              <tr>
                <th scope="row">Video calls</th>
                <td>Google Meet</td>
                <td>Group calls up to 60 minutes</td>
              </tr>
              <tr>
                <th scope="row">Video calls</th>
                <td>Zoom</td>
                <td>Meetings up to 40 minutes</td>
              </tr>
              <tr>
                <th scope="row">Async video</th>
                <td>Showthrough</td>
                <td>No video or time limit</td>
              </tr>
              <tr>
                <th scope="row">Async video</th>
                <td>Loom</td>
                <td>25 videos, 5 minutes each</td>
              </tr>
              <tr>
                <th scope="row">Docs and wiki</th>
                <td>Notion</td>
                <td>Generous for one person; limited once a team joins</td>
              </tr>
              <tr>
                <th scope="row">Whiteboard</th>
                <td>Miro</td>
                <td>3 editable boards</td>
              </tr>
              <tr>
                <th scope="row">Tasks</th>
                <td>Trello</td>
                <td>Up to 10 collaborators per workspace</td>
              </tr>
              <tr>
                <th scope="row">Tasks</th>
                <td>Asana</td>
                <td>Up to 2 users</td>
              </tr>
              <tr>
                <th scope="row">Design</th>
                <td>Figma</td>
                <td>3 shared team files</td>
              </tr>
              <tr>
                <th scope="row">Scheduling</th>
                <td>Calendly</td>
                <td>One event type</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>Chat: Slack or Microsoft Teams</h2>
        <p>
          Chat is where quick questions and day-to-day talk happen. <strong>Slack</strong> is the favourite of startups and agencies, with
          thousands of integrations and shared channels you can open with clients. Its free plan keeps{" "}
          <a href="https://slack.com/help/articles/27204752526611" target="_blank" rel="noopener noreferrer nofollow">
            the most recent 90 days of messages and files
          </a>
          , and group huddles need a paid plan. <strong>Microsoft Teams</strong> is the natural pick if your company already pays for Microsoft 365.
        </p>

        <h2>Video calls: Google Meet or Zoom</h2>
        <p>
          For the meetings you keep, <strong>Google Meet</strong> runs in the browser with no download. On a free account, group calls end at 60
          minutes and one-to-one calls can run much longer. <strong>Zoom</strong> is the standard for client calls and webinars, but its free plan
          stops meetings at 40 minutes.
        </p>

        <h2>Async video: Showthrough (a free Loom alternative) or Loom</h2>
        <p>
          This is the category that replaces the most meetings. Instead of booking a call to walk someone through a bug, a design or a progress
          update, you record your screen and voice for two minutes and send a link. They watch it when they&rsquo;re online, at their own speed.
        </p>
        <p>
          <strong>
            <Link href="/">Showthrough</Link>
          </strong>{" "}
          is a free Chrome extension that copies a share link the moment you stop recording, with no limit on how many videos you make or how
          long they are. Anyone can watch in a browser without an account, and the videos are stored in your own Cloudflare account. A paid plan,
          a <Link href="/pricing">one-time payment</Link> instead of a monthly fee, adds comments and reactions, AI captions and summaries,
          notifications, folders and your whole team.
        </p>
        <p>
          <strong>Loom</strong> is the best-known option, with comments, AI summaries and lots of integrations. Its free plan stops at 25 videos
          and 5 minutes per recording, and paid plans are $18 per person per month (see{" "}
          <Link href="/blog/loom-pricing">Loom pricing explained</Link>). For more options, see{" "}
          <Link href="/alternatives">the best Loom alternatives</Link>.
        </p>

        <h2>Docs and wiki: Notion or Google Docs</h2>
        <p>
          Every remote team needs one place where decisions, processes and project notes live. <strong>Notion</strong> combines docs, wikis and
          simple databases, and is generous for one person; once a team joins, the free plan limits how much you can add.{" "}
          <strong>Google Docs</strong> is free with a Google account and fine for teams that mostly write and comment.
        </p>

        <h2>Whiteboard: Miro</h2>
        <p>
          For brainstorming, workshops and diagrams, <strong>Miro</strong> gives you a shared canvas. Its free plan lets{" "}
          <a href="https://miro.com/pricing" target="_blank" rel="noopener noreferrer nofollow">
            unlimited team members work on 3 editable boards
          </a>{" "}
          at a time; older boards stay viewable.
        </p>

        <h2>Project management: Trello, Asana or Linear</h2>
        <p>
          <strong>Trello</strong> is the simplest: boards of cards you drag from &ldquo;To do&rdquo; to &ldquo;Done&rdquo;, free for up to 10
          collaborators per workspace. <strong>Asana</strong> suits larger projects with timelines, but new accounts get only 2 users for free.{" "}
          <strong>Linear</strong> is popular with software teams for tracking issues.
        </p>

        <h2>Design: Figma</h2>
        <p>
          For anything visual, <strong>Figma</strong> lets designers, developers and clients work in the same file and leave comments right on the
          design. The free Starter plan covers 3 shared team files plus unlimited personal drafts.
        </p>

        <h2>Scheduling: Calendly</h2>
        <p>
          Across time zones, &ldquo;when are you free?&rdquo; can take a day of messages. <strong>Calendly</strong> gives you one link where people
          pick a time that shows in their own time zone. The free plan covers one type of meeting.
        </p>

        <h2>A simple starter stack</h2>
        <ol>
          <li>
            <strong>Chat:</strong> Slack, free
          </li>
          <li>
            <strong>Calls:</strong> Google Meet, free
          </li>
          <li>
            <strong>Async video:</strong> Showthrough, free
          </li>
          <li>
            <strong>Docs:</strong> Notion or Google Docs, free
          </li>
          <li>
            <strong>Tasks:</strong> Trello, free for up to 10 people
          </li>
          <li>
            <strong>Booking calls:</strong> Calendly, free for one meeting type
          </li>
        </ol>
        <p>
          That covers most small teams for $0. Upgrade one tool at a time, when a limit actually gets in your way, not before.
        </p>
        <p>
          When I ran client projects with two or three people, our stack was close to this: Notion for tasks, Google Meet for calls, and WhatsApp or
          Slack for chat, with an update to every client at the end of each day. For video updates we used Loom, until paying for every person each
          month got expensive. That&rsquo;s the gap I built Showthrough to fill.
        </p>

        <h2>How to choose</h2>
        <ul>
          <li>
            <strong>Fewer tools beats more tools.</strong> Every extra app is another place to check. Pick one per job.
          </li>
          <li>
            <strong>Pick for async first.</strong> Tools that let people work at different times matter more than better meeting software.
          </li>
          <li>
            <strong>Watch per-person pricing.</strong> Most tools charge per user per month. For a growing team, free plans and one-time payments
            add up to a lot less.
          </li>
          <li>
            <strong>Check how clients join.</strong> If you work with clients, choose tools they can use without an account or a download.
          </li>
        </ul>
        <p>
          Tools only help if the habits are right. See{" "}
          <Link href="/blog/remote-work-best-practices">remote work best practices</Link> for how remote teams use them well.
        </p>

        <h2>Questions people ask</h2>
        {remoteCollabFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "one-time-purchase-screen-recorders",
    title: "Screen recorders with no subscription: one-time purchase options for Mac and Windows",
    metaTitle: "One-time purchase screen recorders (no subscription)",
    description:
      "Screen recorders you pay for once, not every month: Showthrough, CleanShot X, Cap, ScreenFlow, Bandicam and Screenpresso. Prices, updates, and what one-time really means.",
    excerpt:
      "The screen recorders you can still buy once, what each costs, how long updates last, and which big names have moved to subscriptions.",
    published: "2026-12-08",
    updated: "2026-12-08",
    readingMinutes: 7,
    image: {
      src: "/blog/one-time-purchase-screen-recorders.webp",
      alt: "A laptop recording its screen, with an orange Pay once price tag and a crossed-out monthly calendar beside it",
      width: 1600,
      height: 900,
    },
    faqs: oneTimeFaqs,
    Body: () => (
      <>
        <p>
          Most screen recorders now charge every month, often per person. If you&rsquo;d rather pay once and keep the app, you still have good
          options, on Mac and on Windows. Here&rsquo;s what each one costs, how long its updates last, and which well-known tools no longer sell a
          one-time license.
        </p>

        <figure>
          <Image
            src="/blog/one-time-purchase-screen-recorders.webp"
            alt="A laptop recording its screen, with an orange Pay once price tag and a crossed-out monthly calendar beside it"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> on Mac, CleanShot X ($35 once) and ScreenFlow ($199 once) are the best-known one-time purchases. On
            Windows, Bandicam and Screenpresso sell perpetual licenses. Cap ($58 once) works on both. For sharing recordings as a link,{" "}
            <Link href="/">Showthrough</Link> is free with no video or time limit, and its paid plan is a{" "}
            <Link href="/pricing">single payment</Link>. Snagit, Camtasia, Screen Studio and Loom are subscriptions.
          </p>
        </div>

        <p className="text-sm">Prices checked on 8 December 2026 on each tool&rsquo;s own pricing page, in US dollars before tax.</p>

        <h2>One-time purchase screen recorders compared</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                <th scope="col">Works on</th>
                <th scope="col">Pay once</th>
                <th scope="col">Updates</th>
                <th scope="col">Share as a link</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Showthrough</th>
                <td>Mac, Windows, Chromebook (Chrome)</td>
                <td>Free; paid plan is one payment</td>
                <td>Every future update, if you buy at today&rsquo;s price</td>
                <td>Yes, the moment you stop</td>
              </tr>
              <tr>
                <th scope="row">CleanShot X</th>
                <td>Mac</td>
                <td>$35</td>
                <td>1 year, then $19 a year (optional)</td>
                <td>Yes, 1 GB of CleanShot Cloud</td>
              </tr>
              <tr>
                <th scope="row">Cap Desktop License</th>
                <td>Mac, Windows, Linux</td>
                <td>$58 (or $29 a year)</td>
                <td>Not stated</td>
                <td>25 links a month, up to 5 minutes each</td>
              </tr>
              <tr>
                <th scope="row">ScreenFlow</th>
                <td>Mac</td>
                <td>$199</td>
                <td>The version you buy</td>
                <td>No, exports a file</td>
              </tr>
              <tr>
                <th scope="row">Bandicam</th>
                <td>Windows</td>
                <td>$77 list, often discounted</td>
                <td>The version you buy (Bandicam 2027)</td>
                <td>No, saves a file</td>
              </tr>
              <tr>
                <th scope="row">Screenpresso Pro</th>
                <td>Windows</td>
                <td>Yes, price shown at checkout</td>
                <td>1 year, then optional paid maintenance</td>
                <td>No, saves a file</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>What &ldquo;one-time&rdquo; really means</h2>
        <p>
          A one-time purchase is a perpetual license: the version you buy keeps working, with no renewal. What usually isn&rsquo;t forever is
          updates. Read this line before you buy, because it decides what the app really costs over a few years:
        </p>
        <ul>
          <li>
            <strong>A year of updates, then optional renewal.</strong> CleanShot X and Screenpresso work this way. Skip the renewal and you keep
            the last version you got.
          </li>
          <li>
            <strong>One version only.</strong> Bandicam sells a perpetual license for Bandicam 2027. When a new yearly version comes out, moving to
            it is a paid upgrade.
          </li>
          <li>
            <strong>Updates for life.</strong> Rarer. Showthrough&rsquo;s paid plan includes every future update if you buy at the current price.
          </li>
        </ul>
        <p>
          Also check whether the app needs a cloud service to share videos. A one-time app with a paid cloud on top is not really subscription-free
          if you need the cloud every day.
        </p>

        <h2>1. Showthrough: free, with a one-time paid plan</h2>
        <p>
          <Link href="/">Showthrough</Link> is a Chrome extension, so it works the same on Mac, Windows and Chromebook. It records your screen, a
          tab or a window with your camera and voice, uploads while you talk, and copies a share link the moment you stop. There&rsquo;s no limit on
          how many videos you record or how long they run, no watermark on quick recordings, and viewers watch in any browser without an account.
        </p>
        <p>
          Videos are stored in your own Cloudflare account, connected in one click, so there&rsquo;s no storage plan to pay for either. The free
          plan covers recording and sharing. Comments, reactions, view counts, notifications, folders and team invites are on the paid plan, which
          is <Link href="/pricing">one payment</Link> with no per-seat pricing.
        </p>
        <p>
          <strong>The catch:</strong> you need a free Cloudflare account for share links, and in Chrome, Studio mode&rsquo;s zooms follow browser tabs; for other apps, there&rsquo;s the Mac app. We make it.
        </p>

        <h2>2. CleanShot X: the Mac favourite, $35 once</h2>
        <p>
          <a href="https://cleanshot.com/pricing" target="_blank" rel="noopener noreferrer nofollow">
            CleanShot X
          </a>{" "}
          replaces the Mac&rsquo;s screenshot tool with a better one: scrolling screenshots, annotations, text recognition, and screen recording as
          video or GIF. The Basic license is $35 once, with a year of updates and 1 GB of CleanShot Cloud for sharing links. After the first year,
          updates are an optional $19 a year.
        </p>
        <p>
          <strong>The catch:</strong> it&rsquo;s Mac only and built for screenshots and short clips first. 1 GB of cloud fills up fast with video;
          unlimited cloud is the Pro subscription.
        </p>

        <h2>3. Cap: open source, $58 once for commercial use</h2>
        <p>
          <a href="https://cap.so/pricing" target="_blank" rel="noopener noreferrer nofollow">
            Cap
          </a>{" "}
          is an open-source recorder for Mac, Windows and Linux with a built-in editor. The free version is for personal use only. For work, the
          Desktop License is $58 once (or $29 a year) and adds commercial use and unlimited local recording.
        </p>
        <p>
          <strong>The catch:</strong> the one-time license includes 25 share links a month, each up to 5 minutes. Unlimited cloud sharing is Cap
          Pro, a subscription at $8.16 per user per month billed yearly.
        </p>

        <h2>4. ScreenFlow: a full editor for Mac, $199 once</h2>
        <p>
          <a href="https://www.telestream.net/screenflow/store.asp" target="_blank" rel="noopener noreferrer nofollow">
            ScreenFlow
          </a>{" "}
          records your screen, camera and microphone and puts them on an editing timeline, which makes it a favourite for tutorials and courses.
          The base license is $199, paid once. Its stock media library is an optional subscription.
        </p>
        <p>
          <strong>The catch:</strong> it&rsquo;s Mac only, the most expensive here, and it gives you a file to upload yourself, not a link.
        </p>

        <h2>5. Bandicam: Windows recording, perpetual license</h2>
        <p>
          <a href="https://bandicam.com/buy" target="_blank" rel="noopener noreferrer nofollow">
            Bandicam
          </a>{" "}
          is a long-running Windows recorder, popular for games and tutorials. Its perpetual personal license for Bandicam 2027 lists at $77 and is
          often on sale. There&rsquo;s also a cheaper yearly license. Without a license, recordings carry a watermark and are time-limited.
        </p>
        <p>
          <strong>The catch:</strong> &ldquo;perpetual&rdquo; covers that year&rsquo;s version. The personal license is for non-commercial use;
          businesses need the business license.
        </p>

        <h2>6. Screenpresso Pro: Windows screenshots and video</h2>
        <p>
          <a href="https://www.screenpresso.com/pricing/" target="_blank" rel="noopener noreferrer nofollow">
            Screenpresso
          </a>{" "}
          is a Windows screenshot tool that also records video in HD or 4K with system sound. The Pro version is a one-time purchase per user with a
          year of updates; after that, maintenance is optional and you keep your version if you stop.
        </p>
        <p>
          <strong>The catch:</strong> Windows 11 only, and it&rsquo;s a screenshot tool first, so video is simpler than in a dedicated recorder.
        </p>

        <h2>Free forever, nothing to buy</h2>
        <p>If you don&rsquo;t need a link or an editor, you may not need to buy anything:</p>
        <ul>
          <li>
            <strong>Mac:</strong> press <Keys>Shift</Keys> + <Keys>Command</Keys> + <Keys>5</Keys>. No watermark and no time limit, but it saves a
            .mov file. See <Link href="/blog/how-to-screen-record-on-mac">how to screen record on Mac</Link>.
          </li>
          <li>
            <strong>Windows:</strong> the Snipping Tool on Windows 11 (<Keys>Windows</Keys> + <Keys>Shift</Keys> + <Keys>R</Keys>) or the Xbox
            Game Bar. See <Link href="/blog/how-to-screen-record-on-windows">how to screen record on Windows</Link>.
          </li>
          <li>
            <strong>OBS Studio:</strong> free and open source on Mac, Windows and Linux, with full control and no limits, but more setup.
          </li>
        </ul>

        <h2>Well-known tools that are subscription only</h2>
        <ul>
          <li>
            <strong>Snagit and Camtasia</strong> moved to yearly subscriptions in February 2025, according to{" "}
            <a href="https://support.techsmith.com/hc/en-us/articles/31112245401229" target="_blank" rel="noopener noreferrer nofollow">
              TechSmith
            </a>
            . Snagit is now $39 a year. Perpetual versions you already own keep working.
          </li>
          <li>
            <strong>Screen Studio</strong> is $9 a month billed yearly, or $29 monthly, with no one-time option.
          </li>
          <li>
            <strong>Loom</strong> is $18 per user per month on Business; the free plan stops at 25 videos and 5-minute recordings (see{" "}
            <Link href="/blog/is-loom-free">Is Loom free?</Link>).
          </li>
        </ul>

        <h2>Best one-time purchase screen recorder for Mac</h2>
        <p>
          <strong>For screenshots and short clips,</strong> CleanShot X at $35 is the best value. <strong>For edited tutorials,</strong> ScreenFlow
          at $199. <strong>For videos you send to clients or a team,</strong> Showthrough, because it gives you a link straight away with no
          watermark, no time limit and no monthly fee. If you only need a file, the built-in recorder is free and has no limits either. For more
          options, see <Link href="/blog/best-screen-recorders-for-mac">the best screen recorders for Mac</Link>.
        </p>

        <h2>Why I made Showthrough a one-time payment</h2>
        <p>
          As a freelancer, I sent clients screen recordings almost every day. On Loom&rsquo;s free plan, the 5-minute limit meant recording two or
          three videos to explain one thing, so I ended up paying for the $18 plan, every month.
          When I built <Link href="/">Showthrough</Link>, I made recording and sharing free, and the extras a{" "}
          <Link href="/pricing">single payment</Link>.
        </p>

        <h2>Questions people ask</h2>
        {oneTimeFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "screen-studio-pricing",
    title: "Screen Studio pricing: is it free, and is there a lifetime deal?",
    metaTitle: "Screen Studio pricing: is it free? (2026)",
    description:
      "Screen Studio costs $9 a month billed yearly or $29 monthly, with no free plan and no lifetime license. What you get, what a year costs, and cheaper alternatives.",
    excerpt: "What Screen Studio costs, whether there's a free plan or a lifetime license, and what to use if you'd rather not pay every month.",
    published: "2026-12-12",
    updated: "2026-12-12",
    readingMinutes: 5,
    image: {
      src: "/blog/screen-studio-pricing.webp",
      alt: "Screen Studio pricing: a yearly and a monthly plan card next to a laptop recording a polished screen demo",
      width: 1600,
      height: 900,
    },
    faqs: ssPricingFaqs,
    Body: () => (
      <>
        <p>
          Screen Studio is the Mac app behind a lot of polished product demos: it zooms where you click, smooths your cursor and puts your screen on
          a nice background. It&rsquo;s also subscription only. Here&rsquo;s what it costs, what you get, and what to use if a monthly bill
          doesn&rsquo;t suit you.
        </p>

        <figure>
          <Image
            src="/blog/screen-studio-pricing.webp"
            alt="Screen Studio pricing: a yearly and a monthly plan card next to a laptop recording a polished screen demo"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> Screen Studio costs <strong>$9 a month billed yearly</strong> ($108 a year) or{" "}
            <strong>$29 a month</strong> billed monthly. There&rsquo;s no free plan and no lifetime license any more, and it only runs on Mac. For
            a free option, <Link href="/">Showthrough</Link>&rsquo;s Studio mode adds auto zoom and backgrounds in Chrome, with a small mark on
            free exports and a <Link href="/pricing">single payment</Link> to remove it.
          </p>
        </div>

        <p className="text-sm">
          Checked on 12 December 2026 against{" "}
          <a href="https://screen.studio/pricing" target="_blank" rel="noopener noreferrer nofollow">
            Screen Studio&rsquo;s pricing page
          </a>
          .
        </p>

        <h2>Screen Studio&rsquo;s plans</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Plan</th>
                <th scope="col">Price</th>
                <th scope="col">Per year</th>
                <th scope="col">What&rsquo;s included</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Yearly</th>
                <td>$9 a month, billed yearly</td>
                <td>$108</td>
                <td>Every feature, 4K at 60 fps, share links, new features as they ship</td>
              </tr>
              <tr>
                <th scope="row">Monthly</th>
                <td>$29 a month</td>
                <td>$348 if you keep it all year</td>
                <td>The same features, billed month to month</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Both plans include every feature, so the only choice is how you pay. Yearly is the better deal if you record every month; monthly only
          makes sense for a one-off launch video.
        </p>

        <h2>Is Screen Studio free?</h2>
        <p>
          No. Screen Studio has no free plan. Its pricing page suggests the Mac&rsquo;s built-in Screenshot toolbar and QuickTime Player if you
          only need a plain recording, which are free but have no zooms, backgrounds or cursor effects.
        </p>

        <h2>Does Screen Studio have a lifetime license?</h2>
        <p>
          Not any more. Screen Studio used to sell one-time licenses, but it stopped. If you bought one before, it still works. New buyers can only
          subscribe.
        </p>

        <h2>Is there a discount?</h2>
        <p>
          Students and educators can ask for 40% off through a form on the pricing page. There&rsquo;s no team plan listed.
        </p>

        <h2>What you get for the price</h2>
        <ul>
          <li>Auto zoom on clicks, with manual zooms too</li>
          <li>A smoothed cursor with motion blur, click effects and a bigger size</li>
          <li>Backgrounds: wallpapers, gradients, your own image or Unsplash photos</li>
          <li>Camera layouts with background removal, and iPhone or iPad recording in a device frame</li>
          <li>Export up to 4K at 60 fps, GIFs, and share links at 1080p for videos up to 30 minutes</li>
        </ul>
        <p>
          It&rsquo;s a very good app. The question is whether you record often enough to pay $108 to $348 a year, and whether you&rsquo;re on a
          Mac: there&rsquo;s no Windows version and{" "}
          <a href="https://screen.studio/" target="_blank" rel="noopener noreferrer nofollow">
            no near-future plans
          </a>{" "}
          for one.
        </p>

        <h2>Cheaper ways to get the same look</h2>
        <ul>
          <li>
            <strong>
              <Link href="/">Showthrough</Link>
            </strong>
            : Studio mode in Chrome adds auto zoom on clicks and typing, a bigger smooth cursor, click rings, backgrounds, padding and rounded
            corners, then exports an MP4 up to 4K at 60 fps or saves a share link. It&rsquo;s free, with a small Showthrough mark on free exports;
            one payment removes it. It works in Chrome on Mac, Windows and Chromebook, where zooms follow browser tabs, and the Mac app adds zooms to any app. We make it.
          </li>
          <li>
            <strong>Cursorful:</strong> a free Chrome extension with auto zoom for non-commercial use, and a one-time Pro license for desktop apps
            and commercial use.
          </li>
          <li>
            <strong>Open source:</strong> Recordly and OpenScreen are free desktop apps with zooms, backgrounds and cursor effects, if you
            don&rsquo;t mind a less polished experience.
          </li>
        </ul>
        <p>
          For the full list with prices, see <Link href="/blog/screen-studio-alternatives">the best Screen Studio alternatives</Link>, or the
          side-by-side <Link href="/alternatives/screen-studio">Showthrough vs Screen Studio</Link>.
        </p>

        <h2>Questions people ask</h2>
        {ssPricingFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "screen-studio-alternatives",
    title: "The best Screen Studio alternatives: free, pay once, and for Windows",
    metaTitle: "7 Screen Studio alternatives: free, pay once, Windows",
    description:
      "Screen Studio alternatives compared: Showthrough, FocuSee, Cursorful, Canvid, Cap, Recordly and OpenScreen. Auto zoom, prices, Windows support and one-time options.",
    excerpt: "Seven recorders that give you Screen Studio-style zooms and backgrounds, with what each costs and which runs on Windows.",
    published: "2026-12-12",
    updated: "2026-12-12",
    readingMinutes: 8,
    image: {
      src: "/blog/screen-studio-alternatives.webp",
      alt: "A polished screen recording with a zoomed-in click and a gradient background, surrounded by screen recorder app icons",
      width: 1600,
      height: 900,
    },
    faqs: ssAltFaqs,
    Body: () => (
      <>
        <p>
          Screen Studio set the standard for good-looking screen recordings: automatic zooms, a calm cursor and a nice background, with almost no
          editing. But it&rsquo;s Mac only, and it&rsquo;s now a subscription at $9 a month billed yearly or $29 monthly. If either of those is a
          problem, these seven get you most of the way there.
        </p>

        <figure>
          <Image
            src="/blog/screen-studio-alternatives.webp"
            alt="A polished screen recording with a zoomed-in click and a gradient background, surrounded by screen recorder app icons"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> for a free option that also runs on Windows, try <Link href="/">Showthrough</Link>&rsquo;s Studio
            mode in Chrome. For any desktop app on Windows or Mac, FocuSee or Cursorful. For a lifetime license, Canvid ($75). For free and open
            source, Recordly.
          </p>
        </div>

        <p className="text-sm">Prices checked on 12 December 2026 on each tool&rsquo;s own site, in US dollars.</p>

        <h2>Screen Studio alternatives compared</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                <th scope="col">Runs on</th>
                <th scope="col">Price</th>
                <th scope="col">Pay once?</th>
                <th scope="col">Share link</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Showthrough</th>
                <td>Mac app; Chrome on Mac, Windows, Linux, Chromebook</td>
                <td>Free (small mark on exports)</td>
                <td>Yes, to remove the mark and unlock paid features</td>
                <td>Yes, no length limit</td>
              </tr>
              <tr>
                <th scope="row">FocuSee</th>
                <td>Mac, Windows</td>
                <td>$49.99 a year or $19.99 a month</td>
                <td>Yes, $199.99 (Advanced, version 2.x)</td>
                <td>5 GB of cloud storage</td>
              </tr>
              <tr>
                <th scope="row">Cursorful</th>
                <td>Chrome extension; Mac and Windows apps</td>
                <td>Free for non-commercial use</td>
                <td>Yes, Pro is one payment</td>
                <td>Yes</td>
              </tr>
              <tr>
                <th scope="row">Canvid</th>
                <td>Mac, Windows</td>
                <td>$84 a year</td>
                <td>Yes, $75 lifetime</td>
                <td>Not stated</td>
              </tr>
              <tr>
                <th scope="row">Cap</th>
                <td>Mac, Windows, Linux</td>
                <td>Free for personal use</td>
                <td>Yes, $58 desktop license</td>
                <td>Up to 5 minutes on free</td>
              </tr>
              <tr>
                <th scope="row">Recordly</th>
                <td>Mac, Windows</td>
                <td>Free, open source</td>
                <td>Nothing to pay</td>
                <td>No, exports a file</td>
              </tr>
              <tr>
                <th scope="row">OpenScreen</th>
                <td>Desktop</td>
                <td>Free, open source</td>
                <td>Nothing to pay</td>
                <td>No, exports a file</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>1. Showthrough: free, in Chrome, with a share link</h2>
        <p>
          <Link href="/">Showthrough</Link> is a Chrome extension with two ways to record. Instant mode gives you a link the moment you stop, like
          Loom. Studio mode is the Screen Studio-style one: when you stop, the editor opens with zooms already placed on your clicks and typing,
          a bigger smooth cursor with click rings, and your screen on a background with padding, rounded corners and a shadow. You can add text,
          blur private details, cut, speed up and crop, pick wide, vertical or square, then download an MP4 at 1080p, 1440p or 4K at 60 fps or
          save it as a share link.
        </p>
        <p>
          It&rsquo;s free, with a small Showthrough mark on free exports. A <Link href="/pricing">single payment</Link> removes it and adds
          comments, reactions and more. Studio mode needs no Cloudflare setup: recordings stay in your browser until you export, and share links
          go to your own Cloudflare account.
        </p>
        <p>
          <strong>The catch:</strong> in Chrome, zooms follow what you do in browser tabs. For desktop apps like Figma or Xcode, the Showthrough Mac app
          (macOS 14 or later) records any app; it&rsquo;s included with the paid plans or sold on its own, paid once. We make it.
        </p>

        <h2>2. FocuSee: the closest match on Windows and Mac</h2>
        <p>
          <a href="https://focusee.ai/pricing.htm" target="_blank" rel="noopener noreferrer nofollow">
            FocuSee
          </a>{" "}
          is a desktop app built to do what Screen Studio does: auto zoom, cursor animation, a spotlight effect and 3D motion, with a teleprompter
          and webcam background removal. Standard costs $49.99 a year or $19.99 a month for one computer, and the one-time Advanced plan is
          $199.99 for up to five computers.
        </p>
        <p>
          <strong>The catch:</strong> the one-time plan covers version 2.x, and its pricing page says major upgrades cost extra.
        </p>

        <h2>3. Cursorful: auto zoom in Chrome, plus desktop apps</h2>
        <p>
          <a href="https://cursorful.com/" target="_blank" rel="noopener noreferrer nofollow">
            Cursorful
          </a>{" "}
          started as a Chrome extension that adds zooms where you click, and now has Mac and Windows apps that record any app. The extension is
          free for non-commercial use; Pro is a one-time payment that adds commercial use, the desktop apps and cloud storage.
        </p>
        <p>
          <strong>The catch:</strong> the free plan is for non-commercial use, so client and work videos need Pro.
        </p>

        <h2>4. Canvid: a lifetime license for $75</h2>
        <p>
          <a href="https://canvid.com/pricing" target="_blank" rel="noopener noreferrer nofollow">
            Canvid
          </a>{" "}
          is a Windows and Mac recorder with automatic zooms and 4K export. Its Desktop license is $75 once, with lifetime updates, for up to three
          devices, and the subscription is $84 a year with unlimited cloud storage.
        </p>
        <p>
          <strong>The catch:</strong> the lifetime license includes only 1 GB of cloud storage.
        </p>

        <h2>5. Cap: open source, with a Studio editor</h2>
        <p>
          <a href="https://cap.so/pricing" target="_blank" rel="noopener noreferrer nofollow">
            Cap
          </a>{" "}
          is an open-source recorder for Mac, Windows and Linux. Its Studio Mode editor and 4K export are free for personal use; work use needs
          the $58 one-time Desktop License or Cap Pro at $8.16 a month billed yearly.
        </p>
        <p>
          <strong>The catch:</strong> free share links are limited to 25 a month, five minutes each.
        </p>

        <h2>6 and 7. Recordly and OpenScreen: free and open source</h2>
        <p>
          Recordly is a free, open-source recorder for macOS and Windows with auto zoom, smooth cursor animation, frame styling and MP4 or GIF
          export. OpenScreen is another open-source project with zooms, backgrounds and motion blur, free for commercial use. Both are good if you
          want to pay nothing and don&rsquo;t mind rougher edges than a paid app.
        </p>

        <h2>Which one should you pick?</h2>
        <ul>
          <li>
            <strong>Your product runs in the browser:</strong> Showthrough. It&rsquo;s free, works on any computer with Chrome, and gives you a
            link as well as an MP4.
          </li>
          <li>
            <strong>You record native desktop apps on Windows:</strong> FocuSee or Cursorful&rsquo;s desktop app.
          </li>
          <li>
            <strong>You record any app on a Mac and want to pay once:</strong> the{" "}
            <Link href="/mac">Showthrough Mac app</Link>.
          </li>
          <li>
            <strong>You want a lifetime license:</strong> Canvid, or Showthrough&rsquo;s one payment.
          </li>
          <li>
            <strong>You&rsquo;re on a Mac and record iPhone demos:</strong> Screen Studio is still the best at that. See what it costs in{" "}
            <Link href="/blog/screen-studio-pricing">Screen Studio pricing</Link>.
          </li>
        </ul>
        <p>
          For a side-by-side table, see <Link href="/alternatives/screen-studio">Showthrough vs Screen Studio</Link>.
        </p>

        <h2>Questions people ask</h2>
        {ssAltFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "screen-studio-for-windows",
    title: "Screen Studio for Windows: what to use instead",
    metaTitle: "Screen Studio for Windows? Use these instead",
    description:
      "There's no Screen Studio for Windows, and no plans for one. The best ways to get the same auto zoom, smooth cursor and backgrounds on a Windows PC, free and paid.",
    excerpt: "Screen Studio is Mac only. Here's how to get the same polished zooms and backgrounds on Windows, free or for one payment.",
    published: "2026-12-12",
    updated: "2026-12-12",
    readingMinutes: 5,
    image: {
      src: "/blog/screen-studio-for-windows.webp",
      alt: "A Windows laptop showing a polished screen recording with a zoomed-in click and a gradient background",
      width: 1600,
      height: 900,
    },
    faqs: ssWindowsFaqs,
    Body: () => (
      <>
        <p>
          If you&rsquo;ve seen a slick product demo on X and wanted to make one on your PC, you&rsquo;ve probably found that Screen Studio only
          runs on Mac. Here&rsquo;s the short answer on Windows support, and the recorders that give you the same look on Windows.
        </p>

        <figure>
          <Image
            src="/blog/screen-studio-for-windows.webp"
            alt="A Windows laptop showing a polished screen recording with a zoomed-in click and a gradient background"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> there&rsquo;s no Screen Studio for Windows, and{" "}
            <a href="https://screen.studio/" target="_blank" rel="noopener noreferrer nofollow">
              Screen Studio says
            </a>{" "}
            there are no near-future plans for one. On Windows, <Link href="/">Showthrough</Link>&rsquo;s Studio mode gives you auto zoom,
            a smooth cursor and backgrounds in Chrome for free. For native Windows apps, use FocuSee, Cursorful&rsquo;s desktop app or Canvid.
          </p>
        </div>

        <h2>Is Screen Studio available on Windows?</h2>
        <p>
          No. Screen Studio is a Mac app, and its website answers the Windows question directly: no, and no near-future plans. Running macOS on a
          PC to use it isn&rsquo;t a realistic option either, since Apple&rsquo;s license only allows macOS on Apple hardware.
        </p>

        <h2>The best Screen Studio alternatives on Windows</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                <th scope="col">Records</th>
                <th scope="col">Price</th>
                <th scope="col">Best for</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Showthrough</th>
                <td>Chrome tabs, windows or the screen; zooms follow browser tabs</td>
                <td>Free (small mark), or pay once</td>
                <td>Web app demos, with a share link</td>
              </tr>
              <tr>
                <th scope="row">FocuSee</th>
                <td>Any Windows app</td>
                <td>$49.99 a year; $199.99 one-time</td>
                <td>The closest Screen Studio match</td>
              </tr>
              <tr>
                <th scope="row">Cursorful</th>
                <td>Chrome (free) or any app (Pro desktop)</td>
                <td>Free for non-commercial; Pro is one payment</td>
                <td>Quick browser demos</td>
              </tr>
              <tr>
                <th scope="row">Canvid</th>
                <td>Any Windows app</td>
                <td>$75 lifetime or $84 a year</td>
                <td>A cheap lifetime license</td>
              </tr>
              <tr>
                <th scope="row">Recordly</th>
                <td>Any Windows app</td>
                <td>Free, open source</td>
                <td>Paying nothing</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>How to make a Screen Studio-style video on Windows with Showthrough</h2>
        <ol>
          <li>
            <strong>Install the extension.</strong> Add <Link href="/">Showthrough</Link> to Chrome and sign in. Studio mode needs no other setup.
          </li>
          <li>
            <strong>Choose Studio mode</strong> and pick what to record: a tab, a window or your whole screen, with your camera and microphone
            if you like.
          </li>
          <li>
            <strong>Do the task in your browser.</strong> Click and type as you normally would; Showthrough notes where, so it can zoom there.
          </li>
          <li>
            <strong>Stop, and the editor opens</strong> with zooms already placed. Adjust them on the timeline, make the cursor bigger, turn on
            click rings, and pick a background, padding and rounded corners.
          </li>
          <li>
            <strong>Export.</strong> Download an MP4 at 1080p, 1440p or 4K at 60 fps, or save it as a share link.
          </li>
        </ol>
        <p>
          It&rsquo;s free, with a small Showthrough mark on free exports; a <Link href="/pricing">single payment</Link> removes it. Zooms follow
          what you do in browser tabs, so for desktop apps like Excel or Visual Studio, a native app like FocuSee suits better.
        </p>

        <h2>What about OBS?</h2>
        <p>
          OBS Studio is free on Windows and records anything, but it has no automatic zoom or cursor effects. You would have to add every zoom by
          hand in a video editor afterwards, which is exactly the work Screen Studio-style tools save you.
        </p>
        <p>
          For more options on any platform, see <Link href="/blog/screen-studio-alternatives">the best Screen Studio alternatives</Link>.
        </p>

        <h2>Questions people ask</h2>
        {ssWindowsFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "screen-recorder-with-auto-zoom",
    title: "Screen recorder with auto zoom: how it works and which to use",
    metaTitle: "Screen recorder with auto zoom (free and paid)",
    description:
      "An auto zoom screen recorder zooms in where you click and type, with no editing. How it works, the best free and paid options, and how to record one in Chrome.",
    excerpt: "What auto zoom does, why it makes demos easier to follow, and the recorders that do it for free or for one payment.",
    published: "2026-12-12",
    updated: "2026-12-12",
    readingMinutes: 5,
    image: {
      src: "/blog/screen-recorder-with-auto-zoom.webp",
      alt: "A screen recording zooming in on a clicked button, with a large smooth cursor and click ring",
      width: 1600,
      height: 900,
    },
    faqs: autoZoomFaqs,
    Body: () => (
      <>
        <p>
          A normal screen recording shows your whole screen at once, so viewers squint at small text and hunt for your cursor. An auto zoom
          recorder fixes that: it zooms in where you click or type, follows you, and zooms back out, with no editing. Here&rsquo;s how it works
          and which recorders do it.
        </p>

        <figure>
          <Image
            src="/blog/screen-recorder-with-auto-zoom.webp"
            alt="A screen recording zooming in on a clicked button, with a large smooth cursor and click ring"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>Quick answer:</strong> <Link href="/">Showthrough</Link>&rsquo;s Studio mode is a free auto zoom recorder in Chrome, on Mac,
            Windows and Chromebook, with a small mark on free exports. Screen Studio (Mac, subscription), FocuSee and Cursorful are the paid
            options for any desktop app.
          </p>
        </div>

        <h2>How auto zoom works</h2>
        <p>
          While you record, the recorder notes where your mouse is and when you click or type. After you stop, it places a zoom on each moment:
          in just before the click, centred on it, holding while you work nearby, then back out. Clicks close together share one zoom, so the
          picture doesn&rsquo;t jump around. Most recorders also redraw the cursor bigger and smoother, so shaky hand movements look calm.
        </p>
        <p>
          Because the zooms are placed for you, the editing step is a quick check instead of an hour on a timeline.
        </p>

        <h2>Screen recorders with auto zoom</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Recorder</th>
                <th scope="col">Runs on</th>
                <th scope="col">Free?</th>
                <th scope="col">Paid</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Showthrough</th>
                <td>Mac app; Chrome on Mac, Windows, Linux, Chromebook</td>
                <td>Yes, small mark on exports</td>
                <td>One payment</td>
              </tr>
              <tr>
                <th scope="row">Screen Studio</th>
                <td>Mac</td>
                <td>No</td>
                <td>$9 a month yearly, or $29 monthly</td>
              </tr>
              <tr>
                <th scope="row">FocuSee</th>
                <td>Mac, Windows</td>
                <td>No</td>
                <td>$49.99 a year, or $199.99 one-time</td>
              </tr>
              <tr>
                <th scope="row">Cursorful</th>
                <td>Chrome; Mac and Windows apps</td>
                <td>Non-commercial use</td>
                <td>Pro, one payment</td>
              </tr>
              <tr>
                <th scope="row">Recordly</th>
                <td>Mac, Windows</td>
                <td>Yes, open source</td>
                <td>Nothing to pay</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Prices checked on 12 December 2026. For more detail on each, see{" "}
          <Link href="/blog/screen-studio-alternatives">the best Screen Studio alternatives</Link>.
        </p>

        <h2>How to record with auto zoom in Showthrough</h2>
        <ol>
          <li>Install the <Link href="/">Showthrough</Link> Chrome extension and choose Studio mode.</li>
          <li>Pick a tab, a window or your screen, and turn on your camera or microphone if you want them.</li>
          <li>Walk through the task in your browser. Clicks and typing are noted as you go.</li>
          <li>
            Stop. The editor opens with an Auto zoom track already filled in. Move a zoom, change how far it goes in, or delete one; add your own
            by clicking where the zoom should look.
          </li>
          <li>
            Turn on the bigger cursor and click rings, pick a background, then download an MP4 up to 4K at 60 fps or save a share link.
          </li>
        </ol>
        <p>
          In Chrome, zooms follow what you do in browser tabs, which covers web apps, websites and SaaS dashboards. On a Mac, the
          Showthrough Mac app adds zooms to any app.
        </p>

        <h2>When auto zoom helps most</h2>
        <ul>
          <li>
            <strong>Product demos and launch videos,</strong> where viewers watch on a phone and small text needs to be big. See{" "}
            <Link href="/blog/how-to-make-a-product-demo-video">how to make a product demo video</Link>.
          </li>
          <li>
            <strong>Tutorials and onboarding,</strong> where people need to see exactly which button you pressed.
          </li>
          <li>
            <strong>Bug reports,</strong> where the zoom shows the exact field that broke.
          </li>
        </ul>
        <p>
          For a quick update to a teammate, you don&rsquo;t need zooms at all: Showthrough&rsquo;s Instant mode copies a link the moment you stop.
        </p>

        <h2>Questions people ask</h2>
        {autoZoomFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
  {
    slug: "how-to-make-a-product-demo-video",
    title: "How to make a product demo video (that people watch to the end)",
    metaTitle: "How to make a product demo video: a step-by-step guide",
    description:
      "How to make a product demo video in 7 steps: pick one job to show, write a short script, record with auto zoom, edit lightly, and share. Plus length tips and tools.",
    excerpt: "A practical way to plan, record and share a short product demo, with the tools that make it look polished without hours of editing.",
    published: "2026-12-12",
    updated: "2026-12-12",
    readingMinutes: 7,
    image: {
      src: "/blog/how-to-make-a-product-demo-video.webp",
      alt: "A laptop recording a product demo with a camera bubble, a zoomed-in click and a script card beside it",
      width: 1600,
      height: 900,
    },
    faqs: demoVideoFaqs,
    Body: () => (
      <>
        <p>
          A good product demo video shows one person getting one job done with your product, quickly and clearly. It doesn&rsquo;t need a studio
          or a video editor. Here&rsquo;s the process, step by step, and the tools that make it look polished without hours of work.
        </p>

        <figure>
          <Image
            src="/blog/how-to-make-a-product-demo-video.webp"
            alt="A laptop recording a product demo with a camera bubble, a zoomed-in click and a script card beside it"
            width={1600}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            priority
          />
        </figure>

        <div className="callout">
          <p>
            <strong>In short:</strong> pick one job your product does, write a 5-line script, clean up your screen, record with a tool that adds
            zooms for you, cut the pauses, and keep it under 3 minutes. <Link href="/">Showthrough</Link>&rsquo;s Studio mode does the zooms,
            cursor and background for free in Chrome.
          </p>
        </div>

        <h2>1. Pick one job to show</h2>
        <p>
          The most common mistake is a feature tour. Viewers don&rsquo;t care about features; they care whether you solve their problem. Pick one
          job, like &ldquo;send an invoice&rdquo; or &ldquo;share a recording with a client&rdquo;, and show it from start to finish.
        </p>

        <h2>2. Write a five-line script</h2>
        <ol>
          <li>
            <strong>The problem,</strong> in one sentence: &ldquo;Sending a client a walkthrough usually means a 30-minute call.&rdquo;
          </li>
          <li>
            <strong>The promise:</strong> &ldquo;Here&rsquo;s how to do it in two minutes.&rdquo;
          </li>
          <li>
            <strong>The steps,</strong> three at most.
          </li>
          <li>
            <strong>The result:</strong> show the finished thing.
          </li>
          <li>
            <strong>The next step:</strong> where to try it.
          </li>
        </ol>
        <p>Read it out loud once. If it takes more than three minutes, cut a step.</p>

        <h2>3. Set up your screen</h2>
        <ul>
          <li>Use a demo account with realistic data, never real customer details.</li>
          <li>Close other tabs, hide bookmarks and turn on Do Not Disturb.</li>
          <li>Zoom your browser to 110 to 125% so text stays readable.</li>
          <li>Pick your size first: wide for your website and YouTube, vertical for social clips.</li>
        </ul>

        <h2>4. Record with a tool that adds the polish</h2>
        <p>
          Plain recordings look flat and small on a phone. A recorder with auto zoom and cursor effects fixes that for you:
        </p>
        <ul>
          <li>
            <strong>
              <Link href="/">Showthrough</Link> Studio mode:
            </strong>{" "}
            free in Chrome on Mac, Windows and Chromebook. It zooms on your clicks and typing, draws a bigger smooth cursor, and puts your screen on
            a background, with a small mark on free exports. We make it.
          </li>
          <li>
            <strong>Screen Studio:</strong> the polished Mac app, $9 a month billed yearly (see{" "}
            <Link href="/blog/screen-studio-pricing">Screen Studio pricing</Link>).
          </li>
          <li>
            <strong>FocuSee</strong> or <strong>Cursorful</strong> for native apps on Windows.
          </li>
        </ul>
        <p>
          Record in one take if you can, and don&rsquo;t worry about pauses or small mistakes: you&rsquo;ll cut them next. Move the mouse slowly
          and click deliberately, so the zooms land where you want them. For more on how zooms are placed, see{" "}
          <Link href="/blog/screen-recorder-with-auto-zoom">screen recorders with auto zoom</Link>.
        </p>

        <h2>5. Edit lightly</h2>
        <ul>
          <li>Cut dead air at the start and end, and any long pauses.</li>
          <li>Speed up slow parts, like a page loading, instead of cutting them.</li>
          <li>Check each zoom: delete any that land on nothing.</li>
          <li>Blur emails, names or keys you didn&rsquo;t mean to show.</li>
          <li>Add one line of text for each step if the video will play without sound.</li>
        </ul>

        <h2>6. Keep it short</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Where it plays</th>
                <th scope="col">Length</th>
                <th scope="col">Format</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Homepage or launch</th>
                <td>1 to 2 minutes</td>
                <td>Wide, often muted with text</td>
              </tr>
              <tr>
                <th scope="row">X, LinkedIn, TikTok</th>
                <td>30 to 60 seconds</td>
                <td>Vertical or square</td>
              </tr>
              <tr>
                <th scope="row">Sales follow-up</th>
                <td>2 to 5 minutes</td>
                <td>Wide, with your camera</td>
              </tr>
              <tr>
                <th scope="row">Onboarding or help article</th>
                <td>Under 3 minutes per task</td>
                <td>Wide</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p>
          I&rsquo;ve recorded a lot of my own product demos with Studio mode, sometimes just to show a client what I&rsquo;ve built. A short
          recording with zooms on the important clicks is easy for them to follow on their own time.
        </p>

        <h2>7. Share it where people will see it</h2>
        <p>
          Export an MP4 for your website, YouTube and social posts. For a prospect or a client, send a link instead: it plays in any browser and
          doesn&rsquo;t clog their inbox. Showthrough gives you both, an MP4 up to 4K at 60 fps or a share link, from the same recording.
        </p>

        <h2>Questions people ask</h2>
        {demoVideoFaqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </>
    ),
  },
];

export function getPost(slug: string) {
  return posts.find((p) => p.slug === slug);
}

export function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
