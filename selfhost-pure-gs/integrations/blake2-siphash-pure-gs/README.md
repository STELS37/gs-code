# BLAKE2s (RFC 7693) & SipHash-2-4 Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc cryptographic subsystem implementing:

1. **RFC 7693 BLAKE2s** (32-bit, unkeyed and keyed MAC, 8-byte salt & 8-byte personalization, multi-block `>64` B, digest sizes `1..32`, rejecting `klen < 0 || klen > 32` and `outlen <= 0 || outlen > 32`).
2. **SipHash-2-4** (64-bit keyed PRF using exact `(lo32, hi32)` unsigned arithmetic with overflow-free `add32`/`shl32`/`shr32`/`ult32` helpers, official Aumasson/Bernstein test vectors for `key = 0x00..0x0f` and `msg = 0x00..n-1`, rejecting `klen != 16`).
3. **Constant-time MAC comparison** (`ct_eq_words`) over word buffers without early exit.

## Build & Run

Compiled deterministically with the Pure-GS driver (no libc, no `.sh`/`.py`/`.mjs`/`.c` added):

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/blake2-siphash-pure-gs/blake2_siphash_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/blake2-siphash-pure-gs/blake2_siphash_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

Runtime ABI:
- `stdin`: `struct.pack("<Q", 8192) + bytes(32768)`
- `stdout`: `32768` bytes (`s[0..8191]` as little-endian `i32`)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, b2_ok, sip_ok, abi_ver=1, magic=0x42325353)`
- `s[7944..7983]`: per-check `PASS(1)/FAIL(0)` flags for checks `1..40`

## Verification

- `40/40 PASS` under `env -i PATH=""`
- `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- 2-run SHA-256 parity: `e6425b220194830717dba30fc533a2ac4a735c2eec42cb5922087e2bdd69f437`
- Checks `1..10`: BLAKE2s RFC 7693 vectors (empty, `"abc"`, keyed MAC, 128-byte multi-block, 16-byte digest, salt+personalization, constant-time compare).
- Checks `11..20`: BLAKE2s negative/error guards (`klen=33/-1`, `outlen=0/33/-5`) and single-bit tamper checks.
- Checks `21..30`: SipHash-2-4 official Aumasson/Bernstein vectors (`n = 0, 1, 2, 7, 8, 9, 14, 15, 16, 20`).
- Checks `31..40`: SipHash-2-4 key-length/mlen error guards, constant-time compare, and key/message single-bit avalanche checks.
