const fs = require('fs');
const ytSearch = require('yt-search');

const tracksFile = 'tracks.json';
const tracks = JSON.parse(fs.readFileSync(tracksFile, 'utf8'));

async function updateTracks() {
  console.log('Starting track ID replacements...');
  let updatedCount = 0;
  
  for (let track of tracks) {
    try {
      const query = `${track.title} ${track.artist} lyrical audio hindi -official`;
      console.log(`Searching for: ${query}`);
      const r = await ytSearch(query);
      const videos = r.videos;
      if (videos.length > 0) {
        // Find a video that is ideally not from a major label channel if possible, or just the first result
        track.id = videos[0].videoId;
        console.log(` -> Found: ${videos[0].title} (${videos[0].videoId})`);
        updatedCount++;
      }
    } catch (e) {
      console.error(`Error searching for ${track.title}:`, e.message);
    }
    // Small delay to prevent rate limits
    await new Promise(res => setTimeout(res, 500));
  }
  
  fs.writeFileSync(tracksFile, JSON.stringify(tracks, null, 2));
  console.log(`Successfully updated ${updatedCount} tracks!`);
}

updateTracks();
