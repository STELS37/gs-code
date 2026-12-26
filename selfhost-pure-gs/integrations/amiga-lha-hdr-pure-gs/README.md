# amiga-lha-hdr-pure-gs

Deterministic Pure-GS zero-libc static ELF64 validator for Amiga/DOS LHA (`.lha`/`.lzh`) level-0/1 archive headers, checksums, compression method allowlist, and traversal-safe filenames.

## Validated Rules
- **`buf[0]` `header_size`**: `0` accepted as EOF marker; otherwise `>= 21` and `2 + header_size <= buf_len`.
- **`buf[1]` `header_checksum`**: matches `sum(buf[2 .. 2+header_size-1]) & 0xFF`.
- **`buf[2..6]` method**: allowlist `-lh0-`, `-lh1-`, `-lh4-`, `-lh5-`, `-lh6-`, `-lh7-`, `-lzs-`, `-lz4-`, `-lz5-`.
- **`buf[7..14]` sizes**: LE32 `compressed_size` and `original_size` with bit-31 clear; verifies `2 + header_size + compressed_size <= buf_len`.
- **`buf[20]` `level`**: `0` or `1`.
- **`buf[21..]` filename**: `name_len >= 1`, fits inside `header_size`, printable ASCII (`0x20..0x7E`), rejects `/`, `\`, and `..`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/amiga-lha-hdr-pure-gs/amiga_lha_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/amiga-lha-hdr-pure-gs/amiga_lha_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header at `s[7936..7943]`: `(all_ok, passed, total=44, first_fail_1based, det=1, zero_libc=1, ver=1, magic=0x4C484101)`.
