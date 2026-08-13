import songsJson from "./songs.json";

export type Song = {
  title: string;
  artist: string;
  youtubeId: string;
};

export const songs: Song[] = songsJson;

export function coverUrl(youtubeId: string) {
  return `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
}
