# Non-Cryptographic Hash Suite (FNV-1a 32, MurmurHash3_x86_32, xxHash32) Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc subsystem implementing:

1. **FNV-1a 32-bit**: offset basis `0x811C9DC5`, prime `0x01000193`, verified on `""`, `"a"`, `"foobar"`, `"hello"`, `"abc"`.
2. **MurmurHash3_x86_32**: seeded, `c1 = 0xCC9E2D51`, `c2 = 0x1B873593`, `fmix32`, verified with `seed = 0` and non-zero seeds on `0/1/3/4/5/6/16/32`-byte inputs.
3. **xxHash32**: seeded, `PRIME32_1..5`, 16-byte 4-lane stripe loop + 4B/1B tail + avalanche, verified with `seed = 0` and non-zero seeds on `""`, `"abc"`, `"hello"`, `"foobar"`, `16/19/20/21/32`-byte inputs.
4. **DoS / collision-resistance seed-mixing guard**: rejects `seed == 0`, weak constant/repeated-byte seeds (`0x01010101`, etc.), `mlen < 0`, and `mlen > 256`; checks 1-bit seed separation and cross-algorithm separation.

All 32-bit arithmetic uses overflow-safe `add32`, `mul32` (8-bit limb multiplication), `shl32`, `shr32`, and `rotl32` over strict linear `s:ints` (no recursion, no linear binding reuse).

## Build & Run

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/noncrypto-hash-pure-gs/noncrypto_hash_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/noncrypto-hash-pure-gs/noncrypto_hash_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

Runtime ABI:
- `stdin`: `struct.pack("<Q", 8192) + bytes(32768)`
- `stdout`: `32768` bytes (`s[0..8191]` as little-endian `i32`)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, fnv_ok, mm3_ok, xxh_ok, magic=0x4E434848)`
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags for checks `1..42`

## Verification

- `42/42 PASS` under `env -i PATH=""`
- `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- 2-run SHA-256 parity: `40070a4c1968882ac97a9ea208ed021a8c7a20ef3fea891d35b2a3cd4c27799f`
- Zero `.sh`/`.py`/`.mjs`/`.c` added or modified.
