import { Suspense } from "react";
import { connection } from "next/server";
import { waitForSource } from "@/lib/source-progress";
import type { SourceKey } from "@/components/loading/sources";
import ProgressBoard, { SourceRow } from "@/components/loading/ProgressBoard";

/**
 * While a page loads: one line per data source in its own colour, full when that source has answered,
 * and above them how many sources are in. Goes in PageLoading (`progress`), so it disappears with the loading screen.
 * The page itself must wrap its calls in `track(...)` from lib/source-progress.ts, for the same sources as listed here.
 */
export default function SourceProgress({ sources, message }: { sources: SourceKey[]; message: string }) {
  return (
    <ProgressBoard total={sources.length} message={message}>
      {sources.map((key) => (
        <Suspense key={key} fallback={<SourceRow source={key} state="running" />}>
          <SourceDone source={key} />
        </Suspense>
      ))}
    </ProgressBoard>
  );
}

async function SourceDone({ source }: { source: SourceKey }) {
  await connection();
  const { state, ms } = await waitForSource(source);
  return <SourceRow source={source} state={state} ms={ms} />;
}