# RFC 4666 M3UA / SIGTRAN Pure-GS Guard (`m3ua-sigtran-pure-gs`)

Standalone deterministic Pure-GS zero-libc security verifier and parser for RFC 4666 M3UA / SIGTRAN messages.

- Source: `m3ua_sigtran_pure_gs_gate.gs`
- Binary: `m3ua_sigtran_pure_gs_gate.elf` (static zero-libc ELF64, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: 56 deterministic test vectors covering 8-byte common header (`ver=1`, `reserved=0`, class/type allowlist for MGMT/TRANSFER/SSNM/ASPSM/ASPTM/RKM`, aligned exact `message_length`), 4-byte padded TLV parameter bounds, zero-padding enforcement, unknown/duplicate mandatory parameter rejection, `Protocol Data` (`0x0210`) fixed 12-byte OPC/DPC/SI/NI/MP/SLS + non-empty payload guards, and class-specific mandatory parameter checks.
- Strict linear `s:ints` without recursion or signed i32 bit-31 shifts.
- Verified with `env -i PATH=""` and 2-run SHA-256 parity.
