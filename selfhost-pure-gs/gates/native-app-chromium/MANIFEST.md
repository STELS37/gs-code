# chromium_host_policy_core — MANIFEST

**Task:** `GS-SELFHOST-PURE-GS-NEXT-C-CLUSTER-PORT2` (supersedes C baseline from `GSR-NATIVE-APP-HOST-HARNESS-CHROMIUM-ZERO-LIBC`)
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/native-app-chromium/`

## Artifact Metadata

| Field | Value |
|---|---|
| Binary | `chromium_host_policy_core.elf` (pure-GS zero-libc ELF64) |
| Size | `77,649` bytes |
| SHA-256 (ELF) | `dc32d3b0c6b43600b6ad81e1fe93b913b8cc457dd90b06399f4091f1cfceb822` |
| Source | `chromium_host_policy_core_pure.gs` (`22,766` B, retired `chromium_host_policy_core.c`) |
| Build Command | `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <in.gs> <out.elf> --regions 0 --scalars 0 --zero-owned` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (single `PT_LOAD` `R E`, zero libc, zero C) |
| Symlink Hardening | `O_DIRECTORY \| O_NOFOLLOW` + `O_NOFOLLOW` on `DevToolsActivePort` (`rc=4` symlink, `rc=3` non-dir/unsafe path, `rc=6` invalid port, `rc=8` missing) |

## Verification

- `DET=true` (`build1.elf == build2.elf`)
- `INTERP=0 DYN_SEC=0 NEEDED=0`
- `CHROMIUM_HOST_POLICY_SELFTEST=PASS checks=26/26`
- `CHROMIUM_PARITY=37/37` byte-exact vs retired C baseline (`env -i PATH=""`, zero stdin)
- `NATIVE_APP_HOST_SUITE_GATE=PASS` (`3/3` pure-GS zero-libc cores)
