import React, { Suspense } from "react";
import { FirefliesLoginView } from "@/components/auth/FirefliesLoginView";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0A0A0C] flex items-center justify-center text-sm text-gray-400">
          Loading Fireflies Login...
        </div>
      }
    >
      <FirefliesLoginView initialMode="demo" />
    </Suspense>
  );
}
