# HL7 v2.x MLLP Strict Parser & Security Verifier (`hl7v2-mllp-pure-gs`)

Standalone deterministic Pure-GS zero-libc gate (`BL-051`) implementing strict MLLP framing (`0x0B` VT start, `0x1C 0x0D` FS+CR end) and HL7 v2.x segment/encoding/escape security verification.

## Files
- `hl7v2_mllp_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (`geo=4096`, no recursion, no nested `iterate`)
- `hl7v2_mllp_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums for all artifacts

## ABI (`geo=4096`)
- Input: `s[2048] = 1212954445` (`"HL7M"`), `s[2049] = op` (`1=full MLLP+HL7v2`, `2=MLLP framing`, `3=HL7v2 payload`, `99=selftest`), `s[2050] = len`, `s[2064..] = raw bytes`
- Output: `s[0]=magic`, `s[1]=ok`, `s[2]=err`, `s[3]=val` (segment count), `s[4]=pass`, `s[5]=total`

## Verification
- `DET=true` across 2 independent `gs_driver_p3.elf --det-compile` builds
- `env -i PATH=""` selftest: `46/46 PASS` with 2-run SHA-256 parity
