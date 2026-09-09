"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { queryClient } from "@/lib/query/client";

// Uses the shared module-level queryClient (same as production) so the
// invalidateQueries calls inside the hooks hit the cache the pages read from.
// Toaster is mounted here (production mounts it in the root layout).
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster position="top-right" />
    </QueryClientProvider>
  );
}
