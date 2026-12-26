# Novell NetWare Loadable Module (`.NLM`) Header Validator (Pure-GS zero-libc)

Task: `GS-CODE-PURE-GS-NOVELL-NETWARE-NLM-GUARD-CLOSURE`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for Novell NetWare Loadable Module (`.NLM`) 128-byte headers (`0x00..0x7F`).

## Files
- `novell_netware_nlm_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, flat `iterate()`, zero nested `iterate`, no bit-31 signed `i32` shifts, avoids reserved keyword `record`).
- `novell_netware_nlm_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- **Framing & signature (`0x00..0x17`)**: requires `buf_len >= 128` and exact 24-byte signature `"NetWare Loadable Module\x1A"`.
- **Version (`0x18..0x1B`)**: LE32 `version` checked against bit-31 overflow and constrained to `1..6`.
- **Module name (`0x1C..0x29`)**: length-prefixed printable ASCII (`len` in `1..13`, bytes `0x20..0x7E`).
- **Section spans (`0x2A..0x45`)**: bit-31 overflow checks and overflow-safe bounds (`off >= 128`, `off <= buf_len`, `len <= buf_len - off` when `len > 0`) for `code_offset`/`code_length`, `data_offset`/`data_length`, and `custom_offset`/`custom_length`; anti-bomb check on `uninit_data_size <= 16777216`.
- **Result ABI** (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x4E4C4D31)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: ``
