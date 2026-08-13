"use client";

import { Yatra_One } from "next/font/google";
import { woodPanelBackground } from "@/lib/woodTheme";

const yatraOne = Yatra_One({
  subsets: ["devanagari"],
  weight: "400",
});

type StationLabelProps = {
  isChhath: boolean;
};

export default function StationLabel({ isChhath }: StationLabelProps) {
  return (
    <div
      className="
        fixed left-5 top-5 z-50
        inline-flex items-center gap-2.5
        rounded-full
        border-2 border-[#8a5a26]/70
        px-4 py-2
        text-white
        shadow-[0_12px_40px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]
      "
      style={{ backgroundImage: woodPanelBackground }}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
      </span>

      <div className="leading-tight">
        <p className={`${yatraOne.className} text-[14px] font-bold`}>
          पुरबी बयार
        </p>

        <p className="text-[10px] font-medium tracking-wide text-amber-200/60">
          91.2 FM · {isChhath ? "छठ पूजा विशेष" : "चटपटे गीत"}
        </p>
      </div>
    </div>
  );
}
