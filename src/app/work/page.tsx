"use client";

import React from "react";
import ReactDOM from "react-dom";
import WorkSection from "@/components/work/WorkSection";
import { PROJECTS } from "@/components/work/Projects";

export default function WorkPage() {
  // The covers are CSS backgrounds, which the browser only discovers late: preload the first one (the LCP image).
  const { imageDesktop, imageMobile } = PROJECTS[0];
  if (imageDesktop) ReactDOM.preload(imageDesktop, { as: "image", fetchPriority: "high", media: "(min-width: 1009px)" });
  if (imageMobile) ReactDOM.preload(imageMobile, { as: "image", fetchPriority: "high", media: "(max-width: 1008px)" });

  return (
    <div className="fixed inset-0 grid grid-cols-1 min-[1009px]:grid-cols-[41%_1fr] min-[1009px]:gap-[10px] min-[1009px]:p-[10px]">
      {/* left half (desktop): the red IDEAS panel is drawn here by <IdeasPanel /> (inside WorkSection) – this cell only
          reserves the space and tells the panels where it is */}
      <div className="work-left hidden min-[1009px]:block h-full min-h-0 rounded-[16px]" aria-hidden />
      <div className="h-full min-h-0 relative">
        <WorkSection leftPanelWidth="41%" />
      </div>
    </div>
  );
}
