# Pure-GS Zero-Libc IEEE 802.1AB LLDP TLV Guard

Standalone deterministic zero-libc Pure-GS subsystem under `selfhost-pure-gs/integrations/lldp-cdp-pure-gs/`.
Zero edits to `std/`.

## Artifacts
- `lldp_cdp_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, pure `iterate(...)` loops).
- `lldp_cdp_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — SHA-256 digests for all files in this directory.

## Coverage (42/42 PASS)
- **Group 1 (`g1`, checks 1..14):** IEEE 802.1AB 7-bit type / 9-bit length decoding, mandatory first-3 order (`Chassis ID` → `Port ID` → `TTL` with `len==2`), 9-bit length > 255, TTL bounds.
- **Group 2 (`g2`, checks 15..28):** Mandatory terminating `End of LLDPDU` (`type=0, len=0`), non-zero `End`, trailing bytes after `End`, duplicate mandatory TLV rejects, Chassis/Port subtype bounds (`1..7`), truncated/overflow TLV rejects.
- **Group 3 (`g3`, checks 29..42):** Printable ASCII sanitization (reject NUL/CR/LF/ESC/DEL in string TLVs), reserved TLV type reject, `System Capabilities`/`Management Address` length checks, org-specific non-zero OUI guard, TLV count DoS cap (`<= 32`).

## Verification
- Compile: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/lldp-cdp-pure-gs/lldp_cdp_pure_gs_gate.gs selfhost-pure-gs/integrations/lldp-cdp-pure-gs/lldp_cdp_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime (`env -i PATH=""`): `overall_ok=1 passed=42 total=42 last_fail=0 g1=1 g2=1 g3=1 magic=0x4c4c4450`
- ELF64 SHA-256: ``
- 2-run output SHA-256 parity (`32,768 B`): ``
