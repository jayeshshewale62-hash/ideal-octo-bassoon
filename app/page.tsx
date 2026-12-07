import Experience from "@/components/Experience";
import { isDemoMode } from "@/lib/config";
import { buildDemoSnapshot } from "@/lib/demo";
import { getLiveSnapshot } from "@/lib/state";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Page() {
  const demo = isDemoMode();
  const snapshot = demo ? buildDemoSnapshot(Date.now()) : await getLiveSnapshot();
  return <Experience initial={snapshot} demo={demo} />;
}
