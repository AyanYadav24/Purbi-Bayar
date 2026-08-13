"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Yatra_One } from "next/font/google";
import { coverUrl, type Song } from "@/data/songs";
import { playTuningSound } from "@/lib/radioStatic";
import { woodPanelBackground, brassKnobBackground } from "@/lib/woodTheme";

const yatraOne = Yatra_One({
  subsets: ["devanagari"],
  weight: "400",
});

// --------------------------------------------------
// Minimal YouTube IFrame API types
// --------------------------------------------------

type YTPlayerStateValue = -1 | 0 | 1 | 2 | 3 | 5;

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  loadVideoById(videoId: string): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
}

interface YTPlayerEvent {
  target: YTPlayer;
  data: YTPlayerStateValue;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (event: YTPlayerEvent) => void;
        onStateChange?: (event: YTPlayerEvent) => void;
      };
    }
  ) => YTPlayer;
  PlayerState: {
    ENDED: 0;
    PLAYING: 1;
    PAUSED: 2;
    BUFFERING: 3;
    CUED: 5;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }

  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise((resolve) => {
    const previousCallback = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      resolve(window.YT!);
    };

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

type MusicPlayerProps = {
  songs: Song[];
  mode: "regular" | "chhath";
};

export default function MusicPlayer({ songs, mode }: MusicPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const isPlayingRef = useRef(false);
  const storageKey = `purbi-bayar-song-${mode}`;

  const [currentIndex, setCurrentIndex] = useState(() => {
    if (typeof window === "undefined") {
      return 0;
    }

    const savedIndex = localStorage.getItem(storageKey);

    if (!savedIndex) {
      return 0;
    }

    const index = Number(savedIndex);

    return index >= 0 && index < songs.length ? index : 0;
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isChangingSong, setIsChangingSong] = useState(false);

  //Handle player visibility based on user interaction
  const [playerVisible, setPlayerVisible] = useState(false);
  useEffect(() => {
  const timer = setTimeout(() => {
    setPlayerVisible(true);
  }, 500);

  return () => clearTimeout(timer);
  }, []);


  const currentSong = songs[currentIndex];

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // --------------------------------------------------
  // Remember selected song
  // --------------------------------------------------

  useEffect(() => {
    localStorage.setItem(
      storageKey,
      String(currentIndex)
    );
  }, [currentIndex, storageKey]);

  // --------------------------------------------------
  // Create the hidden YouTube player once
  // --------------------------------------------------

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    let cancelled = false;

    loadYouTubeApi().then((YT) => {
      if (cancelled) {
        return;
      }

      playerRef.current = new YT.Player(container, {
        videoId: songs[currentIndex].youtubeId,
        playerVars: {
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
        },
        events: {
          onReady: (event) => {
            setDuration(event.target.getDuration());

            if (isPlayingRef.current) {
              event.target.playVideo();
            }
          },
          onStateChange: (event) => {
            if (event.data === YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              setDuration(event.target.getDuration());
            } else if (
              event.data === YT.PlayerState.PAUSED
            ) {
              setIsPlaying(false);
            } else if (
              event.data === YT.PlayerState.ENDED
            ) {
              playTuningSound();
              setIsChangingSong(true);

              setTimeout(() => {
                setCurrentIndex(
                  (prev) => (prev + 1) % songs.length
                );

                setTimeout(() => {
                  setIsChangingSong(false);
                }, 50);
              }, 180);
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --------------------------------------------------
  // Load current song when it changes
  // --------------------------------------------------

  useEffect(() => {
    const player = playerRef.current;

    if (!player) {
      return;
    }

    setCurrentTime(0);
    setDuration(0);

    player.loadVideoById(currentSong.youtubeId);

    if (!isPlayingRef.current) {
      player.pauseVideo();
    }
  }, [currentIndex, currentSong.youtubeId]);

  // --------------------------------------------------
  // Poll playback progress while playing
  // --------------------------------------------------

  useEffect(() => {
    if (!isPlaying) {
      return;
    }

    const interval = setInterval(() => {
      const player = playerRef.current;

      if (!player) {
        return;
      }

      setCurrentTime(player.getCurrentTime());
      setDuration(player.getDuration());
    }, 250);

    return () => clearInterval(interval);
  }, [isPlaying]);

  // --------------------------------------------------
  // Play / Pause
  // --------------------------------------------------

  const togglePlay = useCallback(() => {
    const player = playerRef.current;

    if (!player) {
      return;
    }

    if (isPlaying) {
      player.pauseVideo();
    } else {
      player.playVideo();
    }
  }, [isPlaying]);

  // --------------------------------------------------
  // Change song
  // --------------------------------------------------

  const changeSong = useCallback(
    (getNextIndex: (current: number) => number) => {
      playTuningSound();
      setIsChangingSong(true);

      setTimeout(() => {
        setCurrentIndex((prev) =>
          getNextIndex(prev)
        );

        setTimeout(() => {
          setIsChangingSong(false);
        }, 50);
      }, 180);
    },
    []
  );

  // --------------------------------------------------
  // Next song
  // --------------------------------------------------

  const nextSong = useCallback(() => {
    changeSong(
      (current) => (current + 1) % songs.length
    );
  }, [changeSong]);

  // --------------------------------------------------
  // Previous song
  // --------------------------------------------------

  const previousSong = useCallback(() => {
    changeSong(
      (current) =>
        current === 0
          ? songs.length - 1
          : current - 1
    );
  }, [changeSong]);

  // --------------------------------------------------
  // Keyboard controls
  // --------------------------------------------------

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;

      // Don't interfere with typing/seeking
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA"
      ) {
        return;
      }

      // Space → Play / Pause
      if (event.code === "Space") {
        event.preventDefault();
        togglePlay();
      }

      // Right arrow → Next
      if (event.code === "ArrowRight") {
        event.preventDefault();
        nextSong();
      }

      // Left arrow → Previous
      if (event.code === "ArrowLeft") {
        event.preventDefault();
        previousSong();
      }
    };

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [
    togglePlay,
    nextSong,
    previousSong,
  ]);

  // --------------------------------------------------
  // Seek
  // --------------------------------------------------

  const handleSeek = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const player = playerRef.current;

    if (!player) {
      return;
    }

    const time = Number(event.target.value);

    player.seekTo(time, true);

    setCurrentTime(time);
  };

  // --------------------------------------------------
  // Format time
  // --------------------------------------------------

  const formatTime = (time: number) => {
    if (!Number.isFinite(time)) {
      return "0:00";
    }

    const minutes = Math.floor(time / 60);

    const seconds = Math.floor(time % 60);

    return `${minutes}:${seconds
      .toString()
      .padStart(2, "0")}`;
  };

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <>
      {/* Hidden YouTube player — must stay attached & non-zero size, can't be display:none */}
      <div
        className="pointer-events-none fixed left-0 top-0 h-px w-px overflow-hidden opacity-0"
        aria-hidden="true"
      >
        <div ref={containerRef} />
      </div>

      <div
        className={`
          fixed bottom-7 left-1/2 z-50
          w-[min(92vw,620px)]
          -translate-x-1/2
          transition-all duration-700 ease-out
          ${
            playerVisible
              ? "translate-y-0 opacity-100"
              : "translate-y-4 opacity-0"
          }
        `}
      >
        <div
          className="
            relative
            rounded-[20px]
            border-2 border-[#8a5a26]/70
            p-3
            text-white
            shadow-[0_12px_40px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]
            transition-all
            duration-300
          "
          style={{ backgroundImage: woodPanelBackground }}
        >
          {/* Speaker grille texture */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-3 right-3 w-24 rounded-2xl opacity-[0.18]"
            style={{
              backgroundImage:
                "radial-gradient(circle, #000 1px, transparent 1.2px)",
              backgroundSize: "6px 6px",
            }}
          />

          <div className="relative flex items-center gap-4">

            {/* -------------------------------- */}
            {/* Album artwork */}
            {/* -------------------------------- */}

            <div
              className={`
                relative shrink-0
                transition-all duration-300
                ${
                  isChangingSong
                    ? "scale-90 opacity-0"
                    : "scale-100 opacity-100"
                }
              `}
            >
              <Image
                src={coverUrl(currentSong.youtubeId)}
                alt={currentSong.title}
                width={64}
                height={64}
                className="
                  h-16 w-16
                  rounded-2xl
                  object-cover
                  shadow-md
                "
              />

              <div
                className="
                  pointer-events-none
                  absolute inset-0
                  rounded-2xl
                  ring-2 ring-[#d9a441]/70
                "
              />
            </div>

            {/* -------------------------------- */}
            {/* Song information */}
            {/* -------------------------------- */}

            <div
              className={`
                min-w-0 flex-1
                transition-all duration-300
                ${
                  isChangingSong
                    ? "translate-y-1 opacity-0"
                    : "translate-y-0 opacity-100"
                }
              `}
            >

              {/* Song title + controls */}

              <div className="flex items-center justify-between gap-4">

                {/* Song details */}

                <div className="min-w-0">
                  <p
                    className={`
                      ${yatraOne.className}
                      truncate text-[10px] font-medium tracking-wide
                      text-amber-300/70
                    `}
                  >
                    अब बज रहा है
                  </p>

                  <p className="mt-0.5 truncate text-[16px] font-semibold leading-tight">
                    {currentSong.title}
                  </p>

                  <p className="mt-1 truncate text-[13px] leading-tight text-white/55">
                    {currentSong.artist}
                  </p>
                </div>

                {/* -------------------------------- */}
                {/* Controls */}
                {/* -------------------------------- */}

                <div className="flex shrink-0 items-center gap-3">

                  {/* Previous */}

                  <button
                    onClick={previousSong}
                    aria-label="Previous song"
                    className="
                      flex h-8 w-8
                      cursor-pointer
                      items-center justify-center
                      rounded-full
                      text-[#3a1a05]
                      shadow-[inset_0_1px_2px_rgba(255,255,255,0.6),inset_0_-2px_3px_rgba(0,0,0,0.45),0_2px_5px_rgba(0,0,0,0.5)]
                      transition
                      hover:scale-110
                      active:scale-95
                    "
                    style={{ backgroundImage: brassKnobBackground }}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M6 5h2v14H6V5Zm4 7 9-7v14l-9-7Z" />
                    </svg>
                  </button>

                  {/* Play / Pause */}

                  <button
                    onClick={togglePlay}
                    aria-label={
                      isPlaying
                        ? "Pause"
                        : "Play"
                    }
                    className="
                      flex h-11 w-11
                      cursor-pointer
                      items-center justify-center
                      rounded-full
                      text-[#3a1a05]
                      shadow-[inset_0_2px_3px_rgba(255,255,255,0.65),inset_0_-3px_4px_rgba(0,0,0,0.5),0_3px_8px_rgba(0,0,0,0.55)]
                      transition
                      hover:scale-105
                      active:scale-95
                    "
                    style={{ backgroundImage: brassKnobBackground }}
                  >
                    {isPlaying ? (
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M6 5h4v14H6V5Zm8 0h4v14h-4V5Z" />
                      </svg>
                    ) : (
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M8 5v14l11-7L8 5Z" />
                      </svg>
                    )}
                  </button>

                  {/* Next */}

                  <button
                    onClick={nextSong}
                    aria-label="Next song"
                    className="
                      flex h-8 w-8
                      cursor-pointer
                      items-center justify-center
                      rounded-full
                      text-[#3a1a05]
                      shadow-[inset_0_1px_2px_rgba(255,255,255,0.6),inset_0_-2px_3px_rgba(0,0,0,0.45),0_2px_5px_rgba(0,0,0,0.5)]
                      transition
                      hover:scale-110
                      active:scale-95
                    "
                    style={{ backgroundImage: brassKnobBackground }}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M16 5h2v14h-2V5Zm-1 7-9 7V5l9 7Z" />
                    </svg>
                  </button>

                </div>
              </div>

              {/* -------------------------------- */}
              {/* Progress */}
              {/* -------------------------------- */}

              <div className="mt-2 flex items-center gap-3">

                <div className="relative flex-1">

                  {/* Tuning-dial tick marks */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(90deg, rgba(217,164,65,0.5) 0px, rgba(217,164,65,0.5) 1px, transparent 1px, transparent 8px)",
                    }}
                  />

                  <input
                    type="range"
                    min="0"
                    max={duration || 0}
                    value={currentTime}
                    onChange={handleSeek}
                    aria-label="Song progress"
                    className="
                      relative h-[3px]
                      w-full
                      cursor-pointer
                      appearance-none
                      rounded-full
                      bg-[#1c0e0a]/70
                      accent-[#d9a441]
                    "
                  />
                </div>

                <span
                  className="
                    shrink-0
                    text-right
                    text-[11px]
                    tabular-nums
                    text-white/45
                  "
                >
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>

              </div>

            </div>
          </div>
        </div>
      </div>
    </>
  );
}
