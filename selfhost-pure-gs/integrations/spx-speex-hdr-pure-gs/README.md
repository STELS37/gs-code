# Xiph Speex 80-Byte Header Pure-GS Zero-Libc Guard Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for the 80-byte Xiph Speex audio header.

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings via `fn __l_*` helpers).
- Framing: `buf_len >= 80`, exact 8-byte ASCII magic `"Speex   "`.
- Version string: 20 bytes printable ASCII (`0x20..0x7E`) or NUL (`0x00`).
- Field & security guards (bit-31 rejected on all LE32 fields):
  - `speex_version_id >= 1`, `header_size == 80`, `rate` in `[8000, 48000]`, `mode` in `{0, 1, 2}`.
  - `mode_bitstream_version >= 1`, `nb_channels` in `{1, 2}`, `bitrate <= 64000`.
  - `frame_size` in `[1, 1024]`, `vbr` in `{0, 1}`, `frames_per_packet` in `[1, 16]`.
  - `extra_headers <= 64`, `reserved1 == 0`, `reserved2 == 0`.

## Artifacts
- `spx_speex_hdr_pure_gs_gate.gs` — Pure-GS source (44 self-tests: 16 framing/magic/version/bit-31 + 14 version_id/header_size/rate/mode/channels + 14 bitrate/frame_size/vbr/fpp/extra/reserved).
- `spx_speex_hdr_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Summary ABI at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x53505831)`.
- 2-run SHA-256 parity under `env -i PATH=""`: ``.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/spx-speex-hdr-pure-gs/spx_speex_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/spx-speex-hdr-pure-gs/spx_speex_hdr_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
(cd selfhost-pure-gs/integrations/spx-speex-hdr-pure-gs && sha256sum -c SHA256SUMS)
```
