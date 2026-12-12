import React, { Suspense } from "react";
import { FirefliesHome } from "@/components/home/FirefliesHome";

export default function HomeWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">
          Loading Fireflies Workspace...
        </div>
      }
    >
      <FirefliesHome />
    </Suspense>
  );
}
