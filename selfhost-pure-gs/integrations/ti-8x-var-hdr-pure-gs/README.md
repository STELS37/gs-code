# ti-8x-var-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Texas Instruments TI-83/84 (`.8xp`/`.8xv`) `"**TI83F*"` 55-byte calculator file headers and 16-bit additive checksums.

## Scope & Validation Rules
- Minimum length `57` bytes (`55` header + `0` payload + `2` checksum), cap `65592` bytes.
- 8-byte ASCII signature `"**TI83F*"` (`0x00..0x07`) and 3-byte further signature `0x1A 0x0A 0x00` (`0x08..0x0A`).
- 42-byte comment (`0x0B..0x34`): NUL/space-padded printable ASCII (`0x00` or `0x20..0x7E`).
- LE16 `data_len` (`0x35..0x36`): exact match `55 + data_len + 2 == buf_len`.
- Trailing LE16 checksum at `55 + data_len`: unsigned 16-bit sum of bytes `55..(55 + data_len - 1)` mod `65536`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `18282` bytes
- Deterministic 2x build SHA-256 parity: `8c9e05f3a6ea223ea0468053a7e870c0c07d7a2206e3ba06bfdae8f807d93d73`
- 2-run output SHA-256 parity (`env -i PATH=""`): `ba7dfa15d9b17befe6176093f3aef60334f3878ed1d1c2cd4d5fe592626785e2`
- Self-test vectors: `48/48 PASS` (`magic_tag=0x54493833` `"TI83"`)
