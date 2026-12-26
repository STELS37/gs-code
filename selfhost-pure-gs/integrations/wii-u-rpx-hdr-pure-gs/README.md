# wii-u-rpx-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Nintendo Wii U `.rpx`/`.rpl` (CafeOS) ELF32 big-endian PowerPC headers and section table bounds.

## Scope & Validation Rules

Validates the 52-byte ELF32-BE header (`0x00..0x33`) with subtraction-safe bounds checking:

- Exact 4-byte magic: `\x7FELF` (`0x7F 0x45 0x4C 0x46`)
- `EI_CLASS == 1` (`ELFCLASS32`)
- `EI_DATA == 2` (`ELFDATA2MSB`, big-endian)
- `EI_VERSION == 1` (`EV_CURRENT`)
- `EI_OSABI == 0xCA` (202, CafeOS)
- `EI_ABIVERSION == 0xFE` (254)
- 7-byte zero `EI_PAD` (`0x09..0x0F`)
- BE16 `e_type == 0xFE01` (65025, `ET_CAFE_RPX`/`RPL`)
- BE16 `e_machine == 0x0014` (20, `EM_PPC`)
- BE32 `e_version == 1` (`EV_CURRENT`)
- BE16 `e_ehsize == 52`
- BE16 `e_shentsize == 40`
- BE16 `e_shnum >= 1`
- BE16 `e_shstrndx < e_shnum`
- Subtraction-safe section table bounds: `e_shoff + e_shnum * 40 <= buf_len` with bit-31 guard

## Build & Verification Artifacts

- Source: `wii_u_rpx_hdr_pure_gs_gate.gs`
- Binary: `wii_u_rpx_hdr_pure_gs_gate.elf` (`21,034` bytes, static zero-libc ELF64)
- Flags: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true` (2x reproducible build parity)
- Binary SHA-256: `d56a36822a824b19cdfde1dfde8c2afdccae256d999759ed6e031856a3defb0e`
- Self-test: `44/44 PASS` (`FAILS=[]`) under `env -i PATH=""`
- Output header: `magic=0x52505831` (`"RPX1"`)
- 2-run output parity SHA-256 (`32,768` bytes): `1be1b2c7d560a8c8f220c293d2598ae95c519c160afd134fb5745eda5a237a16`

## Deterministic Build Command

```sh
gs_driver_p3.elf --det-compile \
  wii_u_rpx_hdr_pure_gs_gate.gs \
  wii_u_rpx_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Stdin Format

`struct.pack('<II', 8192, 0) + b'\x00' * 32768`
