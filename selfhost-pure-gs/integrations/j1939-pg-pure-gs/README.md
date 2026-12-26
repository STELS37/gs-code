# J1939 PG & TP Guard (Pure-GS, zero-libc)

Autonomous deterministic Pure-GS zero-libc subsystem implementing SAE J1939 29-bit CAN ID/PGN decoding and Transport Protocol (TP.CM / TP.DT) security validation.

## Files
- `j1939_pg_pure_gs_gate.gs` — strict linear `s:ints` implementation (zero recursion, zero nested `iterate`, zero multi-use linear bindings, single-use `fn __l_N(...)` helpers, 4-byte big-endian CAN ID representation avoiding signed `i32` bit-31 shifts).
- `j1939_pg_pure_gs_gate.elf` — deterministic static zero-libc ELF64 built with `gs_driver_p3.elf --det-compile`.
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Checks Covered (44/44)
- **29-bit CAN ID & PGN decoding**: upper-bound check (`<= 0x1FFFFFFF`), strict reserved `EDP=1` rejection, null source address (`SA=0xFF`) rejection on TP/data frames, exact PDU1 (`PF < 240`, `PS` = DA) and PDU2 (`PF >= 240`, group extension) PGN extraction.
- **TP.CM (`0xEC00`)**: control byte allowlist (`16` RTS, `17` CTS, `19` EndOfMsgAck, `32` BAM, `255` Abort), total message size bounds (`9..1785`), exact packet count match `ceil(size/7)`, oversized/zero-packet/invalid-control rejection.
- **TP.DT (`0xEB00`)**: sequence number bounds (`1..total_pkts`), strict monotonicity, out-of-order/duplicate/overflow rejection.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Runtime: `env -i PATH=""` with 32,776-byte LE stdin (`8192` header + zeros), `RC=0`, 2-run SHA-256 parity
- Output summary word magic: `1244739909` (`0x4A313935`, `J195`), `overall_ok=1`, `id_ok=1`, `cm_ok=1`, `dt_ok=1`, `44/44 PASS`
- ELF64 size:  B
- ELF64 SHA-256: ``
