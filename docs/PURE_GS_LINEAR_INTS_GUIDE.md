# Pure-GS Linear `ints` Pattern & PBKDF2-SHA256 Optimization Guide

Measured on `STELS37/gs-code` (`de3-netcup`) with `gs_driver_p3.elf --det-compile` and zero-libc static ELF64 output (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).

## 1. Rule: Single-Use Linear `ints` Bindings

Under `gs_driver_p3.elf`, a `let` binding bound to an `ints`-returning expression that is referenced **more than once** triggers AST duplication and exponential code bloat.

- **Avoid**: binding `let s1 = mutate(s0) in ... f(s1) ... g(s1)` (multi-use `ints`).
- **Use**: pass `s:ints` linearly into a chain of single-use helpers so every `ints` binding has reference count `1`:

```gs
fn step(s:ints, j:int) -> ints =
  let s1 = std_pbkdf2_hmac32_fast(s, 4064, 4048) in
  let s2 = std_pbkdf2_hmac32_fast(s1, 4072, 0) in
  let s3 = iterate(std_pbkdf2_copy_step, 8, s2, 0, 4048) in
  iterate(std_pbkdf2_xor_w_step, 8, s3, 0, 4040);
```

In `pg_wire_pure_gs_gate.elf` (commit `75843d2d`), rewriting multi-use `let` bindings on `ints` into linear chains reduced the compiled binary from **646 KB to 103,738 B**.

## 2. Precomputed HMAC Midstates in `std/pbkdf2.gs`

Before optimization, `std_pbkdf2_iter_step` called `std_hmac_sha256_run` on every PBKDF2 iteration, which re-validated bytes, re-normalized `K0`, re-initialized `IV[0..7]` and `K[0..63]` twice (linear `std_sha256_k` scan), compressed both identical 64-byte ipad/opad blocks, and converted between bytes and words on every iteration.

The optimized `std/pbkdf2.gs` reuses `std/sha256.gs` and `std/hmac.gs` unchanged and uses `s[4040..4079]` inside the existing `>= 4096`-word ABI:

- `s[4040..4047]`: packed `T_w[0..7]` (8 u32 words stored as i32 bit patterns)
- `s[4048..4055]`: packed `U_w[0..7]`
- `s[4064..4071]`: precomputed HMAC ipad SHA-256 midstate `H[0..7]`
- `s[4072..4079]`: precomputed HMAC opad SHA-256 midstate `H[0..7]`

Key invariant in `std_pbkdf2_hmac32_fast(s, mid_off, w_off)`: copy `w_off -> W[0..7]` (`s[16..23]`) **before** loading `mid_off -> H[0..7]` (`s[0..7]`) so calling with `w_off = 0` (outer hash reading the inner digest directly from `s[0..7]`) is safe.

Per iteration (`j >= 2`), this reduces work from 4 SHA-256 compressions + 2 full `K[0..63]` initializations + 2 byte-validation/packing passes to **2 SHA-256 compressions on packed words**.

## 3. Measured Results (`pg_wire_pure_gs_gate.elf`, 4,096-iter RFC 7677)

| Metric | Baseline (`bc61606`) | Optimized (`std/pbkdf2.gs`) | Delta |
|---|---:|---:|---:|
| Binary size | `103,738 B` | `104,538 B` | `+800 B` |
| Compile (`--det-compile`) | — | `264–427 ms` | `DET=1`, `zero_libc=1` |
| Runtime (`env -i PATH=""`) | `18,172.2 ms` | `1,407.0–1,459.4 ms` | **12.5–12.9x faster** |
| Gate checks (`s[7936..7943]`) | `24/24 PASS` | `24/24 PASS` | bit-exact summary |
| `std/verify_stdlib_suite.elf` | `1622/1622` | `1622/1622` | preserved |
| Edge-case parity vs Python `hashlib` | — | `5/5 PASS` | `c=1,2,4096`, `pw=80B`, `out=40B`, empty |
