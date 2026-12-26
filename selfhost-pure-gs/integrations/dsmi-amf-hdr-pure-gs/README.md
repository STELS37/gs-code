# DSMI/DMP AMF Header Pure-GS Zero-Libc Guard Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for the DSMI/DMP Advanced Module Format (`.amf`) header, channel remap table, order/track indices, and trailing `track_size` bounds.

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings via `fn __l_*` helpers).
- Framing: `buf_len >= 43`, exact 3-byte ASCII magic `"AMF"` (`41 4D 46`), `version` in `[10, 14]`.
- Bounds: `1 <= num_samples <= 64`, `1 <= num_orders <= 128`, `1 <= num_tracks <= 256`, `1 <= num_channels <= 32`.
- Security guards:
  - Printable ASCII (`0x20..0x7E`) or NUL (`0x00`) 32-byte song title.
  - For `version >= 13`: `bpm` in `[32, 255]` and `speed` in `[1, 31]`.
  - `channel_remap[num_channels]` entries `<= 31` or `255` (disabled).
  - Order/track table LE16 indices `<= num_tracks`.
  - Trailing LE16 `track_size` non-zero and strictly within buffer bounds.

## Artifacts
- `dsmi_amf_hdr_pure_gs_gate.gs` — Pure-GS source (44 self-tests: 16 framing/header + 14 title/counts/bpm + 14 speed/remap/order/track_size).
- `dsmi_amf_hdr_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Summary ABI at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x414D4631)`.
- 2-run SHA-256 parity under `env -i PATH=""`: ``.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dsmi-amf-hdr-pure-gs/dsmi_amf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dsmi-amf-hdr-pure-gs/dsmi_amf_hdr_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
(cd selfhost-pure-gs/integrations/dsmi-amf-hdr-pure-gs && sha256sum -c SHA256SUMS)
```
