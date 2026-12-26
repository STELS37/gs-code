# BitTorrent Bencode (BEP-3) Parser & Security Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **BitTorrent Bencode (BEP-3)** under `selfhost-pure-gs/integrations/bencode-torrent-pure-gs/`.

## Capabilities

- **Integers (`i<int>e`)**: rejects empty `ie`, bare sign `i-e`, negative zero `i-0e`, leading zeros (`i01e`, `i-01e`), non-digits, unterminated integers, and overflow (`> 999999999`).
- **Byte Strings (`<len>:<bytes>`)**: rejects leading-zero lengths (`01:a`, `00:`), missing colon, length overflow (`> 512`), and truncated payloads.
- **Lists (`l...e`) & Dictionaries (`d...e`)**: enforces closing `e`, rejects odd dictionaries (missing value), stray `e`, and trailing garbage after top-level value.
- **Security Guards**: requires dictionary keys to be byte strings in strictly ascending lexicographical order (rejecting duplicate and unsorted keys), iterative nesting depth cap (`<= 8`), and configurable element budget cap (`<= 32` / `<= 64`).

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile bencode_torrent_pure_gs_gate.gs bencode_torrent_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` (stdin framing: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`) with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `bencode_torrent_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `bencode_torrent_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
