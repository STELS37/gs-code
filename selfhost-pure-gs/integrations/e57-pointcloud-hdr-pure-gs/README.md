# e57-pointcloud-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the **ASTM E2807 `.E57`** 3D point cloud 48-byte file header (`0x00..0x2F`).

## Scope

Validates the little-endian 48-byte ASTM E57 header:

- `0x00..0x07`: exact 8-byte ASCII magic `"ASTM-E57"`
- `0x08..0x0B`: LE32 `major_version == 1`
- `0x0C..0x0F`: LE32 `minor_version == 0`
- `0x10..0x17`: LE64 `file_physical_length` (`high32 == 0`, low32 `b3 <= 127`, `>= 48 && == buf_len`)
- `0x18..0x1F`: LE64 `xml_physical_offset` (`high32 == 0`, low32 `b3 <= 127`, `>= 48 && < file_physical_length`)
- `0x20..0x27`: LE64 `xml_logical_length` (`high32 == 0`, low32 `b3 <= 127`, `>= 1`, `xml_logical_length <= file_physical_length - xml_physical_offset`)
- `0x28..0x2F`: LE64 `page_size == 1024` (`high32 == 0`)

Rejects truncated buffers, bad magic, bad version, non-zero `high32`, bit-31 overflow values, file length mismatch, out-of-bounds XML offset or length, and invalid `page_size`.

## Build & Verification

Built deterministically with `gs_driver_p3.elf --det-compile`:

```text
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/e57-pointcloud-hdr-pure-gs/e57_pointcloud_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/e57-pointcloud-hdr-pure-gs/e57_pointcloud_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Verified metrics:

- Binary: `e57_pointcloud_hdr_pure_gs_gate.elf` (9,818 B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: `fc5422286b95ab093d905094f43bd3868b11ffc87627bd58cb35c28d47b17f62`
- Source: `e57_pointcloud_hdr_pure_gs_gate.gs` (6,417 B, SHA-256 `afcac0502f4ce778f4e40c7b0cc5fa53aeadca11ce626b8c589d33afbf63d282`)
- Self-test: `44/44 PASS` (12 positive, 32 negative)
- 2-run stdout SHA-256 parity under `env -i PATH=""`: `4309cf54f510607bff3c0af6661d15461f9e02596d0d0831c452e57e6a3ba491`

## Files

- `e57_pointcloud_hdr_pure_gs_gate.gs`
- `e57_pointcloud_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
