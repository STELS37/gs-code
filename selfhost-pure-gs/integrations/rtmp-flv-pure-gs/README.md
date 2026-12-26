# RTMP Chunk Framing & FLV Container Pure-GS Zero-Libc Security Verifier Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for RTMP handshake/chunk framing and FLV container header/tag framing (`selfhost-pure-gs/integrations/rtmp-flv-pure-gs/`). Zero edits to `std/`.

## Scope
- **RTMP**: `C0` version `0x03`, exact `C1`/`C2` 1536 B compact framing check, chunk basic header `fmt` 0..3, 1B/2B/3B `csid` bounds with non-canonical extended `csid` reject, extended timestamp (`0xFFFFFF` + 4B), message type allowlist (`1,2,3,4,5,6,8,9,18,20`), `chunk_size` (`1..16777215`) and `msg_length` overflow guard.
- **FLV**: `FLV\x01` magic, flags (`audio=0x04`/`video=0x01`, reject reserved bits `0xFA`), `DataOffset == 9`, `PreviousTagSize0 == 0`, tag header (`8,9,18`, `StreamID == 0`), exact `DataSize` + trailing `PreviousTagSize == 11 + DataSize` back-pointer guard.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rtmp-flv-pure-gs/rtmp_flv_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rtmp-flv-pure-gs/rtmp_flv_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Verification
- Summary ABI (`env -i PATH=""`): `overall=1 passed=44 total=44 first_fail=0 rtmp=1 flv_hdr=1 flv_tag=1 magic=0x52544d46`
- Determinism: 2x compile identical (`DET=true`), `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, 2-run SHA-256 parity verified.
