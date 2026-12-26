# ps2-elf-irx-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for PlayStation 2 IOP `.irx` ELF32-LE MIPS relocatable headers and section table bounds.

## Scope & Validation Rules

Validates the 52-byte PS2 IOP `.irx` ELF32-LE header (`0x00..0x33`) with bit-31-safe subtraction-checked bounds:

- Exact 4-byte magic: `\x7FELF` (`0x7F 0x45 0x4C 0x46`)
- `EI_CLASS == 1` (`ELFCLASS32`)
- `EI_DATA == 1` (`ELFDATA2LSB`, little-endian)
- `EI_VERSION == 1` (`EV_CURRENT`)
- LE16 `e_type` (`0x10..0x11`): `0xFF80` (IRX2) or `0xFF81` (IRX1)
- LE16 `e_machine == 0x0008` (`EM_MIPS`, R3000)
- LE32 `e_version == 1` (bit-31 guarded)
- LE16 `e_ehsize == 52`
- LE16 `e_shentsize == 40`
- LE32 `e_shoff >= 52` (bit-31 guarded)
- LE16 `e_shnum >= 1`
- LE16 `e_shstrndx < e_shnum`
- Subtraction-safe section table bounds: `e_shoff + e_shnum * 40 <= buf_len`

## Build & Verification Artifacts

- Source: `ps2_elf_irx_hdr_pure_gs_gate.gs`
- Binary: `ps2_elf_irx_hdr_pure_gs_gate.elf` (`30,234` bytes, static zero-libc ELF64)
- Flags: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true` (2x reproducible build parity)
- Binary SHA-256: `1ddd74670034e2327330adb4424f1d9666a4e79511e1af38a1c2ca7c70527b87`
- Self-test: `44/44 PASS` (`FAILS=[]`) under `env -i PATH=""`
- Output header: `magic=0x49525831` (`"IRX1"`)
- 2-run output parity SHA-256 (`32,768` bytes): `4c9e593b05c20209ee3c1bd93a16a77e619fff98ade388ae59b79f60571f5a8b`

## Deterministic Build Command

```sh
gs_driver_p3.elf --det-compile \
  ps2_elf_irx_hdr_pure_gs_gate.gs \
  ps2_elf_irx_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Stdin Format

`struct.pack('<II', 8192, 0) + b'\x00' * 32768`
