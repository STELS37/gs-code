# Persistent Slteshka Pure-GS Security Engine (`integration/slteshka/`)

Promoted from persistent git source `/srv/projects/gs-code/apps/pure-gs/slteshka/main.gs` (217,368 B, 5,313 lines, SHA256 `d96abb824c1cea0df5d2e01e9f716ed717ee93bbd7d6c60375702ebad744f6b0`) into a permanent versioned git directory outside `/tmp/` so `mcp-webagents-background-gc` cannot prune or disrupt verification artifacts.

## Background
- `/tmp/gs-revolution/slteshka-gs-migration-v103` and `v104` were deactivated at `2026-12-25 15:51:55 MSK` and cleaned up by `mcp-webagents-background-gc.service`.
- Note: `/tmp/gs-staging-src-bundle-103` and `104` are GS compiler-core staging bundles (`next-304..309`: `native-lexical`, `native-elf-publication`, `native-storage`, `native-source-view`, `native-type-graph`, `native-elf`), not Slteshka migration sources.
- The latest verified Slteshka security engine preserved in git is `slteshka_security_engine_v102` (204 domains, Module 105: Compact Flat ZKP Bridge Receipt & Slashing Evidence Guard).

## Build & Toolchain
- Compiler: `/srv/projects/gs-code/scripts/gs-selfhost-compile.sh` with `GS_SELFHOST_GEN_DIR=/srv/projects/gs-code/selfhost-pure-gs/gen`
- Flags: `--ordinal -1 --regions 0 --scalars 15 --scalar-result`
- Output: `slteshka_security_engine.elf` (`223,600 B`, SHA256 `ea3dd7320b24776b118c0858b9a0cc5e0e93e9f481e83efbb79f133273318400`)
- Determinism: 2-run clean rebuild bit-identical (`run1 == run2`)
- Static ELF64 audit: `EXEC`, 2 program headers (`LOAD`, `GNU_STACK`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `ZERO_LIBC=true`

## ABI
15 signed 64-bit little-endian integer arguments (`<15q`, 120 bytes stdin) -> 1 signed 64-bit little-endian integer result (`<q`, 8 bytes stdout):
`rbac_word, quota_webhook_word, quorum_word, g1_4, g5_8, g9_12, v10_word, v12_word, v14_word, v16_word, v18_word, v20_word, v22_word, v24_word, v26_word`.

## Files
- `slteshka_security_engine_v102.gs` — exact copy of `apps/pure-gs/slteshka/main.gs`
- `slteshka_security_engine.elf` — deterministic standalone zero-libc ELF64
- `verify_slteshka_engine.py` — differential parity, determinism, static ELF64 & hygiene verifier
- `MANIFEST.md` — provenance & ABI specification
- `SHA256SUMS` — integrity manifest
