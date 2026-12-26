import { Page } from "@/components/app/page";
import { VideoGridSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <Page busy>
      <VideoGridSkeleton count={4} />
    </Page>
  );
}
