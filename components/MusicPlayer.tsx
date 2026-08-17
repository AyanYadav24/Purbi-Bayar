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

interface YTPlayerErrorEvent {
  target: YTPlayer;
  data: number;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      width?: number;
      height?: number;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (event: YTPlayerEvent) => void;
        onStateChange?: (event: YTPlayerEvent) => void;
        onError?: (event: YTPlayerErrorEvent) => void;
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

function playbackNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : 0;
}

function hasPlayerApi(value: unknown): value is YTPlayer {
  if (!value || typeof value !== "object") {
    return false;
  }

  const player = value as Partial<YTPlayer>;
  return (
    typeof player.playVideo === "function" &&
    typeof player.pauseVideo === "function" &&
    typeof player.loadVideoById === "function" &&
    typeof player.seekTo === "function" &&
    typeof player.getCurrentTime === "function" &&
    typeof player.getDuration === "function"
  );
}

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
};

export default function MusicPlayer({ songs }: MusicPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const isPlayingRef = useRef(false);
  const playRequestedRef = useRef(false);
  const songCountRef = useRef(songs.length);
  const currentSongRef = useRef<Song | null>(songs[0] ?? null);
  const loadingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A new random song each time this mounts — on first load and on every
  // mode switch (MusicPlayer remounts via `key` when the mode changes).
  const [currentIndex, setCurrentIndex] = useState(() =>
    Math.floor(Math.random() * songs.length)
  );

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


  // Guard against the live song list shrinking (e.g. an admin removes a
  // song) while currentIndex still points past the new end.
  useEffect(() => {
    if (currentIndex >= songs.length) {
      setCurrentIndex(0);
    }
  }, [songs.length, currentIndex]);

  const currentSong = songs[currentIndex] ?? songs[0];

  useEffect(() => {
    songCountRef.current = songs.length;
    currentSongRef.current = currentSong ?? null;
  }, [songs.length, currentSong]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const clearLoadingTimeout = useCallback(() => {
    if (loadingTimeoutRef.current) {
      clearTimeout(loadingTimeoutRef.current);
      loadingTimeoutRef.current = null;
    }
  }, []);

  const skipUnavailableSong = useCallback(() => {
    clearLoadingTimeout();
    playTuningSound();
    setIsChangingSong(true);

    setTimeout(() => {
      setCurrentIndex((previous) => {
        const count = songCountRef.current;
        return count > 0 ? (previous + 1) % count : 0;
      });
      setIsChangingSong(false);
    }, 180);
  }, [clearLoadingTimeout]);

  const startLoadingTimeout = useCallback(() => {
    clearLoadingTimeout();

    loadingTimeoutRef.current = setTimeout(() => {
      // Restricted embeds can buffer indefinitely without emitting an error.
      if (isPlayingRef.current) {
        skipUnavailableSong();
      }
    }, 15_000);
  }, [clearLoadingTimeout, skipUnavailableSong]);

  // --------------------------------------------------
  // Create the embedded YouTube player once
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

      new YT.Player(container, {
        videoId: currentSongRef.current?.youtubeId ?? "",
        width: 200,
        height: 200,
        playerVars: {
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
        },
        events: {
          onReady: (event) => {
            // The constructor returns before the IFrame API has attached its
            // command methods. Keep the ref empty until this callback.
            if (!hasPlayerApi(event.target)) {
              return;
            }

            playerRef.current = event.target;
            setDuration(playbackNumber(event.target.getDuration()));

            const latestSong = currentSongRef.current;
            if (latestSong) {
              event.target.loadVideoById(latestSong.youtubeId);
            }

            if (playRequestedRef.current || isPlayingRef.current) {
              event.target.playVideo();
            }
          },
          onStateChange: (event) => {
            if (!hasPlayerApi(event.target)) {
              return;
            }

            if (event.data === YT.PlayerState.PLAYING) {
              clearLoadingTimeout();
              playRequestedRef.current = true;
              setIsPlaying(true);
              setDuration(playbackNumber(event.target.getDuration()));
            } else if (event.data === YT.PlayerState.BUFFERING) {
              startLoadingTimeout();
            } else if (
              event.data === YT.PlayerState.PAUSED
            ) {
              clearLoadingTimeout();
              playRequestedRef.current = false;
              setIsPlaying(false);
            } else if (
              event.data === YT.PlayerState.ENDED
            ) {
              skipUnavailableSong();
            }
          },
          onError: () => skipUnavailableSong(),
        },
      });
    });

    return () => {
      cancelled = true;
      playerRef.current = null;
      clearLoadingTimeout();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearLoadingTimeout, skipUnavailableSong, startLoadingTimeout]);

  // --------------------------------------------------
  // Load current song when it changes
  // --------------------------------------------------

  useEffect(() => {
    const player = playerRef.current;

    if (!hasPlayerApi(player)) {
      return;
    }

    setCurrentTime(0);
    setDuration(0);
    clearLoadingTimeout();

    player.loadVideoById(currentSong.youtubeId);

    if (!isPlayingRef.current) {
      player.pauseVideo();
    }
  }, [currentIndex, currentSong.youtubeId, clearLoadingTimeout]);

  // --------------------------------------------------
  // Poll playback progress while playing
  // --------------------------------------------------

  useEffect(() => {
    if (!isPlaying) {
      return;
    }

    const interval = setInterval(() => {
      const player = playerRef.current;

      if (!hasPlayerApi(player)) {
        return;
      }

      setCurrentTime(playbackNumber(player.getCurrentTime()));
      setDuration(playbackNumber(player.getDuration()));
    }, 250);

    return () => clearInterval(interval);
  }, [isPlaying]);

  // --------------------------------------------------
  // Play / Pause
  // --------------------------------------------------

  const togglePlay = useCallback(() => {
    const player = playerRef.current;

    if (!hasPlayerApi(player)) {
      // Remember an early click and start playback as soon as YouTube is
      // ready, rather than attempting to call methods on its placeholder.
      playRequestedRef.current = true;
      isPlayingRef.current = true;
      setIsPlaying(true);
      return;
    }

    if (isPlaying) {
      playRequestedRef.current = false;
      player.pauseVideo();
    } else {
      playRequestedRef.current = true;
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

    if (!hasPlayerApi(player)) {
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

  const progressDuration = playbackNumber(duration);
  const progressTime = Math.min(
    playbackNumber(currentTime),
    progressDuration
  );

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <>
      {/* Hidden YouTube player — must stay attached & non-zero size, can't be display:none */}
      <div
        className="pointer-events-none fixed -left-[220px] top-0 h-[200px] w-[200px] overflow-hidden"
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
                    max={progressDuration}
                    value={progressTime}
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
                  {formatTime(progressTime)} / {formatTime(progressDuration)}
                </span>

              </div>

            </div>
          </div>
        </div>
      </div>
    </>
  );
}
