"use client";

import { useEffect, useState } from "react";
import type { Song } from "@/data/songs";

type Mode = "regular" | "chhath";

const MODE_LABELS: Record<Mode, string> = {
  regular: "Chatpate (Regular)",
  chhath: "Chhath",
};

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<Mode>("regular");
  const [lists, setLists] = useState<Record<Mode, Song[]>>({
    regular: [],
    chhath: [],
  });
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<
    { type: "error" | "success"; text: string } | null
  >(null);

  useEffect(() => {
    const saved = sessionStorage.getItem("purbi-bayar-admin-password");

    if (saved) {
      setPassword(saved);
    }
  }, []);

  useEffect(() => {
    if (password) {
      sessionStorage.setItem("purbi-bayar-admin-password", password);
    }
  }, [password]);

  useEffect(() => {
    fetch("/api/songs")
      .then((res) => res.json())
      .then((data) => {
        setLists({ regular: data.regular, chhath: data.chhath });
      })
      .finally(() => setIsLoading(false));
  }, []);

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);

    if (!youtubeUrl.trim()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, youtubeUrl, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage({
          type: "error",
          text: data.error || "Something went wrong",
        });
        return;
      }

      setLists((prev) => ({ ...prev, [mode]: data.list }));
      setYoutubeUrl("");
      setMessage({ type: "success", text: `Added "${data.song.title}"` });
    } catch {
      setMessage({ type: "error", text: "Network error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (youtubeId: string) => {
    setMessage(null);

    try {
      const response = await fetch("/api/songs", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, youtubeId, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage({
          type: "error",
          text: data.error || "Something went wrong",
        });
        return;
      }

      setLists((prev) => ({ ...prev, [mode]: data.list }));
    } catch {
      setMessage({ type: "error", text: "Network error" });
    }
  };

  return (
    <main className="min-h-screen bg-[#120a06] px-4 py-10 text-white">
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-bold">Purbi Bayar Admin</h1>
        <p className="mt-1 text-sm text-white/50">
          Paste a YouTube link, pick a list, and add it. Title/artist are
          pulled from YouTube automatically.
        </p>

        <div className="mt-6">
          <label className="block text-xs font-medium text-white/60">
            Admin password
          </label>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter admin password"
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-amber-400/60"
          />
        </div>

        <div className="mt-4 flex gap-2">
          {(["regular", "chhath"] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition ${
                mode === m
                  ? "bg-amber-400 text-black"
                  : "bg-white/10 text-white/60 hover:bg-white/15"
              }`}
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>

        <form onSubmit={handleAdd} className="mt-4 flex gap-2">
          <input
            type="text"
            value={youtubeUrl}
            onChange={(event) => setYoutubeUrl(event.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-amber-400/60"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="cursor-pointer rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? "Adding…" : "Add"}
          </button>
        </form>

        {message && (
          <p
            className={`mt-3 text-sm ${
              message.type === "error" ? "text-red-400" : "text-emerald-400"
            }`}
          >
            {message.text}
          </p>
        )}

        <div className="mt-8">
          <h2 className="text-sm font-semibold text-white/70">
            {MODE_LABELS[mode]} — {lists[mode].length} songs
          </h2>

          {isLoading ? (
            <p className="mt-2 text-sm text-white/40">Loading…</p>
          ) : (
            <ul className="mt-2 divide-y divide-white/10">
              {lists[mode].map((song) => (
                <li
                  key={song.youtubeId}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {song.title}
                    </p>
                    <p className="truncate text-xs text-white/45">
                      {song.artist}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDelete(song.youtubeId)}
                    className="cursor-pointer shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs text-white/60 transition hover:bg-red-500/20 hover:text-red-300"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
