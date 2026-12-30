# NODA

**Music, in your own space.**

NODA is a mobile-first music library and player. The first foundation release focuses on playback that works with files the listener owns: imported audio is stored in the browser's IndexedDB, so it remains available after a refresh and does not get uploaded to a server.

## Current foundation

- Import common audio files (MP3, M4A, AAC, WAV, OGG, FLAC and Opus).
- Persist imported audio in IndexedDB.
- Play, pause, seek, skip tracks and control volume.
- Search the local library and manage favorites.
- Keep a playback queue and remove tracks from the library.
- Responsive layout and installable-app manifest.

## Run locally

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm run typecheck
npm run build
```

## Product and playback principles

NODA does not pretend that metadata results or short previews are full-length streams. Online discovery and streaming will only be connected to sources whose APIs and playback terms allow the intended use. Local files are stored in the current browser profile; clearing site data or changing browsers/devices can remove that local library. Cloud sync is not enabled in this foundation release.

## Roadmap

1. Add reliable, terms-compliant online catalog providers.
2. Add timed lyrics (LRC), lyric offset controls and background playback/PWA behavior where supported by the browser.
3. Add playlists, queue persistence, richer metadata and cover art.
4. Add optional account and sync support with explicit privacy and security rules.

## Tech stack

React, TypeScript, Vite, Lucide icons and IndexedDB. No playback API key is required for the local library.
