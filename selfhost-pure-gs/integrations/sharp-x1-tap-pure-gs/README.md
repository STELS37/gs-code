# sharp-x1-tap-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Sharp X1 (`.tap`) 40-byte cassette tape image headers and block descriptors.

## Scope & Validation Rules
- 40-byte header length and container cap check (`40..67108864` bytes).
- `"TAPE"` ASCII magic signature (`0x00..0x03`).
- 17-byte tape name (`0x04..0x14`): printable ASCII (`32..126`) or NUL (`0x00`) padded.
- 5 reserved zero bytes (`0x15..0x19`): all must be `0x00`.
- LE32 `sampling_rate` (`0x1A..0x1D`): `4000..48000` Hz (upper two bytes must be zero).
- LE32 `bit_length` (`0x1E..0x21`): `1..0x0FFFFFFF` (top byte `<= 0x0F`, non-zero).
- `write_protect` (`0x22`) and `repeat_flag` (`0x23`): `0` or `1`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `15834` bytes
- Deterministic 2x build SHA-256 parity: `a467de2e0050bc654c008b4a6d9b12b418a3c046e9d7aa6f4097ad434749bb4e`
- 2-run output SHA-256 parity (`env -i PATH=""`): `6f1e3d72b7cfef12d393cc65067af2e88d83ab93fa8d70159ae033c57144b97d`
- Self-test vectors: `48/48 PASS` (`magic_tag=0x58315421` `"X1T!"`)
