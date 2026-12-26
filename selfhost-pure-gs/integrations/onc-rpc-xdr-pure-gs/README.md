# RFC 5531 ONC RPC v2 & RFC 4506 XDR Guard (`onc-rpc-xdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc gate (`BL-051`) implementing RFC 5531 ONC RPC v2 Record Marking (fragment length cap `<= 4096`, `rpcvers == 2`, `mtype` CALL/REPLY, `reply_stat`, `accept_stat` allowlist `0..5`, `opaque_auth` flavor allowlist `0`/`1`/`6` with length cap `<= 400`) and RFC 4506 XDR 4-byte aligned opaque/string zero-padding and printable ASCII verification.

## Files
- `onc_rpc_xdr_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (`geo=4096`, no recursion, no nested `iterate`)
- `onc_rpc_xdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums for all artifacts

## ABI (`geo=4096`)
- Input: `s[2048] = 1330794563` (`"ORPC"`), `s[2049] = op` (`1=ONC RPC v2 RM+header`, `2=XDR opaque`, `3=XDR string`, `99=selftest`), `s[2050] = len`, `s[2064..] = raw bytes`
- Output: `s[0]=magic`, `s[1]=ok`, `s[2]=err`, `s[3]=val`, `s[4]=pass`, `s[5]=total`

## Verification
- `DET=true` across 2 independent `gs_driver_p3.elf --det-compile` builds
- `env -i PATH=""` selftest: `44/44 PASS` with 2-run SHA-256 parity
