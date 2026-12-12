import React, { Suspense } from "react";
import { MeetingNotepad } from "@/components/notepad/MeetingNotepad";

export default async function MeetingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">
          Loading Meeting Notepad...
        </div>
      }
    >
      <MeetingNotepad meetingId={Number.isFinite(numericId) ? numericId : 0} />
    </Suspense>
  );
}
