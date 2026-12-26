# ibm-os2-ico-ptr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for IBM OS/2 1.x/2.x Bitmap/Icon/Pointer (`"BM"`, `"BA"`, `"CI"`, `"CP"`, `"IC"`, `"PT"`) headers.

## Scope & Validation Rules
- Common 14-byte prefix (`0x00..0x0D`) with 2-byte ASCII type allowlist `{"BM", "BA", "CI", "CP", "IC", "PT"}`.
- `"BA"` array header: `cbSize == 14`, LE32 `offNext` `0` or `14..buf_len-1`, LE16 `cxDisplay`/`cyDisplay` `0..16384`.
- Bitmap/Icon/Pointer types: `cbSize` and `offBits` in `26..buf_len`, OS/2 1.x (`cbFix == 12`) or 2.x (`cbFix == 40` or `64`) DIB header bounds check, positive width/height `1..16384`, `cPlanes == 1`, `cBitCount` in `{1, 4, 8, 24}`.
- Bit-31 overflow guards on all LE32 fields (top byte `<= 0x0F`).

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `16298` bytes
- Deterministic 2x build SHA-256 parity: `052f28c178c9d9ca08591bd7294149a96531d16eb7dd29f8bca5f37ddbf7df20`
- 2-run output SHA-256 parity (`env -i PATH=""`): `8f3c91bbe20c34616039de98b71229ad8666138aa5aac68ecb3d4fea5b5cb64a`
- Self-test vectors: `48/48 PASS` (`magic_tag=0x4F533221` `"OS2!"`)
