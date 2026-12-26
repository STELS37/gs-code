# srv6-srh-pure-gs

Autonomous deterministic Pure-GS zero-libc strict parser and security guard for:
- **RFC 8754** IPv6 Segment Routing Header (SRH)
- **RFC 8986** SRv6 SID prefix bounds

## Build & ABI
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Strict linear `s:ints`, zero recursion, zero libc, zero bit-31 signed shifts.
- Stdin: `uint64_le(8192) + 8192 * int32_le(0)` (32,776 B).
- Stdout: `8192 * int32_le` (32,768 B). Summary at words `7936..7943` (`magic=1397904950`, `overall_ok`, `pass`, `total`, `srh_ok`, `sec_ok`, `tlv_ok`, `prefix_ok`). Per-test pass flags at words `7944..7987`.

## Enforced Checks (44/44)
- **Base header & bounds**: exact 8-byte header, `routing_type == 4`, `hdr_ext_len` even & `>= 2`, exact `total_len == buf_len` (reject truncation & trailing garbage), `(last_entry + 1) * 2 <= hdr_ext_len`, `segments_left <= last_entry`, `flags == 0` in strict mode, max segments cap `<= 8`.
- **SID security guards**: reject `::` (unspecified), `::1` (loopback), `ff00::/8` (multicast), and duplicate consecutive SIDs (anti-amplification/loop).
- **TLV bounds**: 8-byte section alignment, `Pad1` (0), `PadN` (1) zero-padding check, `HMAC` (5) exact 36-byte length when `key_id` is non-zero & no duplicate HMAC TLV, strict unknown TLV rejection.
- **RFC 8986 prefix bounds**: reject link-local `fe80::/10`, IPv4-mapped `::ffff:0:0/96`, zero locator, and optional configured 4-byte locator prefix enforcement.

## Verified Metrics
- ELF64 size:  B
- ELF64 SHA-256: ``
- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- `env -i PATH=""`: `RC1=0 RC2=0`, 2-run stdout SHA-256 parity ``
- Self-tests: `44/44 PASS`
