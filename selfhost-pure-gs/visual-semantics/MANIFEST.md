# Unified Visual Semantics Core v2 (6 GS Code Applications)

- **Model**: `src/unified_visual_semantics_core.gs` (`11,773 B`, SHA-256 `998b39968f920653ef8bd93cc7e4e1d3a07d554dd582cfac392fe00a58bd8645`)
- **Binary**: `bin/unified_visual_semantics_core.elf` (`39,428 B`, static x86-64 ELF64, zero libc, zero `PT_INTERP`, zero `PT_DYNAMIC`, deterministic A/B `DET=true`, compile `365 ms`)
- **ABI**: `stdin u64le(16) + 16 × i32le` (`72 B`) → `stdout i64le` (`8 B`); zero division, zero modulo, zero bitwise, zero recursion.
- **Zero-Dependency Verification**: `verify_all.sh` runs 100% pure-GS under `env -i PATH=""` (`gs_sha256.elf` + built-in `app=99` self-test `45/45_PASS`, zero Python, zero Node.js, zero `.js/.mjs`).

## Common Contract (`app=0`)

1. Data/presentation separation (`op=1`): truncation, formatting, and hiding never mutate source data hash.
2. Presence lattice (`op=0`): `MISSING(0)`, `NULL(1)`, `EMPTY_STRING(2)`, `ZERO(3)`, `PRESENT(4)` strictly distinct (`5×5` matrix).
3. Role non-coalescing (`op=2`): distinct semantic role IDs never collapse even when color/value matches.
4. Orthogonal states (`op=3`): `loading`, `error`, `empty`, `visible` coexist in all 16 combinations (`0..15`).
5. Evidence gate (`op=4`): only full mask `15` (`STATIC_SPEC | GS_EVAL | MEASURED_GEO | ACTUAL_RENDER`) returns `1` (`PASS`).
6. Rule vs geometry separation (`op=5`): rule priorities evaluated separately from measured parent/viewport geometry.

## Application Matrix & Acceptance Status

| App | Source Revision | Verified GS Model Coverage | Real Render / Font Metrics | Remaining Dependencies |
| --- | --- | --- | --- | --- |
| GreenChat Desktop | `3e7ca8c` | `7` typography rules, `9` geometry groups, fractional `760/761 px` (`7600/7609/7610`), height `300/620 px`, parent vs viewport | `UNCONFIRMED` (commit `3e7ca8c` absent from `/srv/projects/green_chat*` on `de3`) | Live desktop host & commit `3e7ca8c` source |
| Tender | `4158dbd8` | `2` palettes × `35` exact roles (`theme.css`), `LoadingSpinner` local overlay & reduced motion, `StatCard` trend fallback (`→`), `TenderSearch.vue` exact passive-state visibility (`op=5`: `error` independent of `loading`/`empty`, `empty` requires `!isLoading && !items.length`, `pager` `totalPages > 1`) | `CONFIRMED (fixture)` in Chromium `156.0.8078.159` (`DejaVu Sans` 14px `fontW=132.71px asc=10px desc=3px`, light/dark hex, `position:absolute` overlay, error+empty coexistence) | Full Vue SPA runtime & live `prefers-reduced-motion` print/screen screenshot |
| AI Call | `8ad432f6` | `29` named icons + `1` fallback = `71` exact primitives (`op=4`, sum=`71` verified verbatim from `icons.html`), `56` style props (`13` exact aliases mapped in `op=6` from `styles.css`), media bands `<=480 / <=768 / <=1024 / >1024 / print` (`op=5`) | `CONFIRMED (fixture)` in Chromium `156.0.8078.159` (`768px`/`767px` shell switch `1` vs `2` cols, `18×18` SVG icon box, `--color-bg -> var(--card-bg)` alias) | Live Jinja/FastAPI host rendering; telephony/Asterisk untouched |
| СЛТ / ТУ v2 | `24afda1e` | `42` analytical + `57` control cases (`99`), UTF-16 surrogate boundary guard (`op=1`), exact `sheetZoom.ts` (`10..400%`, step `5%`, `clamp`/`normalize`/`next` in `op=4..6`), `cell-utils.ts` `v` vs `p` rich-text precedence (`op=7`) | `UNCONFIRMED` (no live Univer canvas/grid render) | Live Univer sheet & Nuxt host wiring |
| MyFit | `2cb954e9` | `5` components (`CustomCard`, `CustomText`, `InterText`, `UiCard`, `SkeletonCard`), `cardMaxWidth` passed directly as width, nullable/default/0/material/scaling distinctions | `UNCONFIRMED` (MyFit repo not on `de2-netcup`/`de3`) | Flutter widget tree & font raster |
| Avto Oil Truck | `95dd97c2` | `4` CSS blocks (`1,809 + 930 + 4,024 + 7,256 = 14,019 B`), screen vs print media, brand grid `cols-1..6`, services grid `1..4`, item heights `112/104/96/84/72 px`, `scroll-margin-top` `140/190`, priority/hover/focus | `CONFIRMED (fixture)` in Chromium `156.0.8078.159` across 9 viewports (`1200, 991, 839, 800, 768, 767, 560, 500, 385 px`, `126/126 PASS` vs GS ELF in `974.3 ms`); `@media print` still `UNCONFIRMED` | Live full-page HTML/CSS host & `@media print` raster |

## Chromium Verification Summary

- Engine: `Chromium 156.0.8078.159` (Debian 13 trixie, `de3`), font `DejaVu Sans 500 14px`.
- Fixture parity vs `unified_visual_semantics_core.elf`: `126/126 PASS` across 9 exact iframe viewports (`1200..385 px`) in `974.3 ms`.
- Real-world finding preserved: desktop Chromium `--window-size=385,800` clamps outer window width (producing `84 px` instead of `72 px`), confirming Clause 4 & Clause 6 — measured `innerWidth` must never be assumed equal to requested viewport width.
