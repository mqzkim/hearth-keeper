# Hearth Keeper

A cozy wave-defense roguelite browser game. Defend the Eternal Hearth from shadow creatures. Choose upgrades between waves. Face the Frost Sovereign.

## Play

Open `index.html` in any modern browser, or visit the deployed URL.

## Controls

| Input | Action |
|-------|--------|
| Mouse / Touch | Aim warmth beam |
| Click / Tap | Fire beam |
| WASD / Arrows | Orbit around hearth |
| Space / Button | Radiance Burst (special) |
| P | Pause |
| M | Mute |

## Features

- Wave-based defense with escalating difficulty
- 12 unique upgrades with roguelite randomization
- 3 enemy types: Wisp, Shade, Crawler
- Boss encounters (Frost Sovereign)
- 2 biome phases: Twilight and Deep Frost
- Procedural audio effects
- Mobile touch + desktop keyboard/mouse support
- Local high score persistence
- Particle effects and screen shake juice

## Tech Stack

- Pure HTML5 Canvas + JavaScript
- No frameworks, no dependencies
- Procedural audio via Web Audio API
- Fully static — no server required

## Development

```bash
# Serve locally
python3 -m http.server 8080
# Then open http://localhost:8080
```

## Deploy

Static hosting — any of these work:
- GitHub Pages
- Cloudflare Pages
- Netlify
- Vercel
- Any static file server

## License

MIT
