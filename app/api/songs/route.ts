import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import type { Song } from "@/data/songs";
import { extractYoutubeId, fetchYoutubeOEmbed } from "@/lib/youtube";

type Mode = "regular" | "chhath";

function isValidMode(value: unknown): value is Mode {
  return value === "regular" || value === "chhath";
}

function filePathFor(mode: Mode): string {
  // Written as literal, statically-scoped paths (rather than indexing an
  // object by a dynamic key) so bundlers can trace exactly these two files
  // instead of the whole project.
  if (mode === "regular") {
    return path.join(process.cwd(), "data", "songs.json");
  }

  return path.join(process.cwd(), "data", "chhathSongs.json");
}

async function readList(mode: Mode): Promise<Song[]> {
  const raw = await fs.readFile(filePathFor(mode), "utf-8");
  return JSON.parse(raw);
}

async function writeList(mode: Mode, songs: Song[]): Promise<void> {
  await fs.writeFile(
    filePathFor(mode),
    JSON.stringify(songs, null, 2) + "\n",
    "utf-8"
  );
}

function checkPassword(password: unknown): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  return (
    typeof expected === "string" &&
    expected.length > 0 &&
    password === expected
  );
}

export async function GET() {
  const [regular, chhath] = await Promise.all([
    readList("regular"),
    readList("chhath"),
  ]);

  return NextResponse.json({ regular, chhath });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);

  if (
    !body ||
    !isValidMode(body.mode) ||
    typeof body.youtubeUrl !== "string"
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (!checkPassword(body.password)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const videoId = extractYoutubeId(body.youtubeUrl);

  if (!videoId) {
    return NextResponse.json(
      { error: "Could not parse a YouTube video ID from that link" },
      { status: 400 }
    );
  }

  const list = await readList(body.mode);

  if (list.some((song) => song.youtubeId === videoId)) {
    return NextResponse.json(
      { error: "That song is already in the list" },
      { status: 409 }
    );
  }

  const meta = await fetchYoutubeOEmbed(videoId);

  if (!meta) {
    return NextResponse.json(
      { error: "Could not fetch video details from YouTube" },
      { status: 502 }
    );
  }

  const newSong: Song = {
    title: meta.title || "Untitled",
    artist: meta.author || "Unknown",
    youtubeId: videoId,
  };

  const updated = [...list, newSong];
  await writeList(body.mode, updated);

  return NextResponse.json({ song: newSong, list: updated });
}

export async function DELETE(request: NextRequest) {
  const body = await request.json().catch(() => null);

  if (
    !body ||
    !isValidMode(body.mode) ||
    typeof body.youtubeId !== "string"
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (!checkPassword(body.password)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const list = await readList(body.mode);
  const updated = list.filter((song) => song.youtubeId !== body.youtubeId);

  await writeList(body.mode, updated);

  return NextResponse.json({ list: updated });
}
