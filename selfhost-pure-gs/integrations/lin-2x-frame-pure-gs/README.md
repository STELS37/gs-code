# ISO 17987 / LIN 2.x Frame & Security Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **ISO 17987 / LIN 2.x** automotive bus frames under `selfhost-pure-gs/integrations/lin-2x-frame-pure-gs/`.

## Capabilities

- **Framing & PID Parity**: enforces `4 <= buf_len <= 11` (Sync + PID + 1..8 payload bytes + Checksum), `Sync == 0x55`, exact `expected_len == buf_len` match (rejects truncation and trailing garbage), and Protected Identifier parity bits (`P0 = ID0^ID1^ID2^ID4`, `P1 = !(ID1^ID3^ID4^ID5)`).
- **Checksum Verification**: inverted carry-folded sum mod 255 (`t >= 256 ? t - 255 : t`, then `255 - acc`) enforcing **Classic** checksum (data only) for diagnostic/reserved IDs `0x3C..0x3F` and **Enhanced** checksum (PID + data) for `0x00..0x3B`.
- **Security & Diagnostic Guards**: rejects reserved IDs `0x3E`/`0x3F` when `strict_mode = 1`, enforces `data_len == 8` on diagnostic frames `0x3C`/`0x3D`, detects Go-To-Sleep commands (`0x3C` with `00 FF FF FF FF FF FF FF`), and rejects master diagnostic write requests (`0x3C`) when `ro_mode = 1`.

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no nested `iterate`, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile lin_2x_frame_pure_gs_gate.gs lin_2x_frame_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` (stdin framing: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`) with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `lin_2x_frame_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `lin_2x_frame_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
