"use client";

import React, { useEffect, useState } from "react";
import HomeDashboardPage from "@/app/home/page";
import { V2Cockpit } from "@/components/V2Cockpit";

export default function RootEntryPage() {
  const [showCockpit, setShowCockpit] = useState(false);

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("booking") || sp.get("new") === "1") {
        setShowCockpit(true);
      }
    } catch {
      // default to Home Dashboard
    }
  }, []);

  if (showCockpit) {
    return <V2Cockpit />;
  }

  return <HomeDashboardPage />;
}
