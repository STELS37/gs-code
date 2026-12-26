# warc-iso28500-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for ISO 28500 Web ARChive (`.WARC`) record framing, mandatory header fields, `Content-Length` bounds, and trailing `\r\n\r\n` separators.

## Validated Rules
- Exact version line: `"WARC/1.0\r\n"` or `"WARC/1.1\r\n"`.
- Strict `CRLF` header line framing (`Field-Name: value\r\n`), printable ASCII only (rejecting control bytes and non-ASCII bytes).
- Duplicate mandatory header rejection.
- Mandatory header fields:
  - `WARC-Type` (ISO 28500 allowlist: `warcinfo`, `response`, `resource`, `request`, `metadata`, `revisit`, `conversion`, `continuation`).
  - `WARC-Date` (non-empty printable ASCII).
  - `WARC-Record-ID` (`<urn:uuid:...>`).
  - `Content-Length` (canonical non-negative decimal integer, no leading zeros unless `"0"`, bit-31 safe).
- Payload bounds check (`hdr_end + content_length + 4 <= buf_len`) and exact trailing `\r\n\r\n` separator.
- Multi-record sequential WARC stream parsing.

## Files
- `warc_iso28500_hdr_pure_gs_gate.gs` — Pure-GS S1 validator & 44-vector self-test gate.
- `warc_iso28500_hdr_pure_gs_gate.elf` — Deterministically compiled static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest.

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/warc-iso28500-hdr-pure-gs/warc_iso28500_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/warc-iso28500-hdr-pure-gs/warc_iso28500_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Runtime ABI: stdin is `u64le(8192)` + `32768` zero bytes; stdout is `32768` bytes (`8192 x int32le`).
- `slot[0]` = `0x57415243` (`"WARC"`)
- `slot[1]` = `PASS` (44)
- `slot[2]` = `FAIL` (0)
- `slot[3]` = `TOTAL` (44)
- `slot[4]` = `ALL_OK` (1)
- `slot[300..343]` = per-vector pass flags (sum = 44)
