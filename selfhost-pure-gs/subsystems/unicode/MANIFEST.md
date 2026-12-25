# Pure-GS Subsystem: `unicode` (`src/selfhost/unicode.gs`)

- **Sources**: unmodified `src/selfhost/unicode.gs` (`35,104 B`, 40 functions)
- **Entrypoint**: `unicode_identifier_valid(s:ints) -> bool` (`--ordinal 32`)
- **Build Flags**: `--ordinal 32 --regions 1 --scalars 0 --geo 1048576,0,0 --scalar-result`
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/unicode.elf` (`149,028 B`)
- **SHA-256**: `f1cb3475d08acdc10e44b06ddbda8eeaadbd55863091301442234dd80b674479`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED 20/20 differential parity** against reference WASM (`src/generated/native-unicode.mjs`, `unicode_identifier_valid`): empty, ASCII identifiers, leading digits, underscores, hyphens, spaces, Cyrillic, Greek, CJK, combining marks, emoji, Latin-ext, surrogates, null codepoint, OOB (`0x110000`), and 64-char mixed identifier.
- **Latency** (`env -i PATH=""`, 20 runs): ELF `min=0.92ms`, `p50=1.316ms`, `max=10.24ms` (WASM `p50=0.016ms`)
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0) || codepoints[len0]` (`i32le`). Output: `i64le(0|1)`.
