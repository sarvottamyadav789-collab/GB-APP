# GB STUDY

Mobile-first study platform hub built with React, TypeScript, Tailwind CSS, Express, and Firebase Firestore.

## Features
- **Platform Hub**: Fast search, 16:9 promotional banner carousel, In-App fullscreen viewer & Same-Tab mode.
- **500K Scale Architecture**: Express shared RAM cache (`/api/hub-data`, `/api/posts`) with request coalescing, ETag caching, lazy Posts loading, offline IndexedDB persistence, and atomic poll/reaction increments.
- **Admin Control Panel** (`/#admin` or Profile -> Admin Panel): Google-authenticated management for permanent platforms, 16:9 banners, live posts/polls, private comments inbox, and global app settings.
- **PWA Ready**: Web App Manifest, service worker offline caching, and installable home screen / TWA APK support.

## Quick Start
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
npm start
```
