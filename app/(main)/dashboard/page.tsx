import type { Metadata } from "next";
import { pages } from "@/lib/dashboard-pages";
import { Library } from "./library";

export const metadata: Metadata = { title: pages.library.title, robots: { index: false } };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return <Library params={await searchParams} />;
}
