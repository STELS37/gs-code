# OSPFv2 & LSA Security Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **RFC 2328 OSPFv2** and **RFC 905 / RFC 2328 §B Fletcher-16** LSA checksums under `selfhost-pure-gs/integrations/ospfv2-lsa-guard-pure-gs/`.

## Capabilities

- **OSPFv2 24-byte Header Validator (RFC 2328 §A.3.1)**: enforces `version == 2`, packet `type` in `1..5` (Hello/DBD/LSR/LSU/LSAck), `packetLength` bounds (`>= 24`, `<= max_len`, `<= avail`), non-zero `Router ID`, strict cryptographic auth mode (`AuType == 2`, rejects NULL `0` and plaintext `1` downgrades in strict mode, checks `auth_data_len >= 16` and trailer bounds).
- **Type-Specific Framing Bounds**: Hello (`>= 44`, `DeadInterval >= HelloInterval > 0`), DBD (`>= 32`), LSR (`>= 36`, `(len - 24) % 12 == 0`), LSU (`>= 28`, `1 <= #LSAs <= 16`), LSAck (`>= 44`, `(len - 24) % 20 == 0`).
- **LSA Header & Duplicate Guard (RFC 2328 §A.4.1)**: `LS age <= 3600`, `LS type` allowlist (`1..5, 7`, rejects `0, 6, 8..255`), non-zero `Advertising Router`, rejects reserved sequence number `0x80000000` (byte-wise, no signed i32 bit-31 shifts), `length >= 20` and within packet bounds, iterative duplicate `(LS type, LS ID, AdvRouter)` detection across LSU packets.
- **RFC 905 / RFC 2328 §B Fletcher-16 Checksum**: computes and verifies `c0 == 0 (mod 255)` and `c1 == 0 (mod 255)` over `lsa[2 .. len-1]` (`LS age` excluded per RFC 2328).

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile ospfv2_lsa_guard_pure_gs_gate.gs ospfv2_lsa_guard_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `ospfv2_lsa_guard_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `ospfv2_lsa_guard_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
