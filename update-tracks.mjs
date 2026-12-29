import fs from "node:fs";

const API_KEY = process.env.YOUTUBE_API_KEY;
if (!API_KEY) {
  console.error("Manca YOUTUBE_API_KEY nei Secrets!");
  process.exit(1);
}

const MAX_PER_GENRE = 15;

const BLOCKLIST = [
  "- topic", "official audio", "audio ufficiale", "audio only",
  "lyric", "lyrics", "testo", "visualizer", "karaoke",
  "sped up", "slowed", "reaction", "cover", "teaser",
  "trailer", "live", "remix", "shorts"
];

const GENRE_QUERIES = {
  "novita":    "music hits 2026 official video",
  "pop-it":    "pop italiano 2026 official video",
  "pop-int":   "pop music official music video",
  "rap-urban": "hip hop rap official music video",
  "indie":     "indie alternative official music video",
  "rock":      "rock official music video",
  "dance":     "dance edm official music video",
  "latina":    "reggaeton latin hits official video",
  "chill":     "acoustic ballad official video",
  "80s90s":    "80s 90s hits official video",
  "2000s":     "2000s hits official video"
};

function isCleanVideo(title, channel) {
  const text = `${title} ${channel}`.toLowerCase();
  return !BLOCKLIST.some(word => text.includes(word));
}

function cleanTitle(title) {
  return title
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\(Official.*?\)|\[Official.*?\]/gi, "")
    .trim();
}

async function run() {
  const genres = {};

  for (const [genreId, queryText] of Object.entries(GENRE_QUERIES)) {
    const query = encodeURIComponent(queryText);
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&videoCategoryId=10&maxResults=35&q=${query}&key=${API_KEY}`;

    try {
      const res = await fetch(url);
      const data = await res.json();
      const list = [];
      const seen = new Set();

      for (const item of data.items || []) {
        const videoId = item.id?.videoId;
        const title = item.snippet?.title || "";
        const channel = item.snippet?.channelTitle || "";
        const year = (item.snippet?.publishedAt || "").slice(0, 4) || "LIVE";

        if (videoId && !seen.has(videoId) && isCleanVideo(title, channel) && list.length < MAX_PER_GENRE) {
          seen.add(videoId);
          list.push({
            id: videoId,
            title: cleanTitle(title),
            artist: channel.replace(/VEVO$/i, "").replace(/- Topic$/i, "").trim(),
            year
          });
        }
      }

      genres[genreId] = list;
      console.log(`✅ ${genreId}: ${list.length} videoclip salvati`);
    } catch (err) {
      console.error(`❌ Errore su ${genreId}:`, err.message);
      genres[genreId] = [];
    }
  }

  const output = {
    updatedAt: new Date().toISOString(),
    genres
  };

  fs.writeFileSync("tracks.json", JSON.stringify(output, null, 2), "utf8");
  console.log("🎉 File tracks.json aggiornato!");
}

run();
