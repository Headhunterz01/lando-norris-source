# LN4 · WebGL and interaction study

![Node.js 24](https://img.shields.io/badge/Node.js-24-417E38?style=flat-square) ![WebGL 2](https://img.shields.io/badge/WebGL-2-252820?style=flat-square&labelColor=50554A) ![Canvas fallback](https://img.shields.io/badge/Canvas-fallback-CEE94A?style=flat-square) ![Unofficial study](https://img.shields.io/badge/Unofficial-study-51564B?style=flat-square)

Compare real-time WebGL with pre-rendered helmet views, scrub a rotation by scrolling, and explore label placement on a rotating circuit.

[简体中文](README.md) · [Quick start](#run-locally) · [Rendering](#rendering) · [Troubleshooting](#troubleshooting) · [Sources and rights](THIRD_PARTY.md) · [Reference site](https://landonorris.com/)

<p align="center">
  <img src="dist/renders/turn-0.webp" width="31%" alt="Helmet at the start">
  <img src="dist/renders/turn-72.webp" width="31%" alt="Helmet halfway through">
  <img src="dist/renders/turn-144.webp" width="31%" alt="Helmet at the end">
</p>
<p align="center"><sub>On Track · Actual fallback frames at 0%, 50% and 100% scroll progress</sub></p>

> [!IMPORTANT]
> **Unofficial reconstruction for private, non-commercial study.** This project has no affiliation with or endorsement from Lando Norris, McLaren, Formula 1, OFF+BRAND or the featured brands. It contains adapted site code and third-party media. Permission to redistribute the complete site has not been established. Repository visibility does not grant rights to third-party material. Please do not deploy this site as-is.

This runnable snapshot explores how a motorsport website coordinates real-time graphics, scroll progress and touch input. It builds on an existing reconstruction and retains parts of the original site’s markup, bundled scripts and assets. The upstream build system and backend are not included.

## Run locally

With repository access, clone the project.

```sh
git clone https://github.com/Headhunterz01/lando-norris-source.git
cd lando-norris-source
```

Use Node.js with npm. Tested on Node.js 24. No dependency installation or build step is required. From the repository root, run this command.

```sh
npm run dev
```

Expected output

```text
LN4 running at http://127.0.0.1:8765
```

Open [the home page](http://127.0.0.1:8765/). Select **Calendar → Track Visualiser** and switch between circuits to verify that the map and race details load. Press **Ctrl+C** to stop. Opening HTML directly breaks root-relative paths. If the port is busy, use `npm run dev -- --port 8787`.

For a phone on the same trusted Wi-Fi network, run `npm run phone` and open the printed address. This starts an unauthenticated LAN preview on port 8766 by default. Stop it after testing and keep it off the public internet.

## What to explore

| Page | Interaction |
| --- | --- |
| [Home](http://127.0.0.1:8765/) | Move the pointer over the helmet. On a phone, toggle the hand icon to lock and release page scrolling. |
| [On Track](http://127.0.0.1:8765/on-track) | Reverse the scroll direction to inspect the helmet rotation. |
| [Calendar](http://127.0.0.1:8765/calendar) | Drag a circuit horizontally or switch races in quick succession. |
| [Off Track](http://127.0.0.1:8765/off-track) | Open and swipe through the gallery. |
| [Partnerships](http://127.0.0.1:8765/partnerships) | Inspect the local partner layout. External links leave this project. |

## Rendering

```mermaid
flowchart TD
    A[Default visit] --> B{Reduced motion?}
    B -->|Yes| C[Lightweight site]
    B -->|No| D{Graphics probe}
    D -->|Pass| E[WebGL 2]
    D -->|Unavailable or timed out| F[Helmet frames and Canvas circuits]
    E -->|Model failure or lost context| F
```

Automatic mode checks graphics support and respects reduced motion. Use [full WebGL 2](http://127.0.0.1:8765/?mode=full), [lower resolution WebGL 2](http://127.0.0.1:8765/?mode=eco), [layered rendering](http://127.0.0.1:8765/?mode=static) or the [lightweight site](http://127.0.0.1:8765/lite/). Layered rendering approximates lighting and rotation using pre-rendered views and Canvas.

## Engineering notes

```text
lando-norris-source/
├── dist/
│   ├── index.html
│   ├── on-track/   off-track/   calendar/   partnerships/
│   ├── site.js     site.css     kinematics.js
│   ├── helmet-view.js           track-view.js
│   ├── gl/         rive/        vendor/
│   ├── media/      renders/     courses/
│   └── lite/
├── tests/
├── preview.mjs
├── phone-address.mjs
├── package.json
└── THIRD_PARTY.md
```

Start with [site.js](dist/site.js) for input handling, resource recovery and scene cleanup. [kinematics.js](dist/kinematics.js) handles motion curves and label placement. [helmet-view.js](dist/helmet-view.js) and [track-view.js](dist/track-view.js) implement the fallback views.

Run `npm test` to check label placement across 25 models, three viewport widths and 180 angles, plus local HTTP compression and cache behavior. Crowded views can temporarily hide corner numbers while keeping their anchors. Browser viewport checks do not measure physical phone performance. Race and partner data are static snapshots.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Missing models | Serve the complete `dist/` folder over HTTP. Direct file URLs break asset paths. |
| Slow first render | Try `?mode=static` to avoid initial shader compilation. |
| Phone cannot connect | Use the address printed by `npm run phone` on the same trusted network. Loopback on a phone points to the phone. |
| Missing corner numbers | Rotate the track. Crowded views prioritize the start flag and DRS. |

For bug reports, send the maintainer the route, rendering mode, browser, viewport size and steps to reproduce through the original sharing channel.

## Use and attribution

This repository grants no blanket license to the site or its contents. Do not present it as official, use it to collect personal information or repurpose it as a sales or advertising template. Before public display, deployment, redistribution or commercial use, verify permissions for each component or replace it. For rights concerns, contact the maintainer through the original sharing channel with the affected paths and source links.
