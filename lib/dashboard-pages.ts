// Names of the dashboard pages. Both the pages and their loading screens use these, so the real
// title shows instantly while the rest loads.
export const pages = {
  library: { title: "Library" },
  recent: { title: "Recent" },
  watchLater: { title: "Watch later" },
  offline: { title: "On this device" },
  team: { title: "Team" },
} as const;

export type DashboardPage = keyof typeof pages;
