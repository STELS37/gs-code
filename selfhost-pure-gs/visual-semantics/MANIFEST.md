# Unified Visual Semantics Core (6 GS Code Applications)

- **Model**: `src/unified_visual_semantics_core.gs` (`6,470 B`, SHA-256 `e2fb68d0dbf5ac22a1283da801b61745d65dd12fb2d2a08998db3b17694972a9`)
- **Binary**: `bin/unified_visual_semantics_core.elf` (`22,516 B`, SHA-256 `6f16cfadbb5d88dfa9a899f9da0531b2493f5988513a413cf4715b3811bdac33`)
- **ABI**: `stdin u64le(16) + 16 × i32le` (`72 B`) → `stdout i64le` (`8 B`), zero libc, zero `PT_INTERP`, zero `PT_DYNAMIC`, deterministic A/B build (`DET=true`).
- **Compiler**: `scripts/build-pure-gs.sh` (`--ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --scalar-result`, `env -i PATH=""`).

## Common Contract (`app=0`)

1. Data/presentation separation (`op=1`): truncation, formatting, and hiding never mutate source data hash.
2. Presence lattice (`op=0`): `MISSING(0)`, `NULL(1)`, `EMPTY_STRING(2)`, `ZERO(3)`, `PRESENT(4)` strictly distinct (`5×5` matrix verified).
3. Role non-coalescing (`op=2`): distinct semantic role IDs never collapse even when color/value matches.
4. Orthogonal states (`op=3`): `loading`, `error`, `empty`, `visible` coexist in all 16 combinations (`0..15`).
5. Evidence gate (`op=4`): only full mask `15` (`STATIC_SPEC | GS_EVAL | MEASURED_GEO | ACTUAL_RENDER`) returns `1` (`PASS`); incomplete evidence returns `0`.
6. Rule vs geometry separation (`op=5`): rule priorities evaluated separately from measured parent/viewport geometry.

## Application Matrix & Acceptance Status

| App | Source Revision | Model Scope | Logic Parity (GS ELF) | Actual Render / Font Metrics | Remaining Dependencies |
| --- | --- | --- | --- | --- | --- |
| GreenChat Desktop | `3e7ca8c` | 7 typography rules, 9 geometry groups, fractional `760/761 px` (`7600/7609/7610`), height `300/620 px`, parent vs viewport | `PASS` (pure-GS rules) | `UNCONFIRMED` (no live viewport/font raster) | Live repo commit `3e7ca8c` not present in `/srv/projects/green_chat*` on `de3` |
| Tender | `4158dbd8` | 2 palettes × 35 exact roles (`theme.css`), `LoadingSpinner` local overlay & reduced motion, `StatCard` trend fallback, `TenderSearch` independent flags | `PASS` (70/70 exact hex verified from `/srv/projects/tender`) | `UNCONFIRMED` (no browser DOM/CSS raster) | Live Vue host binding (`TenderSearch.vue`, `StatCard.vue`, `LoadingSpinner.vue`) |
| AI Call | `8ad432f6` | 29 named icons + 1 fallback, 71 graphic primitives, 56 style names (13 aliases), `768 px` shell breakpoint | `PASS` (pure-GS contract) | `UNCONFIRMED` (no browser SVG/CSS raster) | Read-only live fetch of `icons.html`/`styles.css` blocked by transient `de2-netcup` SSH timeout; telephony/Asterisk untouched |
| СЛТ / ТУ v2 | `24afda1e` | 42 analytical + 57 control cases (`99`), frozen headers, source data/formula/rich-text preservation, UTF-16 surrogate boundary guard | `PASS` (pure-GS contract) | `UNCONFIRMED` (no live table/font raster) | Live cell grid & rich-text renderer wiring |
| MyFit | `2cb954e9` | 5 components (`CustomCard`, `CustomText`, `InterText`, `UiCard`, `SkeletonCard`), `cardMaxWidth` passed directly as width, nullable/default/material/scaling | `PASS` (pure-GS contract) | `UNCONFIRMED` (no Flutter widget raster) | MyFit source repo not located on `de2-netcup`/`de3` |
| Avto Oil Truck | `95dd97c2` | 4 CSS blocks (`1,809 + 930 + 4,024 + 7,256 = 14,019 B`), screen vs print media, brand grid `cols-1..6`, services grid `1..4`, scroll-margin `140/190`, priority/hover/focus | `PASS` (exact sizes & breakpoints verified from `/srv/projects/avto.oil.truck`) | `UNCONFIRMED` (no browser/print raster) | Live CSS/HTML host binding |

## Non-Confirmation Note

Per contract clause 6 and acceptance criteria, font metrics, final computed layout, and actual pixel rendering are **explicitly marked `UNCONFIRMED`** — none of those are claimed as `PASS`.
