# o2-odyssey2-rom-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for Magnavox Odyssey 2 / Philips Videopac `.bin` ROM descriptors and Intel 8048 entry-vector tables (`0x00..0x0F`).

## Scope & Validation Rules

Validates `.bin` cartridge descriptor metadata and the 16-byte Intel 8048 entry vector window at `0x00..0x0F`:

- Standard ROM size allowlist: `{2048, 4096, 8192, 12288, 16384}`.
- Entry points checked at `0x00` (reset), `0x03` (external IRQ), and `0x07` (timer IRQ):
  - `JMP`/`CALL` opcode family (`0x04, 0x14, 0x24, 0x34, 0x44, 0x54, 0x64, 0x74, 0x84, 0x94, 0xA4, 0xB4, 0xC4, 0xD4, 0xE4, 0xF4`)
  - `NOP` (`0x00`), `RET` (`0x83`), `RETR` (`0x93`)
- Rejects truncated headers (`hdr_len < 16`), non-standard `rom_size`, out-of-range bytes (`< 0` or `> 255`), all-`0xFF` blank ROM headers, and invalid opcodes at `0x00`, `0x03`, or `0x07`.

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf`
- Flags: `--det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output ELF: `o2_odyssey2_rom_pure_gs_gate.elf` (12,282 bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF SHA-256: `fa1fa78dae7faf51979a874a124e65857cab50cc5e02452e677b42339c1e5d5e`
- Self-test: `44/44 PASS`, summary `(1, 44, 44, 0, 1, 1, 1, 1328698929)` (`"O2V1"`)
- 2-run output SHA-256 parity under `env -i PATH=""`: `a03053ddf5f7cbfb149a57300be00a260df599c4637a2faa9e68fe49d72c873a`
- Pure-GS constraints: strictly linear `s:ints`, zero recursion, zero nested `iterate`, zero external imports, zero `.sh/.py/.mjs/.c` helper scripts.
