# Originality Audit — Hearth Keeper

## 1. IP Audit

| Category | Status | Notes |
|----------|--------|-------|
| Character names | PASS | "Hearth Keeper", "Frost Sovereign" — original names |
| Game title | PASS | "Hearth Keeper" — not a trademarked term |
| Visual designs | PASS | All shapes are basic geometric primitives (circles, diamonds, triangles) |
| Story beats | PASS | "Defend warmth from cold" is a universal theme, not copied from any specific IP |
| UI layouts | PASS | Standard game HUD patterns (health bar, score, wave counter) |
| Logos/iconography | PASS | No logos used; favicon is a standard emoji |
| Soundtrack | PASS | Procedural tones via Web Audio API, no sampled music |
| Enemy designs | PASS | Wisp (circle), Shade (diamond), Crawler (triangle), Boss (jagged polygon) — basic shapes |
| Upgrade names | PASS | All original: "Searing Light", "Quick Spark", "Wide Warmth", etc. |
| Monetization UI | PASS | No monetization screens exist |

## 2. Gameplay Audit

| Check | Status | Notes |
|-------|--------|-------|
| Core loop complete | PASS | Defend → Kill → Upgrade → Repeat |
| Win/fail states | PASS | Hearth dies = game over; boss defeated = continue |
| Tutorial present | PASS | "How to Play" screen with controls |
| Restart flow | PASS | Retry and title buttons on game over |
| Replayability | PASS | Random upgrade choices each run |

## 3. Device Audit

| Check | Status | Notes |
|-------|--------|-------|
| Desktop mouse/keyboard | PASS | Mouse aim + click fire + WASD orbit + Space special |
| Mobile touch | PASS | Touch to aim + tap to fire + Radiance button |
| Responsive canvas | PASS | Full viewport, devicePixelRatio scaling |
| Safe area insets | PASS | CSS env() safe-area-inset used |

## 4. Performance Audit

| Check | Status | Notes |
|-------|--------|-------|
| No heavy assets | PASS | Zero external assets, pure code rendering |
| Particle pool cap | PASS | 300 particle limit |
| dt capped at 50ms | PASS | Prevents physics explosion on tab switch |
| No memory leaks | PASS | Arrays cleaned each frame |

## 5. Monetization Ethics Audit

| Check | Status | Notes |
|-------|--------|-------|
| No real payments | PASS | No payment integration |
| No lootboxes/gacha | PASS | N/A |
| No dark patterns | PASS | No fake scarcity, no timers, no social pressure |
| No child-targeting | PASS | No manipulative retention mechanics |
| Fully free | PASS | 100% of content available |

## 6. Deployment Audit

| Check | Status | Notes |
|-------|--------|-------|
| Static files only | PASS | HTML + CSS + JS, no server required |
| No external API calls | PASS | Zero network dependencies |
| No credentials needed | PASS | No auth, no database |
| Works offline | PASS | After initial load |
