# TFTP (RFC 1350 + RFC 2347/2348/2349 OACK) Parser & Security Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **TFTP (RFC 1350)** and **Option Extension / OACK (RFC 2347/2348/2349)** under `selfhost-pure-gs/integrations/tftp-rfc1350-pure-gs/`.

## Capabilities

- **Opcodes & Framing**: strict allowlist `1` RRQ, `2` WRQ, `3` DATA, `4` ACK, `5` ERROR, `6` OACK; case-insensitive mode allowlist (`octet`/`netascii`, rejects `mail`/others); `DATA` payload bounded by negotiated `blksize` (default `512`); exact `ACK` length (`4` B); `ERROR` code `0..7` + NUL-terminated printable ASCII message.
- **Filename Security Guard**: rejects empty filenames, leading `/`, backslash `\`, `..` path traversal segments, embedded NUL, and control bytes (`< 32` or `>= 127`).
- **Option Negotiation (RFC 2347/2348/2349)**: validates `blksize` (`8..1468`), `timeout` (`1..255`), and non-negative canonical `tsize`; rejects duplicate options, unknown options, leading zeros, and missing NUL terminators.
- **Read-Only Policy**: rejects `WRQ` (`2`) when `ro_mode = 1`.

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no nested `iterate`, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile tftp_rfc1350_pure_gs_gate.gs tftp_rfc1350_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` (stdin framing: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`) with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `tftp_rfc1350_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `tftp_rfc1350_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
