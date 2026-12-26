# NTPv4 / SNTP Security Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **RFC 5905 NTPv4 / SNTP** and **RFC 7822** extension field framing under `selfhost-pure-gs/integrations/ntpv4-sntp-pure-gs/`.

## Capabilities

- **NTPv4 48-byte Header (RFC 5905)**: validates `len >= 48` and `len <= max_len`, `VN` in `3..4`, `Mode` allowlist (`3=client`, `4=server`), rejects `Mode=6` (control) and `Mode=7` (private/`monlist`) for anti-amplification, enforces `Stratum` in `0..15` (rejects `>= 16`), `Poll` in `4..17`, signed `Precision` sanity bounds (`-30..0`), `Root Delay` / `Root Dispersion` integer-second caps (`<= 16s`).
- **Kiss-o'-Death (`KoD`) & Timestamp Guard**: detects `RATE`, `DENY`, and `RSTR` KoD responses when `Stratum == 0` on server replies (and rejects unknown `Stratum == 0` in strict mode), and rejects all-zero `Transmit Timestamp` on active server replies (`Mode == 4, Stratum >= 1`).
- **RFC 7822 Extension Fields**: iterative validation (capped at `<= 4` extensions) enforcing 4-byte alignment, header/bounds checks, and strict minimum length (`>= 16` bytes) in RFC 7822 strict mode.

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile ntpv4_sntp_pure_gs_gate.gs ntpv4_sntp_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `ntpv4_sntp_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `ntpv4_sntp_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
