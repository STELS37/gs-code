# SMPTE 268M DPX Header Pure-GS Zero-Libc Guard

Standalone deterministic Pure-GS zero-libc parser and anti-bomb security verifier for SMPTE 268M DPX (Digital Picture Exchange) image headers (`"SDPX"` BE / `"XPDS"` LE).

## Artifacts
- `dpx_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, zero signed i32 bit-31 shifts, zero external imports).
- `dpx_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksum manifest (`3/3 OK`).

## Verification Scope (42/42 PASS)
1. **File Info framing**: `buf_len >= 1664`, exact 4-byte magic `"SDPX"` (BE) or `"XPDS"` (LE), `1664 <= offset_to_image_data <= buf_len`, strict `total_file_size == buf_len`, `version` strictly `"V1.0\0\0\0\0"` or `"V2.0\0\0\0\0"`.
2. **Image Info & anti-bomb guards**: `orientation` in `0..7`, `number_of_elements` in `1..8`, `1 <= pixels_per_line <= 16384`, `1 <= lines_per_element <= 16384`, element 0 `bit_depth` allowlist `{1, 8, 10, 12, 16, 32, 64}`, `packing` in `{0, 1, 2}`, `encoding` in `{0, 1}`.

## Compile & Run
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dpx-hdr-pure-gs/dpx_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dpx-hdr-pure-gs/dpx_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: `struct.pack("<Q", 8192) + bytes(32768)` under `env -i PATH=""`.
Output summary header at `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1146116145)` (`"DPX1"`).
