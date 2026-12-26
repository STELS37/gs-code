# cas-msx-tape-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for MSX `.cas` cassette tape images.

## Scope & Validation Rules
- Exact 8-byte header sync magic: `1F A6 DE BA CC 13 7D 74` (`0x1FA6DEBA`).
- Single flat iterative state machine (capped at 16 header/data pairs, anti-bomb guard).
- Block type classification (10 identical descriptor bytes):
  - `10x 0xD0`: binary (`BIN`)
  - `10x 0xEA`: ASCII (`ASC`)
  - `10x 0xD3`: tokenized BASIC (`BAS`)
- 6-byte filename printable ASCII check (`0x20..0x7E`).
- Data block magic sync and payload framing up to the next magic boundary or EOF.
- Binary (`BIN`) payload bounds: requires >= 6 bytes (`start`, `end`, `exec` LE16), `start <= end`, `start <= exec <= end`, and `end - start + 1 <= payload_len - 6`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Deterministic 2x build parity: `a262361ac4d59673afcc8f718fc15d23c517aaf29a89e3f543f232be7b96cb8f`
- Self-test vectors: `44/44 PASS`
- ELF size: `15626` bytes
