# OpenConfig gNMI Protobuf Wire Envelope Guard (`gnmi-proto-pure-gs`)

Standalone deterministic Pure-GS zero-libc gate (`BL-051`) implementing canonical unsigned varint decoding, protobuf wire type allowlist (`0`/`2`), gNMI `Capabilities`/`Get`/`Set`/`Subscribe` framing, `Encoding` allowlist (`0..4`), `PathElem` bounds & duplicate-key guards, and `ro_mode=1` anti-`SetRequest` enforcement.

## Files
- `gnmi_proto_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (`geo=4096`, no recursion, no nested `iterate`)
- `gnmi_proto_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums for all artifacts

## ABI (`geo=4096`)
- Input: `s[2048] = 1196313929` (`"GNMI"`), `s[2049] = op` (`1=gNMI envelope`, `2=varint decode`, `3=PathElem`, `99=selftest`), `s[2050] = len`, `s[2051] = msg_kind` (`1..4`), `s[2052] = ro_mode` (`0/1`), `s[2064..] = raw bytes`
- Output: `s[0]=magic`, `s[1]=ok`, `s[2]=err`, `s[3]=val`, `s[4]=pass`, `s[5]=total`

## Verification
- `DET=true` across 2 independent `gs_driver_p3.elf --det-compile` builds
- `env -i PATH=""` selftest: `44/44 PASS` with 2-run SHA-256 parity
