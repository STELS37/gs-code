# wg-handshake-pure-gs

Standalone deterministic Pure-GS zero-libc WireGuard message framing verifier, Noise_IKpsk2 handshake state machine, RFC 6479-style 2048-packet anti-replay sliding window bitmap, and MAC1/MAC2 cookie guard (`GS-CODE-PURE-GS-WIREGUARD-NOISE-IK-STATE-CLOSURE`).

Built with strict single-use linear `s:ints` (no recursion, no multi-use `ints` bindings) and zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Artifacts

- `wg_handshake_pure_gs_gate.gs` — Pure-GS source (38 checks: framing, MAC1/MAC2 cookie guard, 2048-packet anti-replay window, Noise_IKpsk2 state machine, TAI64N monotonic replay guard)
- `wg_handshake_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums for `README.md`, `wg_handshake_pure_gs_gate.elf`, and `wg_handshake_pure_gs_gate.gs`

## Build

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/wg-handshake-pure-gs/wg_handshake_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/wg-handshake-pure-gs/wg_handshake_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 755 selfhost-pure-gs/integrations/wg-handshake-pure-gs/wg_handshake_pure_gs_gate.elf
```

## Verify

```sh
sha256sum -c selfhost-pure-gs/integrations/wg-handshake-pure-gs/SHA256SUMS
readelf -l selfhost-pure-gs/integrations/wg-handshake-pure-gs/wg_handshake_pure_gs_gate.elf | grep -c INTERP || true
readelf -d selfhost-pure-gs/integrations/wg-handshake-pure-gs/wg_handshake_pure_gs_gate.elf | grep -cE 'Dynamic section|\(NEEDED\)' || true
```

Run twice under `env -i PATH=""` with stdin `struct.pack("<Q", 8192) + bytes(32768)`:

- Expected exit code: `0`
- Expected stdout length: `32768` bytes (`8192` little-endian `i32` words)
- Expected summary `s[7936..7943]`: `(1, 38, 38, 0, 1, 1, 1, 1464290889)` (`magic = 0x57474E49`, `"WGNI"`)
- Expected per-check flags `s[7944..7981]`: `38/38` equal to `1`

## Region ABI (`8192` `i32` words)

- `s[0..255]` — WireGuard message byte buffer
- `s[256..287]` — expected MAC1 (16 B) and MAC2 (16 B)
- `s[300..311]` / `s[320..331]` — last accepted and incoming TAI64N timestamps (12 B big-endian)
- `s[352..415]` — anti-replay sliding window bitmap (`64 × 32-bit = 2048` packets)
- `s[416..447]` — framing, anti-replay, MAC, TAI64N, and state machine registers
- `s[7936..7943]` — summary `(overall_ok, passed, total, last_fail, msg_ok, ar_ok, sm_ok, magic)`
- `s[7944..7981]` — per-check `PASS(1)/FAIL(0)` flags for checks `1..38`

## Coverage (38 Checks)

- **Checks 1–14 (Framing):** Type 1 Initiation (148 B), Type 2 Response (92 B), Type 3 Cookie Reply (64 B), Type 4 Transport Data (`>= 32 B`, 16 B tag); rejects bad types, non-zero reserved bytes, truncation, and oversized handshake frames.
- **Checks 15–19 (MAC1/MAC2 Cookie Guard):** validates MAC1, rejects mismatch, enforces MAC2 when under load (`cookie_mode=1`), and rejects zero `receiver_idx` on Cookie Reply.
- **Checks 20–29 (Anti-Replay Sliding Window, 2048 packets):** accepts initial/sequential/jump/out-of-order packets, rejects duplicates, too-old packets (`diff >= 2048`), negative counters, and max/wrap counter.
- **Checks 30–38 (Noise_IKpsk2 State Machine & TAI64N Guard):** `INIT -> MSG1_SENT/MSG1_RECV -> ESTABLISHED -> REKEY`, rejects invalid transitions, and rejects TAI64N replay or rollback.
