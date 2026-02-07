"use client";

import { useEffect } from "react";

export function JobScheduler() {
  useEffect(() => {
    const run = async () => {
      await fetch("/api/jobs/recalculate-sla", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }).catch(() => undefined);
    };

    void run();
    const timer = window.setInterval(run, 2 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  return null;
}
