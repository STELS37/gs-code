# browser_host_policy_core — MANIFEST

**Task:** `GS-SELFHOST-PURE-GS-NEXT-C-CLUSTER-PORT` (supersedes C baseline from `GSR-NATIVE-APP-HOST-HARNESS-BROWSER-ZERO-LIBC`)
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/native-app-browser/`
**Source Harness (read-only):** `integration/native-app/browser.mjs`

## Artifact Metadata

| Field | Value |
|---|---|
| Binary | `browser_host_policy_core.elf` (pure-GS zero-libc ELF64) |
| Size | `103,307` bytes |
| SHA-256 (ELF) | `60292ac87fc09e608e1012517cda31ddce8a336847c21bb3c2709100cacf5136` |
| Source | `browser_host_policy_core_pure.gs` (`31,476` B, retired `browser_host_policy_core.c`) |
| SHA-256 (src) | `79198de09b13b56b90227d6c3e7af1b1f49c8d9de985c80441aa9fd5b1904ce2` |
| Build Command | `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <in.gs> <out.elf> --regions 0 --scalars 0 --zero-owned` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (single `PT_LOAD` `R E`, zero libc, zero C) |
| Symlink Hardening | `O_DIRECTORY \| O_NOFOLLOW` + `O_NOFOLLOW` fallback on profile dir (`rc=4` symlink, `rc=3` non-dir/unsafe path, `rc=8` missing) |

## Extracted Policies

- **App registry (`11/11`):** `adaptive`, `affine`, `compound`, `curve`, `designed-ledger`, `flow`, `ledger`, `material`, `raster`, `synthesis`, `vector`.
- **CDP method allowlist (`6`):** `Page.navigate`, `Page.captureScreenshot`, `Emulation.setDeviceMetricsOverride`, `Emulation.setEmulatedMedia`, `Runtime.evaluate`, `Browser.close`.
- **Loopback origin validator:** strictly `http://127.0.0.1:<port>[/]` (`1..65535`).
- **Selector / payload sanitizer:** rejects empty, `>= 256`, control chars, `;`, `` ` ``, `$`, `<`, `\\`, `javascript:`, `data:`, `<script`.
- **Emulated media validator:** `prefers-color-scheme` (`dark`|`light`), `prefers-reduced-motion` (`reduce`|`no-preference`).
- **Viewport / DPR guard:** `100..7680` × `100..4320`, DPR `1..4`.
- **`O_NOFOLLOW` profile dir check:** rejects symlinks (`rc=4`), non-dirs/unsafe paths (`rc=3`), and missing dirs (`rc=8`).

## Verification

- `DET=true` (`build1.elf == build2.elf`)
- `INTERP=0 DYN_SEC=0 NEEDED=0`
- `BROWSER_HOST_POLICY_SELFTEST=PASS checks=33/33`
- `PARITY=32/32` byte-exact vs retired C baseline (`env -i PATH=""`, zero stdin)
- `NATIVE_APP_HOST_SUITE_GATE=PASS`
