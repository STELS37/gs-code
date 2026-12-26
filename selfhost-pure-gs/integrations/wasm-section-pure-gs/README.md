# WebAssembly v1 Binary Section Pure-GS Zero-Libc Security Guard

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the WebAssembly v1 binary module format (`wasm_section_pure_gs_gate.{gs,elf}`).

- **Header & framing:** exact `\0asm` magic (`0x00 0x61 0x73 0x6D`), exact LE32 version `1` (`0x01 0x00 0x00 0x00`), max module size cap `<= 65536 B`, canonical unsigned LEB128 decoder (rejects truncation, overlong non-canonical encodings, and i32 overflow), exact section payload bounds.
- **Section & security guards:** section ID allowlist `0..12`, strict monotonic ordering of non-custom sections (`DataCount (12)` precedes `Code (10)`, `Data (11)` follows `Code (10)`), duplicate standard section rejection, non-empty printable ASCII custom section name (`1..64 B`), section count cap `<= 24`.
- **ABI:** `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`; summary tuple at `s[7936..7943]` (`magic = 0x5741534d` `"WASM"`).
- **Verification:** `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `46/46 PASS`, 2-run SHA-256 parity under `env -i PATH=""`.
