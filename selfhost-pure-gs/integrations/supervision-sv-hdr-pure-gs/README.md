# supervision-sv-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Watara Supervision `.sv` 65C02 cartridge ROM vector tables and bank size descriptors.

## Scope & Validation Rules

Validates the 16-byte Supervision ROM trailer/vector descriptor (`0x00..0x0F`):

- LE16 `rom_size_kb` (`0x00..0x01`) allowlist: `{32, 64, 128, 256, 512}`
- LE16 `bank_count` (`0x02..0x03`): must equal `rom_size_kb / 16`
- LE16 `mapper_flags` (`0x04..0x05`): reserved bits (`0xFFF0`) must be `0`
- 65C02 LE16 `nmi_vector` (`0x0A..0x0B`), `reset_vector` (`0x0C..0x0D`), and `irq_vector` (`0x0E..0x0F`): each must be in `0x8000..0xFFFE` (rejecting all-`0x0000`, all-`0xFFFF`, and `< 0x8000` OOB vectors)

## Build & Verification Artifacts

- Source: `supervision_sv_hdr_pure_gs_gate.gs`
- Binary: `supervision_sv_hdr_pure_gs_gate.elf` (`32,218` bytes, static zero-libc ELF64)
- Flags: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true` (2x reproducible build parity)
- Binary SHA-256: `bd5b405998f30425ded2a47895ad0913f10b954b36e6c6f3433e89e706949e52`
- Self-test: `44/44 PASS` (`FAILS=[]`) under `env -i PATH=""`
- Output header: `magic=0x53563031` (`"SV01"`)
- 2-run output parity SHA-256 (`32,768` bytes): `3a45fe83bd2b8475b9273d14f163f935f76d9316b760324056b06d3acb2694c0`

## Deterministic Build Command

```sh
gs_driver_p3.elf --det-compile \
  supervision_sv_hdr_pure_gs_gate.gs \
  supervision_sv_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Stdin Format

`struct.pack('<II', 8192, 0) + b'\x00' * 32768`
