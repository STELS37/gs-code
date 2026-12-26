# wii-save-bin-pure-gs

Deterministic Pure-GS zero-libc static ELF64 validator for Nintendo Wii `data.bin` encrypted save `Bk` backup-header descriptors (128-byte slice `0x00..0x7F` mapped from `0xF0C0..0xF13F`).

## Validated Rules
- **Buffer bounds**: `128 <= buf_len <= 16777216`.
- **`0x00..0x03` BE32 `hdr_size`**: must equal `0x00000070` (`112`).
- **`0x04..0x05` BE16 `magic`**: must equal `0x426B` (`"Bk"`).
- **`0x06..0x07` BE16 `version`**: must equal `0x0001`.
- **`0x08..0x0B` BE32 `ng_id`**: non-zero.
- **`0x0C..0x0F` BE32 `num_files`**: `1..1024`.
- **`0x10..0x13` BE32 `size_of_files`**: `>= 1`, bit-31 clear (`< 2^31`).
- **`0x1C..0x1F` BE32 `total_size`**: `>= size_of_files`, bit-31 clear (`< 2^31`).
- **`0x20..0x27` 8-byte `title_id`**: non-zero.
- **`0x50..0x7F` reserved padding**: all 48 bytes must be `0x00`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/wii-save-bin-pure-gs/wii_save_bin_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/wii-save-bin-pure-gs/wii_save_bin_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header at `s[7936..7943]`: `(all_ok, passed, total=44, first_fail_1based, det=1, zero_libc=1, ver=1, magic=0x57494901)`.
