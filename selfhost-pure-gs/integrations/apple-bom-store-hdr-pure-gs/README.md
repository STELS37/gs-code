# apple-bom-store-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the Apple macOS Bill of Materials (`.BOM`) big-endian `"BOMStore"` 32-byte header, index block table, and named vars bounds.

## Build & ABI

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile apple_bom_store_hdr_pure_gs_gate.gs apple_bom_store_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: `env -i PATH="" ./apple_bom_store_hdr_pure_gs_gate.elf` with 8-byte LE64 prefix `8192` + `32768` zero bytes on stdin; writes `32768` bytes (`8192` LE32 words) to stdout.
- Summary words `0..7`: `(1, 44, 44, 0, 1, 1, 1, 827149890)` (`"BOM1"`).

## Validation Coverage (`44/44`)

- Header (`0x00..0x1F`): `buf_len >= 32`, exact magic `"BOMStore"`, BE32 `version == 1`, `number_of_blocks` (`0..64`), `index_offset` (`>= 32 && < buf_len`), `index_length` (`>= 4 && <= buf_len - index_offset`), `vars_offset` (`>= 32 && < buf_len`), `vars_length` (`<= buf_len - vars_offset`), all guarded against bit-31 overflow.
- Index table at `index_offset`: BE32 `num_index_entries` (`<= 64`, `4 + n*8 <= index_length`), flat walk verifying each `(addr, len)` fits within `buf_len` (allowing `(0, 0)` null slots).
- Rejects truncation, bad magic, bad version, out-of-range block count, OOB/bit-31 index or vars tables, oversized index entry counts, and OOB/bit-31 block entries.
