# NODA

**Music, in your own space.**

NODA is a mobile-first music library and player. Its foundation prioritizes playback that works with audio files the listener owns. Imported files stay in the current browser profile in IndexedDB; they are not uploaded to an account or external service.

## Working features

- Import common audio files (MP3, M4A, AAC, WAV, OGG, FLAC and Opus), including drag-and-drop.
- Persistent local library with duplicate-import checks, favorites, search and removal.
- Edit track titles, artists and albums; infer artist names from `Artist - Track` filenames.
- Playback controls: play/pause, previous/next, seeking, volume and a queue panel.
- Shuffle, repeat-all and repeat-one playback modes, saved between visits.
- Sort the library by recently added, oldest, title or artist.
- Persist the selected track, queue, volume, mute setting and recent playback position.
- Attach timed `.lrc` lyrics to a track, highlight the current line and adjust sync in 250 ms steps.
- Browser media-session controls where supported by the device/browser.
- Installable PWA shell with cached app resources for offline opening after the first successful load.
- Responsive desktop, tablet and mobile layouts.

## Publish the web app

In the repository settings, open **Pages** and set **Build and deployment → Source** to **GitHub Actions**. The `.github/workflows/pages.yml` workflow then builds the Vite app and publishes the `dist` output. The project URL is:

`https://mm2ultimatehub-rgb.github.io/Noda/`

After the first deployment, install NODA from the browser's **Install app** / **Add to Home Screen** command. Imported audio stays in that browser profile; it is not synced between devices.

## Run locally

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm run typecheck
npm test
npm run build
```

GitHub Actions runs all three checks on pushes to `main` and pull requests.

## Storage and playback notes

NODA's imported audio and track metadata are stored in the current browser profile. Clearing site data, switching browsers or using a different device can remove or hide that library. Playback position and queue preferences are stored locally. The offline shell does not make a newly visited website available offline until its first successful load, and browser background playback varies by platform.

NODA does not treat search metadata or short previews as full-length streams. Online discovery and streaming will only be connected to providers whose APIs and playback terms support the intended use. Cloud accounts and cross-device sync are not enabled in this release.

## Next development stages

1. Cover art and playlist management.
2. Broader lyrics matching and easier LRC association.
3. Verified, terms-compliant online music discovery and playback providers.
4. Optional account and sync support with explicit privacy and security rules.

## Tech stack

React, TypeScript, Vite, IndexedDB, browser Media Session API and a lightweight service worker. No playback API key is required for the local library.
