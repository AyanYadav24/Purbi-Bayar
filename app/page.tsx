"use client";

import { useEffect, useState } from "react";
import MusicPlayer from "@/components/MusicPlayer";
import ModeToggle from "@/components/ModeToggle";
import StationLabel from "@/components/StationLabel";
import { songs } from "@/data/songs";
import { chhathSongs } from "@/data/chhathSongs";

const PARALLAX_MAX_PX = 14;

export default function Home() {
  const [loaded, setLoaded] = useState(false);
  const [isChhath, setIsChhath] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoaded(true);
    }, 100);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      const x =
        (event.clientX / window.innerWidth - 0.5) * 2 * PARALLAX_MAX_PX;
      const y =
        (event.clientY / window.innerHeight - 0.5) * 2 * PARALLAX_MAX_PX;

      setParallax({ x, y });
    };

    window.addEventListener("pointermove", handlePointerMove);

    return () =>
      window.removeEventListener("pointermove", handlePointerMove);
  }, []);

  return (
    <main
      className={`
        relative min-h-screen overflow-hidden
        bg-black
        transition-opacity duration-1000
        ${loaded ? "opacity-100" : "opacity-0"}
      `}
    >
      {/* Background */}
      <div
        className="fixed inset-0 transition-transform duration-300 ease-out"
        style={{
          transform: `scale(1.08) translate3d(${parallax.x}px, ${parallax.y}px, 0)`,
        }}
      >
        {/* Desktop */}
        <div
          className="
            absolute inset-0
            hidden md:block
            bg-cover
            bg-center
            transition-opacity duration-700
          "
          style={{
            backgroundImage: `url('${
              isChhath ? "/chhath-puja-desktop.png" : "/background.png"
            }')`,
          }}
        />

        {/* Mobile */}
        <div
          className="
            absolute inset-0
            md:hidden
            bg-cover
            bg-center
            transition-opacity duration-700
          "
          style={{
            backgroundImage: `url('${
              isChhath ? "/chhath-puja-mobile.png" : "/background-mobile.png"
            }')`,
          }}
        />
      </div>

      {/* Warm broadcast color grade */}
      <div
        className="
          pointer-events-none
          fixed inset-0
          z-10
          mix-blend-multiply
        "
        style={{
          background:
            "linear-gradient(180deg, rgba(255,170,70,0.12), rgba(20,8,4,0.4))",
        }}
      />

      {/* Vignette */}
      <div
        className="
          pointer-events-none
          fixed inset-0
          z-10
        "
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,0.65) 100%)",
        }}
      />

      {/* Film grain */}
      <div
        className="
          pointer-events-none
          fixed inset-0
          z-10
          opacity-[0.22]
        "
      >
        <div className="grain" />
      </div>

      {/* Station identity */}
      <StationLabel isChhath={isChhath} />

      {/* Mode toggle */}
      <ModeToggle isChhath={isChhath} onChange={setIsChhath} />

      {/* Music player */}
      <MusicPlayer
        key={isChhath ? "chhath" : "regular"}
        songs={isChhath ? chhathSongs : songs}
        mode={isChhath ? "chhath" : "regular"}
      />
    </main>
  );
}