# JVM `.class` File Header & Constant Pool Verifier (`jvm-class-hdr-pure-gs`)

Autonomous deterministic Pure-GS zero-libc parser and security verifier gate for Java Virtual Machine `.class` files.

## Verified Scope
- Big-endian magic `0xCAFEBABE`, `major_version` allowlist `45..68` (Java 1.1..24), `minor_version` check (`0` or `65535` preview when `major >= 56`)
- `constant_pool_count` anti-DoS bounds (`2 <= cp_count <= 64`)
- Single-pass byte-level constant pool state machine (zero nested `iterate`) covering all 14 valid tags (`1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 18`), double-slot `Long`/`Double` overflow checks, embedded NUL rejection in `CONSTANT_Utf8`, `MethodHandle` `ref_kind` `1..9` bounds, and CP index bounds (`1..cp_count-1`)
- Exact footer bounds (`access_flags`, `this_class` in `1..cp_count-1`, `super_class` in `0..cp_count-1`) rejecting truncation and trailing garbage

## Properties
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings, no signed i32 bit-31 shifts)
- Compiled with `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Gate summary ABI: `s[7936..7943]` (`overall_ok`, `passed=44`, `total=44`, `first_fail=0`, `hdr_ver_ok`, `cp_tags_ok`, `sec_idx_ok`, magic `0x4A564D43`), per-check flags `s[7944..7987]`
- Verified 2-run SHA-256 parity under `env -i PATH=""`

## Files
- `jvm_class_hdr_pure_gs_gate.gs` — Pure-GS source (44 self-test checks)
- `jvm_class_hdr_pure_gs_gate.elf` — Deterministic static ELF64 binary
- `SHA256SUMS` — SHA-256 manifest
