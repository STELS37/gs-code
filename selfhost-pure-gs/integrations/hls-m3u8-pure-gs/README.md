# HLS M3U8 RFC 8216 Pure-GS Zero-Libc Security Verifier Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for RFC 8216 HLS M3U8 playlists (`selfhost-pure-gs/integrations/hls-m3u8-pure-gs/`). Zero edits to `std/`.

## Scope
- **Playlist structure**: `#EXTM3U` ASCII prefix & line-1 enforcement, `#EXT-X-VERSION` `1..12` (no duplicates), `#EXT-X-TARGETDURATION > 0` (no duplicates), `#EXTINF` duration `<= TARGETDURATION`, reject negative durations, reject mixing Master (`#EXT-X-STREAM-INF`) and Media (`#EXTINF`), segment cap `<= 64`.
- **`#EXT-X-KEY` guard**: strict `METHOD` allowlist (`NONE`, `AES-128`, `SAMPLE-AES`), require `URI` when `METHOD != NONE`, validate IV flag.
- **URI security guards**: reject empty URIs, control bytes/CRLF/NUL/DEL injection, `file://`, `gopher://`, `../` path traversal, loopback (`127.`), and IMDS (`169.254.`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hls-m3u8-pure-gs/hls_m3u8_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hls-m3u8-pure-gs/hls_m3u8_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Verification
- Summary ABI (`env -i PATH=""`): `overall=1 passed=44 total=44 first_fail=0 pl=1 key=1 uri=1 magic=0x484c5338`
- Determinism: 2x compile identical (`DET=true`), `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, 2-run SHA-256 parity verified.
