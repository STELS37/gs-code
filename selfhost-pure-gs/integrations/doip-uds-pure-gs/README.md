# Pure-GS Zero-Libc ISO 13400-2 DoIP & ISO 14229 UDS Security Guard

Standalone deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/doip-uds-pure-gs/` (zero changes to `std/`, does not duplicate `can-isotp-j1939-pure-gs/`).

## Scope
- **Linear `s:ints`**: strict single-use bindings, zero recursion, bounded `iterate(...)`, no signed `i32` bit-31 shifts.
- **DoIP ISO 13400-2**: 8-byte generic header (`ver=0x02`, `inv=0xFD`, `ver + inv == 0xFF`), payload type allowlist (`0x0001..0x0008`, `0x4001..0x4004`, `0x8001..0x8003`), exact `payload_length` match & anti-DoS cap (`<= 4096`), logical address bounds (`0x0001..0xFFFE`, reject `0x0000`/`0xFFFF`/`SA==TA`).
- **UDS ISO 14229**: strict read-only SID allowlist (`0x10` session `0x01|0x03`, `0x22`, `0x19`, `0x3E`, `0x27`), rejects unsafe programming/write/memory SIDs (`0x2E`, `0x31`, `0x34`, `0x36`, `0x37`, `0x3D`) and programming session `0x10 0x02`, validates negative response `0x7F <sid> <nrc>` bounds (`0x10..0x9F`).

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`DET=true`, `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64: `56186` bytes, `sha256: b43d81aff1e833722629e9b1e8344d21ac57e90fca036e7be58919d38359b71f`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Runtime: `env -i PATH=""`, stdin `<Q 8192 + 32768 zero bytes`, stdout `32768` LE bytes
- Result: `44/44 PASS`, 2-run SHA-256 parity: `ee85a337dc831800c0de2cb70778d353d4fd395621736f95b539788b8656306c`
- Summary ABI: `s[7936..7943] = (overall_ok, passed, 44, last_fail, doip_ok, uds_ok, sec_ok, 1146046800)` (`0x444F4950 "DOIP"`)
