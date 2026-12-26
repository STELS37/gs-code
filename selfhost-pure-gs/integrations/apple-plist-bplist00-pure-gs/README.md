# apple-plist-bplist00-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the Apple Binary Property List (`bplist00`) 8-byte header, 32-byte trailer, and offset table bounds.

## Build & ABI

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile apple_plist_bplist00_pure_gs_gate.gs apple_plist_bplist00_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: `env -i PATH="" ./apple_plist_bplist00_pure_gs_gate.elf` with 8-byte LE64 prefix `8192` + `32768` zero bytes on stdin; writes `32768` bytes (`8192` LE32 words) to stdout.
- Summary words `0..7`: `(1, 44, 44, 0, 1, 1, 1, 827084866)` (`"BPL1"`).

## Validation Coverage (`44/44`)

- Header & framing: `buf_len >= 40`, leading 8-byte ASCII magic `"bplist00"`.
- 32-byte trailer (`buf_len - 32 .. buf_len - 1`): 6 zeroed unused bytes, `offset_int_size` in `{1, 2, 4, 8}`, `object_ref_size` in `{1, 2, 4, 8}`, BE64 `num_objects` (`high32 == 0`, `1 <= low32 <= 256`), BE64 `top_object` (`high32 == 0`, `low32 < num_objects`), BE64 `offset_table_offset` (`high32 == 0`, `>= 8`, `offset_table_offset + num_objects * offset_int_size == buf_len - 32`).
- Flat offset table walk verifying every entry lies in `[8, offset_table_offset)` across `offset_int_size` 1, 2, 4, and 8.
- Rejects truncation, bad magic, non-zero unused bytes, invalid int/ref sizes, out-of-range/bit-31 `num_objects`, `top_object`, `offset_table_offset`, misaligned offset table, and out-of-bounds object offsets.
