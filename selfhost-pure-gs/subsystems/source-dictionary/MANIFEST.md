# Source Dictionary Subsystem — Standalone Zero-Libc ELF64 Binary

Covers the single WASM entry point of gap matrix block **#19 `src/generated/native-source-dictionary.mjs`** (`4,683 B`, `semanticHash=50749c67c5921c30186a74577434bbd8f7c0224500c962e1f3faded11b3fa131`), compiled from unmodified `src/selfhost/source-dictionary.gs` via `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""` (`--geo 64,0,0 --region-result`).

## Binary (`9,515 B` total)

| Binary | Ordinal | Signature | Size | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `source_dictionary_resolve.elf` | `9` | `--regions 1 --scalars 3 --region-result` | `9,515 B` | `aed0fe34b0715e803ec60ca3ed54a0579d0f06141c243cfa48dba7521cbff96a` |

## Verification

- Determinism: `DET=true` (double-build byte-for-byte `cmp`).
- Zero-libc static ELF64: `INTERP=0 DYN_SEC=0 NEEDED=0`.
- Differential WASM parity against `src/generated/native-source-dictionary.mjs`: `7/7 PASS` (valid explicit + fallback, explicit override, explicit label collision `status=1`, fallback label collision `status=0` competing row in `s[1]`, OOB key `status=2`, invalid extent `n < e` `status=2`, empty dictionary `a=e=n=0`).
- Fail-closed negative wire checks: `4/4 PASS` (`empty` `rc=2`, `short_hdr` `rc=2`, `trunc_payload` `rc=2`, `neg_len_huge` `rc=3`).
- Total: `ALL_PASS=11`, `SHA256SUMS 1/1 OK`.
