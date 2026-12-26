# a52-atari5200-rom-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Atari 5200 (`.a52`/`.bin`) cartridge ROM sizes and trailing 28-byte Atari 5200 footers (`0xBFE4..0xBFFF` mapped at `end-28..end-1`).

## Scope & Checks

- **Footer length & integrity**: exact `28` bytes (rejects `< 28` and `> 28`), strict byte range `0..255`, rejects all-zero and all-FF footers.
- **ROM size allowlist**: `4096, 8192, 16384, 32768, 40960` bytes.
- **Title (`0x00..0x13`, 20 bytes)**: printable ASCII/ATASCII `0x20..0x7E` or `0x00` padding; rejects control bytes (`0x01..0x1F`), DEL (`0x7F`), and high bytes (`0x80..0xFF`).
- **Copyright year (`0x14..0x15`, 2 bytes)**: valid BCD digits (`hi <= 9 && lo <= 9`) or ASCII digits `'0'..'9'`.
- **Cart flag (`0x16`)**: allowlist `0x00`, `0xFF`, `0x5C`.
- **Start address (`0x1A..0x1B`, LE16)**: must lie in cartridge ROM window `0x4000..0xBFFF`.
- `44` self-test vectors (magic `0x41353247` `"A52G"`).

## Artifacts

- `a52_atari5200_rom_pure_gs_gate.gs` — Pure-GS S1 linear `s:ints` source (`44/44` self-test vectors).
- `a52_atari5200_rom_pure_gs_gate.elf` — Deterministic static zero-libc ELF64 built with `gs_driver_p3.elf --det-compile`.
- `SHA256SUMS` — Integrity manifest for `README.md`, `.gs`, and `.elf`.

## Verification

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  a52_atari5200_rom_pure_gs_gate.gs a52_atari5200_rom_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
env -i PATH="" ./a52_atari5200_rom_pure_gs_gate.elf < in.bin > out.bin
sha256sum -c SHA256SUMS
```
