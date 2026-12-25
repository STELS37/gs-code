# Storage Ownership Subsystem — Standalone Zero-Libc ELF64 Binaries

Covers all 4 WASM entry points of gap matrix block **#17 `src/generated/native-storage-ownership.mjs`** (`6,435 B`, `semanticHash=64a29cb1685eea90206ce62fd1e188e0dafc242cd950e21d3f71bb008f0f5ed6`), compiled from unmodified `src/selfhost/storage.gs` + `src/selfhost/storage-ownership.gs` via `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""` (`--geo 64,0,0 --region-result`).

## Binaries (`26,559 B` total)

| Binary | Ordinal | Signature | Size | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `owner_retain.elf` | `43` | `--regions 1 --scalars 1 --region-result` | `2,929 B` | `ab8160e5fe0b5f7c5e5ecbe14b3f8aaca1e05317cefa9a43f09eee5e494cf94b` |
| `owner_begin.elf` | `49` | `--regions 1 --scalars 1 --region-result` | `4,622 B` | `ed139162e90aeff31dac86b86afd7b2b07116f77ed99c1af97cc9c923f9445a0` |
| `owner_drain.elf` | `50` | `--regions 1 --scalars 1 --region-result` | `8,903 B` | `2fd393301671e8af5cd3bb707635841da552c2a289d991fa9c647d12a12291d3` |
| `owner_drop.elf` | `51` | `--regions 1 --scalars 2 --region-result` | `10,105 B` | `2db808cac0b4242dc34e7b541c7bd171066e84b9859af88a27278b955fae502b` |

## Verification

- Determinism: `DET=true` (double-build byte-for-byte `cmp` on `owner_drop.elf`).
- Zero-libc static ELF64: `INTERP=0 DYN_SEC=0 NEEDED=0` on all 4 binaries.
- Differential WASM parity against `src/generated/native-storage-ownership.mjs` (`$word` exports with `env.memory`): `8/8 PASS` (`owner_retain` valid/invalid/unaligned, `owner_begin` decrement/pending, `owner_drain` cascade freeing edges, `owner_drop` single-owner recursive drop and multi-owner decrement).
- Fail-closed negative wire checks on `owner_drop.elf`: `4/4 PASS` (`empty` `rc=2`, `short_hdr` `rc=2`, `trunc_payload` `rc=2`, `neg_len_huge` `rc=3`).
- Total: `ALL_PASS=12`, `SHA256SUMS 4/4 OK`.
