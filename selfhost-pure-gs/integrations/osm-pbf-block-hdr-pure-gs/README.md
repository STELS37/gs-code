# osm-pbf-block-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for OpenStreetMap `.osm.pbf` FileBlock BE32 header length, protobuf `BlobHeader` (`type`, optional `indexdata`, `datasize`), and `Blob` framing bounds.

## Checks Enforced
- Sequential FileBlocks consumed to exact EOF with no trailing garbage or truncation.
- BE32 `blob_header_len` strictly in `1..65536` (bit-31 safe high-byte guard).
- Protobuf `BlobHeader`:
  - Field 1 (`0x0A`, wire type 2) `type` required, unique, UTF-8 string in `{"OSMHeader", "OSMData"}`.
  - Field 2 (`0x12`, wire type 2) `indexdata` optional, skipped strictly within `BlobHeader` bounds.
  - Field 3 (`0x18`, wire type 0) `datasize` required, unique, varint in `1..33554432` (overflow-safe max 4 bytes).
  - Unknown tags, wrong wire types, duplicate required fields, and header-relative OOB lengths rejected.
- Block ordering: at least one `"OSMHeader"` followed by at least one `"OSMData"` (`"OSMData"` before `"OSMHeader"` rejected).
- Exact `Blob` payload consumption (`offset + 4 + blob_header_len + datasize <= buf_len`).

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- ABI: `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Magic: `0x4F534D50` (`"OSMP"` = `1330859344`)
- Binary: `osm_pbf_block_hdr_pure_gs_gate.elf` (`344842` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Self-tests: `44/44 PASS` (14 positive, 30 negative)
- 2-run output parity SHA-256 (`env -i PATH=""`): `06ecc930fca605dbeb587be428b378eae74ece64a020002daf72f61b979c4859`
