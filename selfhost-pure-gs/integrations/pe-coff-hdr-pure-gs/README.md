# PE32/PE32+ COFF Header & Security Verifier (`pe-coff-hdr-pure-gs`)

Autonomous deterministic Pure-GS zero-libc parser and security verifier gate for PE32 and PE32+ (COFF) executable headers.

## Verified Scope
- DOS header (`0x5A4D` `"MZ"` magic, `e_lfanew >= 0x40`, 4-byte alignment, overflow/truncation bounds)
- PE signature (`"PE\0\0"`) and COFF header (`Machine` allowlist `0x014C` x86 / `0x8664` x64 / `0xAA64` ARM64, `NumberOfSections` in `1..16`, `SizeOfOptionalHeader` bounds)
- `OptionalHeader` magic (`0x010B` PE32 / `0x020B` PE32+), `NumberOfRvaAndSizes <= 16`, `SizeOfImage > 0`, and DataDirectory RVA/Size bounds
- Section table truncation, `PointerToRawData + SizeOfRawData <= buf_len` overflow checks, flat pairwise raw-range overlap rejection, and strict W^X (`IMAGE_SCN_MEM_WRITE | IMAGE_SCN_MEM_EXECUTE`) enforcement

## Properties
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings, no signed i32 bit-31 shifts)
- Compiled with `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Gate summary ABI: `s[7936..7943]` (`overall_ok`, `passed=44`, `total=44`, `first_fail=0`, `dos_coff_ok`, `opt_dir_ok`, `sec_wx_ok`, magic `0x50453332`), per-check flags `s[7944..7987]`
- Verified 2-run SHA-256 parity under `env -i PATH=""`

## Files
- `pe_coff_hdr_pure_gs_gate.gs` — Pure-GS source (44 self-test checks)
- `pe_coff_hdr_pure_gs_gate.elf` — Deterministic static ELF64 binary
- `SHA256SUMS` — SHA-256 manifest
