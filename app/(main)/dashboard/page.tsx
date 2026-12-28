import type { Metadata } from "next";
import { Suspense } from "react";
import { SharedRow } from "@/components/shared-with-me";
import { pages } from "@/lib/dashboard-pages";
import { sharedWithMe } from "@/lib/shared-folders";
import { Library } from "./library";

export const metadata: Metadata = { title: pages.library.title, robots: { index: false } };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <>
      <Suspense>
        <SharedOnPhones />
      </Suspense>
      <Library params={await searchParams} />
    </>
  );
}

const SharedOnPhones = async () => <SharedRow count={(await sharedWithMe()).length} />;
