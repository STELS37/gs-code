# wii-wad-container-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and security validator for Nintendo Wii `.wad` 32-byte installer headers and overflow-safe 64-byte aligned section sizes.

## Validated Layout (32-byte BE header)
- `0x00..0x03`: BE32 `header_size == 0x20` (no bit-31)
- `0x04..0x05`: BE16 `wad_type` in `{"Is" (0x4973), "ib" (0x6962), "Bk" (0x426B)}`
- `0x06..0x07`: BE16 `wad_version == 0`
- `0x08..0x0B`: BE32 `cert_chain_size >= 1` (no bit-31)
- `0x0C..0x0F`: BE32 `reserved == 0`
- `0x10..0x13`: BE32 `tik_size >= 676` (or `0` in `Bk`, no bit-31)
- `0x14..0x17`: BE32 `tmd_size >= 484` (no bit-31)
- `0x18..0x1B`: BE32 `data_size >= 1` (no bit-31)
- `0x1C..0x1F`: BE32 `footer_size` (no bit-31)
- Overflow-safe 64-byte aligned sum check: `64 + align64(cert) + align64(tik) + align64(tmd) + align64(data) + align64(footer) <= buf_len`

## Self-Test Gate
- Binary: `wii_wad_container_pure_gs_gate.elf` (` B`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- Vectors: `44/44 PASS` — `(1, 44, 44, 0, 16, 14, 14, 0x57414431)`
  - Group A (16): framing, `header_size`, `wad_type`, `wad_version`, `reserved`
  - Group B (14): section sizes (`cert`, `tik`, `tmd`, `data`) & bit-31 guards
  - Group C (14): `footer_size` bit-31 & overflow-safe 64-byte aligned sum checks
- 2-run SHA-256 parity (`env -i PATH=""`): ``
