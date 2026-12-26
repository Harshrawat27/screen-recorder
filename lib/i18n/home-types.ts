// The words on the home page, privacy, terms and setup guide shells, per language.
// Placeholders like {price} are filled in with fill() from lib/i18n.

export type HomeCopy = {
  meta: { title: string; description: string };
  nav: {
    how: string;
    pricing: string;
    guide: string;
    blog: string;
    chrome: string;
    /** "Download for Mac", on the navbar and hero buttons. */
    mac: string;
    signIn: string;
    startFree: string;
    cta: string; // the navbar button, kept short so it fits on phones
    openMenu: string;
    closeMenu: string;
  };
  hero: {
    phoneNote: string;
    phoneSend: string;
    phoneCopied: string;
    phoneShareText: string;
    pillLabel: string;
    pillPrice: string; // {price}
    pillUpdates: string;
    pillAfterMac: string; // {team}
    h1: string;
    /** Headline: "{mode}{joiner}" / "{job}", e.g. "Instant mode" + " for the" / "standup you can skip." The joiner carries its own leading space (none in Japanese). */
    joiner: string;
    modes: { mode: string; job: string }[];
    sub: string;
    startFree: string;
    /** The Chrome extension button in the hero, and the small line under it. */
    chromeButton: string;
    chromeNote: string;
    seeHow: string;
    freeLine: string;
    cfLine: string;
    cfFaq: string;
  };
  features: {
    title: string;
    body: string;
    stop: { title: string; body: string };
    cloud: { title: string; body: string };
    price: { title: string; body: string }; // {price}
    bubble: { title: string; body: string };
    viewer: { title: string; body: string };
    team: { title: string; body: string };
    download: { title: string; body: string };
    talk: { title: string; body: string };
    soon: string;
    v: {
      stop: string;
      linkCopied: string;
      pasteIt: string;
      yourBrowser: string;
      records: string;
      yourCloudflare: string;
      stores: string;
      loomTeam: string;
      oursForever: string; // {name}
      noSignup: string;
      anyBrowser: string;
      you: string;
      admin: string;
      invite: string;
      teammate: string;
      savedTo: string;
      comment1: string;
      comment2: string;
      views: string;
    };
  };
  pricing: {
    title: string;
    body: string;
    free: string;
    forever: string;
    noCard: string;
    freeNote: string;
    startFree: string;
    freeIncludes: string[];
    paidHeading: string;
    teamEverything: string; // first line of the Team card
    businessEverything: string; // first line of the Business card
    savingsTitle: string; // heading above the Loom calculator
    tiers: { individual: { name: string; updates: string; note: string }; team: { name: string; updates: string; note: string }; business: { name: string } };
    badges: { open: string; closed: string; ended: string; later: string };
    once: string;
    buy: string; // {price}
    buyTeam: string; // {price}
    buyBusiness: string; // {price}
    paidIncludes: string;
    included: string[];
    updatesBefore: string;
    updatesLink: string;
    teamIncluded: string[];
    businessIncluded: string[];
    macs: string; // {n}
    launch: { in: string; live: string; d: string; h: string; m: string; s: string }; // the Mac app countdown
    launchBadge: string;
    launchNote: string; // {was}: the price after the Christmas sale
    updatesAfter: string; // what moving up costs: {upgrade} Individual to Team, {toBusiness} Team to Business, {indBusiness} Individual to Business
    footnote: string;
  };
  savings: { people: string; loomOver: string; oursEver: string; keeps: string; note: string };
  faqTitle: string;
  faqs: { q: string; a: string }[];
  cta: { title: string; body: string; start: string; buy: string }; // body {price}, buy {price}
  footer: {
    tagline: string;
    product: string;
    compare: string;
    company: string;
    features: string;
    pricing: string;
    faq: string;
    roadmap: string;
    blog: string;
    guide: string;
    teamGuide: string;
    support: string;
    loomAlt: string;
    capAlt: string;
    screenStudioAlt: string;
    vidyardAlt: string;
    screencastifyAlt: string;
    allAlts: string;
    about: string;
    privacy: string;
    terms: string;
    imprint: string;
    notAffiliated: string;
    language: string;
  };
  legal: { lastUpdated: string; translationNote: string; privacyTitle: string; termsTitle: string };
};
