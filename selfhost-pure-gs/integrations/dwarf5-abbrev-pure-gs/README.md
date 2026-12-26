# dwarf5-abbrev-pure-gs

Standalone deterministic Pure-GS zero-libc DWARF v5 Compilation Unit Header & `.debug_abbrev` security verifier gate (`BL-051`).

## Coverage
- **CU Header (32-bit mode):** reject reserved/DWARF64 `unit_length >= 0xFFFFFFF0`, exact `4 + unit_length == buf_len`, `version == 5`, `unit_type` allowlist (`0x01..0x06`), `address_size` in `{4, 8}`, `debug_abbrev_offset` bounds.
- **Canonical ULEB128 decoder:** unrolled max 4 bytes (28-bit unsigned, zero bit-31 shifts), rejects truncation, overlong encodings, and overflow.
- **`.debug_abbrev` FSM:** single flat `iterate` (zero nested `iterate`, zero recursion), non-zero `abbrev_code <= 511`, O(1) duplicate code rejection, `tag` in `1..0xFFFF`, `has_children` in `{0, 1}`, attribute spec `(name, form)` count cap `<= 32`, strict `(0, 0)` pair and trailing-garbage checks.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dwarf5-abbrev-pure-gs/dwarf5_abbrev_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dwarf5-abbrev-pure-gs/dwarf5_abbrev_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
sha256sum -c selfhost-pure-gs/integrations/dwarf5-abbrev-pure-gs/SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes, summary `<8i` at byte offset `31744` (`magic = 1146569013` / `0x44574135` `"DWA5"`), 42 per-check flags at word indices `7944..7985`.
