# browser_host_policy_core — MANIFEST

**Task:** `GSR-NATIVE-APP-HOST-HARNESS-BROWSER-ZERO-LIBC`
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/native-app-browser/`
**Source Harness (read-only):** `integration/native-app/browser.mjs` (`46,951` B, 501 lines)

## Artifact Metadata

| Field | Value |
|---|---|
| Binary | `browser_host_policy_core.elf` |
| Size | `14,152` bytes |
| SHA-256 (ELF) | `91bd4e91838754132fe04dc001fb4a9c8927c068776f0d27dea45051f5139ccd` |
| Source | `browser_host_policy_core.c` |
| SHA-256 (src) | `356239ef12c4f4beb0ddadd87994ae6f272c8882c297cafadb39647284891709` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (freestanding static zero-libc ELF64) |
| Runtime Links | `gs_rt_fs.o`, `gs_rt_proc.o`, `gs_rt_crypto.o`, `gs_rt_arena.o` |
| Symlink Hardening | `O_NOFOLLOW` on profile dir (`O_DIRECTORY \| O_NOFOLLOW`) |

## Extracted Policies

- **App registry (`11/11`):** `adaptive`, `affine`, `compound`, `curve`, `designed-ledger`, `flow`, `ledger`, `material`, `raster`, `synthesis`, `vector`.
- **CDP method allowlist (`6`):** `Page.navigate`, `Page.captureScreenshot`, `Emulation.setDeviceMetricsOverride`, `Emulation.setEmulatedMedia`, `Runtime.evaluate`, `Browser.close`.
- **Loopback origin validator:** strictly `http://127.0.0.1:<port>[/]` (`1..65535`).
- **Selector / payload sanitizer:** rejects empty, `>= 256`, control chars, `;`, `` ` ``, `$`, `<`, `\`, `javascript:`, `data:`, `<script`.
- **Emulated media validator:** `prefers-color-scheme` (`dark`|`light`), `prefers-reduced-motion` (`reduce`|`no-preference`).
- **Viewport / DPR guard:** `100..7680` × `100..4320`, DPR `1..4`.
- **`O_NOFOLLOW` profile dir check:** rejects symlinks (`rc=4`) and missing dirs (`rc=8`).

## Verification

- `DET=true` (`build1.elf == build2.elf`)
- `INTERP=0 DYN_SEC=0 NEEDED=0`
- `BROWSER_HOST_POLICY_SELFTEST=PASS checks=33/33`
- `PARITY_AND_NEG=18/18_PASS` (under `env -i PATH=""`)
- `integration/native-app/browser.mjs` untouched (read-only)
