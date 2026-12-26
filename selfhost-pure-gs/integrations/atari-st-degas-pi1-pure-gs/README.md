# atari-st-degas-pi1-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Atari ST DEGAS (`.PI1`/`.PI2`/`.PI3`/`.PC1`/`.PC2`/`.PC3`) 34-byte image headers and 9-bit ST RGB palettes.

## Scope & Validation Rules
- 34-byte big-endian header (`0x00..0x21`).
- BE16 `res_flag`: high byte `0x00` (uncompressed `.PI*`) or `0x80` (compressed `.PC*`), low byte resolution `0` (low 320x200), `1` (med 640x200), or `2` (high 640x400).
- 16 BE16 ST 9-bit RGB palette entries (`0x02..0x21`): each must satisfy `(entry & 0xF888) == 0`.
- Size validation: uncompressed `{34, 32034, 32066}`, compressed `34..65536`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `13194` bytes
- Deterministic 2x build SHA-256 parity: `2b4f7327f6e2eb62a8ddd100a8240e5d648aacc4c968628239327afa3d80bb66`
- 2-run output SHA-256 parity (`env -i PATH=""`): `d65f5e7da883c28536d5198388ab7b85b5da808bb8b89ff32cab9d545c14340a`
- Self-test vectors: `48/48 PASS` (`magic_tag=0x44475321` `"DGS!"`)
