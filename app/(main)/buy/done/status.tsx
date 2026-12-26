"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FocusHead } from "@/components/app/focus";
import { btn } from "@/components/app/ui";

/** Goes back once the payment is there. Until then it looks again every two seconds, for half a minute. */
export function PaidStatus({ paid, back }: { paid: boolean; back: string }) {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const waiting = !paid && tries < 15;

  useEffect(() => {
    if (!paid && !waiting) return;
    const timer = window.setTimeout(
      () => {
        if (paid) return window.location.replace(back);
        router.refresh();
        setTries((n) => n + 1);
      },
      paid ? 1200 : 2000,
    );
    return () => window.clearTimeout(timer);
  }, [paid, waiting, tries, back, router]);

  return (
    <div role="status">
      <FocusHead title={paid ? "Payment received. Thank you!" : "Confirming your payment"}>
        {paid ? "Taking you back to where you were…" : waiting ? "This usually takes a few seconds. Keep this page open." : "This takes longer than usual. It turns on by itself as soon as the payment is confirmed."}
      </FocusHead>
      {!paid && !waiting && (
        <a href={back} className={btn("primary", "lg", "mt-7 w-full")}>
          Go back
        </a>
      )}
    </div>
  );
}
