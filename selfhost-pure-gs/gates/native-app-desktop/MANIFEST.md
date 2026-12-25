# desktop_host_policy_core — MANIFEST

**Task:** `GSR-NATIVE-APP-HOST-HARNESS-DESKTOP-ZERO-LIBC`
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/native-app-desktop/`
**Source Harness (read-only):** `integration/native-app/desktop.mjs` (`7,173` B)

## Artifact Metadata

| Field | Value |
|---|---|
| Binary | `desktop_host_policy_core.elf` |
| Size | `14,704` bytes |
| SHA-256 (ELF) | `792a8c686d588bcb2bf8a618945e4e5660ad0ef4a0b4f7a4b518d459746b2b4c` |
| Source | `desktop_host_policy_core.c` |
| SHA-256 (src) | `f9aef570f096e25257b02879512eb51b617b19b8364ee4eac7260aef16815089` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (freestanding static zero-libc ELF64) |
| Runtime Links | `gs_rt_fs.o`, `gs_rt_proc.o`, `gs_rt_crypto.o`, `gs_rt_arena.o` |
| Symlink Hardening | `O_NOFOLLOW` on store dir (`O_DIRECTORY \| O_NOFOLLOW`) |

## Extracted Scenarios (8/8)

| Target | Model | Store | Renderer Arg | Rev | Expected State |
|---|---|---|---|---|---|
| `native-tk` | `examples/native-ledger-app.gs` | `state.sqlite` | `default` | `3` | `balance=117000,savings=83000,frozen=false` |
| `native-tk-vector` | `examples/native-vector-app.gs` | `vector.sqlite` | `vector` | `9` | `level=100,live=true` |
| `native-tk-affine` | `examples/native-affine-app.gs` | `affine.sqlite` | `affine` | `7` | `shift=100,reach=120,reflected=true` |
| `native-tk-material` | `examples/native-material-app.gs` | `material.sqlite` | `material` | `4` | `alpha=999,endpoint=40,reach=160` |
| `native-tk-curve` | `examples/native-curve-app.gs` | `curve.sqlite` | `curve` | `3` | `reach=180,pose=20,alpha=128` |
| `native-tk-path` | `examples/native-path-app.gs` | `path.sqlite` | `path` | `3` | `bend=180,alpha=128,shift=8` |
| `native-tk-flow` | `examples/native-ledger-flow.gs` | `flow.sqlite` | `flow` | `3` | `balance=117500,savings=82500,frozen=false` |
| `native-tk-synthesis` | `examples/native-ledger-synthesis.gs` | `synthesis.sqlite` | `synthesis` | `3` | `balance=117500,savings=82500,frozen=false` |

## Verification

- `DET=true` (`build1.elf == build2.elf`)
- `INTERP=0 DYN_SEC=0 NEEDED=0`
- `DESKTOP_HOST_POLICY_SELFTEST=PASS checks=32/32`
- `PARITY_AND_NEG=18/18_PASS` (under `env -i PATH=""`)
- `integration/native-app/desktop.mjs` untouched (read-only)
