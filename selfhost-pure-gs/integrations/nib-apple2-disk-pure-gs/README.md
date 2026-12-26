# nib-apple2-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for Apple II `.nib` GCR nibble floppy disk tracks and sector address/data framing.

## Scope & Validation Rules
- Full-image geometry check: `declared_len == 232960` (`declared_len % 6656 == 0`, `tracks == 35`).
- Single flat iterative state machine (capped at 16 sectors/track, anti-bomb guard).
- Optional `0xFF` self-sync gap skipping before address and data prologues.
- Address field prologue: `D5 AA 96`.
- 4-and-4 encoded `{volume, track, sector, checksum}` validation: clock bits (`0xAA`), `track <= 34`, `sector <= 15`, `checksum == volume ^ track ^ sector`.
- Address field epilogue: `DE AA EB`.
- Data field prologue `D5 AA AD`, nibble payload scan (rejecting premature `0xD5` or EOF), and data field epilogue `DE AA EB`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Deterministic 2x build parity: `1c4678989e930008f92cab527df5c1212f206db689a04f7d6d99a3799ee9a07a`
- Self-test vectors: `44/44 PASS`
- ELF size: `13738` bytes
