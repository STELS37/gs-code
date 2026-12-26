# Android DEX Header & Security Verifier (`dex-hdr-pure-gs`)

Autonomous deterministic Pure-GS zero-libc parser and security verifier gate for Android Dalvik Executable (DEX) headers.

## Verified Scope
- Magic `"dex\n"` + ASCII version `"035"`..`"040"` + NUL terminator
- `file_size == buf_len` exact match with overflow guard, `header_size == 0x70`, `endian_tag == 0x12345678` (LE)
- Ordered non-overlapping ID tables (`string_ids`, `type_ids`, `proto_ids`, `field_ids`, `method_ids`, `class_defs`) with `(size == 0) => (off == 0)`, `off >= 0x70`, 4-byte alignment, and anti-bomb cap (`size <= 4096`)
- `data_off`/`data_size` bounds and non-overlap, `map_off` 4-byte alignment inside `data_off..data_end-4`, and `link_size`/`link_off` bounds after `data`

## Properties
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings, no signed i32 bit-31 shifts)
- Compiled with `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Gate summary ABI: `s[7936..7943]` (`overall_ok`, `passed=44`, `total=44`, `first_fail=0`, `magic_hdr_ok`, `endian_map_ok`, `tables_sec_ok`, magic `0x44455830`), per-check flags `s[7944..7987]`
- Verified 2-run SHA-256 parity under `env -i PATH=""`

## Files
- `dex_hdr_pure_gs_gate.gs` — Pure-GS source (44 self-test checks)
- `dex_hdr_pure_gs_gate.elf` — Deterministic static ELF64 binary
- `SHA256SUMS` — SHA-256 manifest
