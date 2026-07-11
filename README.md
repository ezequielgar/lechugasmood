# LechugasMood

**Turn your second monitor into a living extension of whatever you're watching or playing.**

LechugasMood is a Windows desktop app that periodically looks at your main monitor, understands the *mood* of the scene using an AI vision model, and plays a matching ambient video on your secondary monitor. Playing a snowy chapter of God of War? Your second screen fades into a quiet snow-covered forest. Driving through a neon city at night? You get rainy cyberpunk streets. No documentaries, no gameplay videos — just atmosphere.

## How it works

```
┌──────────────────┐      ┌─────────────────┐      ┌──────────────────┐
│  Main monitor    │      │  Vision model   │      │  Second monitor  │
│  (game / movie)  │─────▶│  "snowy forest, │─────▶│  YouTube ambient │
│  screenshot      │      │   night, calm"  │      │  scenery video   │
└──────────────────┘      └─────────────────┘      └──────────────────┘
        every N minutes (you choose — default 5)
```

1. On a configurable interval (default **5 minutes**), the app captures a downscaled screenshot of the monitor you selected.
2. Claude (Anthropic's vision model) describes the *ambience* of the scene — not the objects, the mood — and produces a YouTube search query biased toward scenery/ambience content.
3. If the mood actually changed since the last check, the app searches YouTube and plays the best matching ambient video fullscreen on your target monitor. If nothing changed, it does nothing — no flicker, no wasted API calls.

## Features

- 🖥️ **Monitor picker** — choose which monitor to watch and which one plays the ambience.
- ⏱️ **Configurable interval** — 1 to 30 minutes from the overlay. Longer intervals = lower cost.
- 🎛️ **Always-on-top overlay** — pause/resume, force a capture right now, mute the player, see the last detected mood.
- 🧠 **Mood change detection** — the video only switches when the ambience genuinely changes.
- 🔑 **Bring your own keys** — the app ships with *no* API keys. You plug in your own Anthropic and YouTube keys on first run; they are stored locally on your machine and never leave it (except to call the respective APIs).
- 💸 **Cost-conscious by design** — screenshots are downscaled before analysis and cached moods skip redundant calls. A 2-hour session at the default interval typically costs a few cents.

## Requirements

- Windows 10/11 with two (or more) monitors
- [Node.js](https://nodejs.org/) 20+ (to run from source)
- An **Anthropic API key** and a **YouTube Data API v3 key** (see below)

## Getting your API keys

**Anthropic (scene analysis):**

1. Create an account at [console.anthropic.com](https://console.anthropic.com/).
2. Add a small amount of credit (a few dollars lasts a very long time at the default interval).
3. Go to *API Keys* → *Create Key* and copy it.

**YouTube Data API (video search):**

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Enable the **YouTube Data API v3** for that project.
3. Go to *Credentials* → *Create credentials* → *API key* and copy it. The free daily quota is far more than this app needs.

You'll be prompted for both keys the first time you launch the app. They are stored in your Windows user profile (`%APPDATA%`) and can be changed anytime from Settings.

> ⚠️ Never commit API keys to this or any repository, and never share them. If a key leaks, revoke it immediately from the respective console.

## Running from source

```bash
git clone https://github.com/ezequielgar/lechugasmood.git
cd lechugasmood
npm install
npm start
```

## Usage tips

- **Fullscreen-exclusive games** can block screen capture on Windows. Use *borderless windowed* mode (most modern games default to it) and everything works.
- If your scene is very abstract (menus, loading screens), the app keeps the last ambience instead of guessing wildly.
- Bump the interval up to 10–15 minutes for slow-paced games or movies — the ambience rarely changes faster than that anyway.

## Roadmap

- [ ] v0.1.0 — MVP: capture → analyze → play pipeline with overlay controls
- [ ] Packaged installer (no Node.js required)
- [ ] Local vision model option (zero API cost)
- [ ] Smart audio ducking based on what you're doing
- [ ] Multi-target support (more than one ambience monitor)

## Contributing

Issues and PRs are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for branch naming, commit conventions and how to get a dev environment running.

## License

[MIT](LICENSE) © Ezequiel García
