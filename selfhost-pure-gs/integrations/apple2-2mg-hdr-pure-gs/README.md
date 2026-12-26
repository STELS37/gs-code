# apple2-2mg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Apple II Universal Disk Image `.2mg` (`"2IMG"`) 64-byte headers and data/comment range bounds.

## Scope & Validation Rules

Validates the 64-byte `.2mg` header (`0x00..0x3F`) with bit-31-safe subtraction-checked bounds:

- Exact 4-byte ASCII magic: `"2IMG"` (`0x32 0x49 0x4D 0x47`)
- 4-byte printable ASCII `creator_id` (`0x04..0x07`, `0x20..0x7E`)
- LE16 `header_size == 64` (`0x08..0x09`)
- LE16 `version == 1` (`0x0A..0x0B`)
- LE32 `image_format` (`0x0C..0x0F`) in `{0 (DOS 3.3), 1 (ProDOS), 2 (NIB)}` (bit-31 guarded)
- LE32 `flags` (`0x10..0x13`) and LE32 `prodos_blocks` (`0x14..0x17`)
- LE32 `data_offset >= 64` and `data_len` (`0x18..0x1F`) with bit-31 guards and subtraction-safe `data_offset + data_len <= buf_len`
- LE32 `comment_offset` and `comment_len` (`0x20..0x27`) with bit-31 guards: both `0` or `comment_offset >= 64 && comment_offset + comment_len <= buf_len`

## Build & Verification Artifacts

- Source: `apple2_2mg_hdr_pure_gs_gate.gs`
- Binary: `apple2_2mg_hdr_pure_gs_gate.elf` (`34,698` bytes, static zero-libc ELF64)
- Flags: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true` (2x reproducible build parity)
- Binary SHA-256: `70f82711ffd273e4afd480cd2a96dc76984cb316ef7cd45d7699e8a6ef9ce1c1`
- Self-test: `44/44 PASS` (`FAILS=[]`) under `env -i PATH=""`
- Output header: `magic=0x32494d47` (`"2IMG"`)
- 2-run output parity SHA-256 (`32,768` bytes): `220c5cb4525a6b562bc539a7c00148f9fdd6d623806f8269de4f9a051a8f6fdc`

## Deterministic Build Command

```sh
gs_driver_p3.elf --det-compile \
  apple2_2mg_hdr_pure_gs_gate.gs \
  apple2_2mg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Stdin Format

`struct.pack('<II', 8192, 0) + b'\x00' * 32768`
