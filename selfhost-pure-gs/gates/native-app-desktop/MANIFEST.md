# desktop_host_policy_core — MANIFEST

**Task:** `GS-SELFHOST-PURE-GS-NEXT-C-CLUSTER-PORT2` (supersedes C baseline from `GSR-NATIVE-APP-HOST-HARNESS-DESKTOP-ZERO-LIBC`)
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/native-app-desktop/`

## Artifact Metadata

| Field | Value |
|---|---|
| Binary | `desktop_host_policy_core.elf` (pure-GS zero-libc ELF64) |
| Size | `144,250` bytes |
| SHA-256 (ELF) | `b690b52e974cbf7b2e77ef8e63553c23ba186ca7d3a12731c977e4a0628356bc` |
| Source | `desktop_host_policy_core_pure.gs` (retired `desktop_host_policy_core.c`) |
| Build Command | `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <in.gs> <out.elf> --regions 0 --scalars 0 --zero-owned` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (single `PT_LOAD` `R E`, zero libc, zero C) |
| Symlink Hardening | `O_DIRECTORY \| O_NOFOLLOW` + `O_NOFOLLOW` fallback (`rc=4` symlink, `rc=3` non-dir/unsafe path, `rc=8` missing) |

## Verification

- `DET=true` (`build1.elf == build2.elf`)
- `INTERP=0 DYN_SEC=0 NEEDED=0`
- `DESKTOP_HOST_POLICY_SELFTEST=PASS checks=32/32`
- `DESKTOP_PARITY=39/39` byte-exact vs retired C baseline (`env -i PATH=""`, zero stdin)
- `NATIVE_APP_HOST_SUITE_GATE=PASS` (`3/3` pure-GS zero-libc cores)
