# Pure-GS Subsystem: `x86-crypto` (`src/selfhost/x86-crypto.gs`)

- **Sources**: unmodified `src/selfhost/x86-crypto.gs` (`20,539 B`, 55 functions; **zero edits to `src/selfhost/*.gs`**)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` (`env -i PATH=""`, `--ordinal -1 --regions 1 --scalars 0 --geo 256,0,0 --region-result`)
- **Packaging Note**: Stage 3 (`record-emitter.gs`) emits `1.2K` stubs returning `rc=2` on zero-arg `()->ints` constructors under `--regions 0` and zeroes `--scalars 2` register inputs alongside `--regions 1`. Subsystem-local chunked pure-GS `ints_set` emitters (`chunk_size=24`, under `MAX_LETS=63`) reproduce the exact byte streams verbatim into region `0`, and `xc_sha_range_guard` reads `(wideStart, wideBlocks)` from `o[0], o[1]` before emitting words `0..72`.
- **Hardening**: `DET=true` (`6/6`), `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED `15/15` (`9/9` differential parity + `6/6` fail-closed empty-stdin guards)** (`env -i PATH=""`, `p50=0.491ms`, `min=0.389ms`, `max=0.702ms`):
  - `xc_gcm_mode_guard`: `8/8` words
  - `xc_gcm_mode`: `8/8` words
  - `xc_sha_range_setup`: `66/66` words
  - `xc_sha_range_finish`: `146/146` words
  - `xc_internal_return`: `1/1` words
  - `xc_sha_range_guard`: `(wideStart, wideBlocks) in {(0,0), (0,1), (1,0), (1,1)}` (`4/4` × `73` words)
  - Empty-stdin fail-closed guards (`6/6`, `rc!=0`)

## Binaries (`bin/`, total `76,164 B`, 6 ELFs)

| Binary | Entrypoint | Words | Size | SHA-256 | ABI (`o[0..1]` flags) |
|---|---|---:|---:|---|---|
| `bin/xc_gcm_mode.elf` | `crypto_gcm_mode` | `8` | `3,112 B` | `4b097bd27da1d61b212fa74bf9583707174e2663e80cc594bd11da7d43ebf719` | none |
| `bin/xc_gcm_mode_guard.elf` | `crypto_gcm_mode_guard` | `8` | `3,112 B` | `afe06b65d40f71c07bde9e2463a6c9cf74766b0fc4bdcb7b4db79168c27c34d7` | none |
| `bin/xc_internal_return.elf` | `crypto_internal_return` | `1` | `1,590 B` | `7c9f60c59b784947c800754051b02dcd25c9cecb7636f652fc8be29ab3ddd6f7` | none |
| `bin/xc_sha_range_finish.elf` | `crypto_sha_range_finish` | `146` | `33,570 B` | `da2a3f40b9716a12469d1174c68457c93afb99f7a89035a88a4487b8fa856314` | none |
| `bin/xc_sha_range_guard.elf` | `crypto_sha_range_guard(wideStart,wideBlocks)` | `73` | `18,853 B` | `9b4dc7701888ccdb02e60a482844e5a26714240a1571c0da09ce2f8d8a284ce5` | `o[0]=ws`, `o[1]=wb` |
| `bin/xc_sha_range_setup.elf` | `crypto_sha_range_setup` | `66` | `15,927 B` | `f6097e70a7a9373283a2a01dc33eb35199b376fbd2c0604ec8c4b6bfbf157d0a` | none |
