# OpenEXR Image Header Security Verifier (`openexr-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc gate (`BL-051`) implementing strict flat-state-machine validation of OpenEXR headers (`0x01312F76` LE magic, `version == 2`, reserved flag guard, short/long attribute name limits, duplicate attribute rejection, LE32 size bounds, terminating `0x00`, mandatory `compression`/`lineOrder`/`dataWindow`/`displayWindow`/`channels`, anti-bomb Box2i `1..16384`, and `chlist` pixel type allowlist `0..2`).

## Files
- `openexr_hdr_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (`geo=4096`, no recursion, no nested `iterate`)
- `openexr_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums for all artifacts

## ABI (`geo=4096`)
- Input: `s[2048] = 1163416136` (`"EXRH"`), `s[2049] = op` (`1=validate header`, `99=selftest`), `s[2050] = len`, `s[2064..] = raw bytes`
- Output: `s[0]=magic`, `s[1]=ok`, `s[2]=err`, `s[3]=val` (attribute count), `s[4]=pass`, `s[5]=total`

## Verification
- `DET=true` across 2 independent `gs_driver_p3.elf --det-compile` builds
- `env -i PATH=""` selftest: `44/44 PASS` with 2-run SHA-256 parity
