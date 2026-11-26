import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import AppLayout from "@/components/AppLayout";
import Deadlines from "@/pages/Deadlines";
import Home from "@/pages/Home";

// Day 1 test harness: its own chunk, not linked in the nav.
const DevLab = lazy(() => import("@/pages/DevLab"));

export default function App() {
  return (
    <TooltipProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/deadlines" element={<Deadlines />} />
          </Route>
          <Route
            path="/dev"
            element={
              <Suspense fallback={<p className="p-6 text-sm">Loading Dev Lab…</p>}>
                <DevLab />
              </Suspense>
            }
          />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  );
}
