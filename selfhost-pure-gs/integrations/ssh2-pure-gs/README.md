# ssh2-pure-gs

Standalone Pure-GS zero-libc SSH-2 transport, key exchange, and AEAD subsystem under `selfhost-pure-gs/integrations/ssh2-pure-gs/`.

## Scope

- **RFC 4253 SSH-2 binary packet framing**: version banner (`SSH-2.0-*`), `MSG_KEXINIT` (type 20), `MSG_NEWKEYS` (type 21), `MSG_DISCONNECT` (type 1), `padding_length` 4..255 B with 8-byte alignment, max packet length 35000 B.
- **`curve25519-sha256` key exchange**: reuses `selfhost-pure-gs/integrations/tls13-pure-gs/x25519-1rtt/tls13_x25519.gs` (`1cf96682`, read-only) and `std/sha256` (read-only) for Alice/Bob RFC 7748 keygen, shared secret agreement (`K_A == K_B`), exchange hash `H = SHA-256(Q_C || Q_S || K)`, and derived keys `K_enc` (`'C'`), `K_len` (`'D'`).
- **`chacha20-poly1305@openssh.com` packet AEAD**: reuses `std/chacha20` and `std/poly1305` (read-only) for seal/open with sequence-number nonce.
- **Seccomp effect contract**: `EF_NET_TCP (64) | EF_TIME (8) = 72` (`effect_seccomp_plan`, 77 BPF insns).
- **Linear `ints` discipline**: `g_tests_kex` is split into `g_tests_kex_a` (pure linear X25519 chain) and `g_tests_kex_b` (status reads, `ct_eq`, SHA-256 derivation) so the compiler avoids re-evaluating X25519 calls on read-after-write.

## Build & Verify

```sh
DRIVER=selfhost-pure-gs/bin/gs_driver_p3.elf
DIR=selfhost-pure-gs/integrations/ssh2-pure-gs
"$DRIVER" --det-compile "$DIR/ssh2_pure_gs_gate.gs" "$DIR/ssh2_pure_gs_gate.elf" \
  --ordinal -1 --regions 1 --scalars 0 --geo 12288,0,0,0,0,0,0,0 --region-result
```

Runtime ABI: stdin `<Q 12288` + `12288 * i32` zeros (`49160` B); stdout `12288 * i32` (`49152` B).

- Summary words `s[10240..10248]`: `(ok=1, total=20, pass=20, fail=0, first_fail=0, ef_mask=72, kex_ok=1, aead_ok=1, neg_ok=1)`.
- Per-test flags `s[10250..10269]`:
  - `1..6`: RFC 4253 banner & binary packet framing (`SSH-2.0-*`, `MSG_KEXINIT`, `MSG_NEWKEYS`, `MSG_DISCONNECT`, padding edge case).
  - `7..9`: `curve25519-sha256` keygen, `K_A == K_B`, exchange hash `H` + `K_enc`/`K_len` derivation.
  - `10..12`: `chacha20-poly1305@openssh.com` seal/open round-trip (`seq=0`, `seq=1`), `EF_NET_TCP | EF_TIME = 72`.
  - `13..20`: fail-closed negative vectors (bad banner, missing LF, `padding_length < 4`, unaligned packet, oversize packet > 35000 B, 1-bit MAC tamper, 1-bit ciphertext tamper, sequence mismatch).

## Verified Artifacts

- `ssh2_pure_gs_gate.gs`: `21,578` B, SHA-256 `5e7b1b97dc35b8e011905e1358f2e09de2a81d51407e34b365c2691072dc4f42`
- `ssh2_pure_gs_gate.elf`: `559,226` B, SHA-256 `8c5e6a3e64c805ee6268d98b5a59fa5067093eb5e5b0fdcbabea036a243fec12`
- Determinism: `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run parity under `env -i PATH=""`: `9e03321217f2dfce90864f491f08027001d6265da8fecf257f288440f9cf9b1d` (`20/20` PASS, `0.872s` / `0.956s`)
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added.
