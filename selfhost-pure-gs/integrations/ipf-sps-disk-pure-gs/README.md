# SPS/CAPS (.ipf) Amiga Floppy Disk Image Pure-GS Zero-Libc Guard Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for SPS/CAPS `.ipf` chunk framing, CRC32 header fields, and `INFO` metadata bounds.

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings via `fn __l_*` helpers).
- Flat iterative chunk walker (cap `<= 16` chunks): 12-byte BE header `{type[4], length:BE32, crc32:BE32}`.
- Framing & type guards:
  - First chunk must be `"CAPS"`.
  - Allowed chunk types: `{"CAPS", "INFO", "IMGE", "DATA"}`.
  - Reject bit-31 length, `length < 12`, out-of-bounds length, and trailing garbage (`pos == buf_len`).
- `INFO` chunk guards (`length >= 36`, bit-31 rejected on all metadata BE32 fields):
  - `media_type == 1`, `encoder_type` in `{1, 2}`.
  - `track_min <= track_max <= 83`, `side_min <= side_max <= 1`.

## Artifacts
- `ipf_sps_disk_pure_gs_gate.gs` — Pure-GS source (44 self-tests: 16 framing/CAPS/length + 14 overflow/type/INFO-media-encoder + 14 track/side/chunk-cap).
- `ipf_sps_disk_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Summary ABI at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x49504631)`.
- 2-run SHA-256 parity under `env -i PATH=""`: ``.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ipf-sps-disk-pure-gs/ipf_sps_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ipf-sps-disk-pure-gs/ipf_sps_disk_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
(cd selfhost-pure-gs/integrations/ipf-sps-disk-pure-gs && sha256sum -c SHA256SUMS)
```
