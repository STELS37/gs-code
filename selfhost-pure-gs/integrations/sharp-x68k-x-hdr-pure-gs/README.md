# sharp-x68k-x-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Sharp X68000 Human68k (`.X`) 64-byte executable headers.

## Scope & Validation Rules
- 64-byte header length and container cap check (`64..1073741824` bytes).
- BE16 magic `0x4855` (`"HU"`), `reserved == 0x00`, `load_mode` in `{0, 1, 2}`.
- BE32 `exec_offset`, `text_size`, `data_size`, `bss_size`, `reloc_size`, `sym_size` guarded against bit-31 overflow (top byte `<= 0x0F`).
- `exec_offset < text_size` when `text_size > 0`, or `0` when `text_size == 0`.
- Overflow-safe sequential bounds check: `64 + text_size + data_size + reloc_size + sym_size <= buf_len`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `14218` bytes
- Deterministic 2x build SHA-256 parity: `7c47570349b653a37ea2fe6b08a45bfe8d815c34e4a15043037997b00f2a9399`
- 2-run output SHA-256 parity (`env -i PATH=""`): `503e076aca3393d49265f60376b08a94c4b353cc3e90566ac2bb254a7df2122d`
- Self-test vectors: `48/48 PASS` (`magic_tag=0x58363858` `"X68X"`)
