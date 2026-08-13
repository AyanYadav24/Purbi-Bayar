"use client";

import { Yatra_One } from "next/font/google";
import { playTuningSound } from "@/lib/radioStatic";
import { woodPanelBackground } from "@/lib/woodTheme";

const yatraOne = Yatra_One({
  subsets: ["devanagari"],
  weight: "400",
});

type ModeToggleProps = {
  isChhath: boolean;
  onChange: (isChhath: boolean) => void;
};

export default function ModeToggle({ isChhath, onChange }: ModeToggleProps) {
  const handleChange = (value: boolean) => {
    if (value === isChhath) {
      return;
    }

    playTuningSound();
    onChange(value);
  };

  return (
    <div
      className={`
        ${yatraOne.className}
        fixed right-5 top-5 z-50
        inline-flex items-center
        rounded-full
        border-2 border-[#8a5a26]/70
        p-1
        text-white
        shadow-[0_12px_40px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]
      `}
      style={{ backgroundImage: woodPanelBackground }}
    >
      {/* Sliding highlight */}
      <div
        aria-hidden="true"
        className={`
          absolute inset-y-1 left-1
          w-[76px]
          rounded-full
          bg-gradient-to-b from-amber-300 to-yellow-600
          shadow-[0_2px_8px_rgba(0,0,0,0.35)]
          transition-transform duration-300
          ease-[cubic-bezier(0.34,1.56,0.64,1)]
          ${isChhath ? "translate-x-[76px]" : "translate-x-0"}
        `}
      />

      <button
        onClick={() => handleChange(false)}
        aria-pressed={!isChhath}
        className={`
          relative z-10
          w-[76px]
          cursor-pointer
          rounded-full
          py-1.5
          text-[15px] font-bold tracking-wide
          transition-colors duration-300
          active:scale-95
          ${isChhath ? "text-amber-200/55 hover:text-amber-100" : "text-[#3a1a05]"}
        `}
      >
        चटपटे
      </button>

      <button
        onClick={() => handleChange(true)}
        aria-pressed={isChhath}
        className={`
          relative z-10
          w-[76px]
          cursor-pointer
          rounded-full
          py-1.5
          text-[15px] font-bold tracking-wide
          transition-colors duration-300
          active:scale-95
          ${isChhath ? "text-[#3a1a05]" : "text-amber-200/55 hover:text-amber-100"}
        `}
      >
        छठ
      </button>
    </div>
  );
}
