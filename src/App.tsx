import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import AppLayout from "@/components/AppLayout";
import Deadlines from "@/pages/Deadlines";
import Home from "@/pages/Home";
import HowItWorks from "@/pages/HowItWorks";
import NotFound from "@/pages/NotFound";
import Settings from "@/pages/Settings";

// Day 1 test harness: DEV builds only (its Route B redacts but has no consent dialog), own chunk, not in the nav.
const DevLab = import.meta.env.DEV ? lazy(() => import("@/pages/DevLab")) : null;

export default function App() {
  return (
    <TooltipProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/deadlines" element={<Deadlines />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          {DevLab && (
            <Route
              path="/dev"
              element={
                <Suspense fallback={<p className="p-6 text-sm">Loading Dev Lab…</p>}>
                  <DevLab />
                </Suspense>
              }
            />
          )}
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  );
}
