# Pure-GS Zero-Libc RFC 2661 L2TPv2 & RFC 1661 PPP/LCP Guard

Standalone deterministic zero-libc Pure-GS subsystem under `selfhost-pure-gs/integrations/l2tp-ppp-pure-gs/`.
Zero edits to `std/`.

## Artifacts
- `l2tp_ppp_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, pure `iterate(...)` loops).
- `l2tp_ppp_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — SHA-256 digests for all files in this directory.

## Coverage (42/42 PASS)
- **Group 1 (`g1`, checks 1..16):** RFC 2661 L2TPv2 control/data headers (`ver=2`, `T/L/S/O/P` flags, reserved bits, exact declared length, tunnel/session ID and offset bounds).
- **Group 2 (`g2`, checks 17..28):** L2TPv2 AVP TLV framing (`len>=6`, `M`/`H` flags, reserved bits, zero-length/overflow/trailing rejects, unknown mandatory `M=1` AVP reject, hidden AVP minimum length).
- **Group 3 (`g3`, checks 29..42):** RFC 1661 PPP protocol framing & LCP `Configure-Request` option TLV parsing (`MRU` 68..1500, `Magic-Number` non-zero, `Auth-Protocol` strict-mode `PAP` `0xC023` downgrade reject vs `CHAP`/`EAP`).

## Verification
- Compile: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/l2tp-ppp-pure-gs/l2tp_ppp_pure_gs_gate.gs selfhost-pure-gs/integrations/l2tp-ppp-pure-gs/l2tp_ppp_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime (`env -i PATH=""`): `overall_ok=1 passed=42 total=42 last_fail=0 g1=1 g2=1 g3=1 magic=0x4c325450`
- ELF64 SHA-256: ``
- 2-run output SHA-256 parity (`32,768 B`): ``
