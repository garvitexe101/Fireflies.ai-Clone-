import React, { Suspense } from "react";
import { MeetingsLibrary } from "@/components/meetings/MeetingsLibrary";

export default function MeetingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">
          Loading Fireflies Meetings...
        </div>
      }
    >
      <MeetingsLibrary />
    </Suspense>
  );
}
