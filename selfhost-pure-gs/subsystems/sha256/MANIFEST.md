# SHA-256 Subsystem — Standalone Zero-Libc ELF64 Binaries

Covers all 3 WASM entry points of gap matrix block **#18 `src/generated/native-sha256.mjs`** (`4,932 B`, `semanticHash=df6415de3342dac9c60495079e447b3e627fa43f53dca98ba13a8a104cbc4248`), compiled from unmodified-logic `src/selfhost/sha256.gs` with subsystem-local signed-`i32` wrap (`sha_i32`/`sha_u32`/`sha_set`; zero edits to `src/selfhost/sha256.gs`) via `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""` (`--geo 192,0,0 --region-result`).

## Binaries (`35,096 B` total)

| Binary | Ordinal | Signature | Size | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `sha256_compress.elf` | `15` | `--regions 1 --scalars 0 --region-result` | `11,064 B` | `acd838e87471553dc94dc272eee2d5e1016e76e7bd3881495a279332f8ec8f3b` |
| `sha256_hmac_seed.elf` | `17` | `--regions 1 --scalars 1 --region-result` | `11,706 B` | `4d47ccf4f91368b3a125091eba0899bfbe67f5ba9c1761fbfec6f0477c964258` |
| `sha256_batch.elf` | `21` | `--regions 1 --scalars 1 --region-result` | `12,326 B` | `e6341dcced42dac7ced3aa9c409ff230de0b80e4c10c963c8d52aaaa64021091` |

## Verification

- Determinism: `DET=true` (double-build byte-for-byte `cmp` on `sha256_batch.elf`).
- Zero-libc static ELF64: `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 binaries.
- Differential WASM & Node `crypto` parity: `6/6 PASS` (`sha256_compress` empty & `"abc"`, `sha256_hmac_seed` ipad `0x36363636` & opad `0x5c5c5c5c`, `sha256_batch` 2-block `"abcdbcde…nopq"` & `n=0` identity).
- Fail-closed negative wire checks on `sha256_batch.elf`: `4/4 PASS` (`empty` `rc=2`, `short_hdr` `rc=2`, `trunc_payload` `rc=2`, `neg_len_huge` `rc=3`).
- Total: `ALL_PASS=10`, `SHA256SUMS 3/3 OK`.
