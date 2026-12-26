# a26-atari2600-cart-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Atari 2600 (`.a26`/`.bin`) cartridge ROM sizes and trailing 6-byte 6507 interrupt/reset vector blocks.

## Scope & Checks

- **Vector block (`6` bytes, `end-6..end-1`)**:
  - Exact length `6` (rejects truncation `< 6` and overflow `> 6`), strict byte range `0..255`.
  - Rejects all-zero (`00 00 00 00 00 00`) and all-FF (`FF FF FF FF FF FF`) vector blocks.
  - `RESET` LE16 vector: must be in `0x1000..0xFFFF` with odd-mirror cartridge select `A12 == 1` (`(vec / 4096) % 2 == 1`, no bit-31 shifts).
  - `NMI` and `IRQ/BRK` LE16 vectors: must be `0x0000` (unused) or valid cartridge ROM address (`A12 == 1`, `0x1000..0xFFFF`).
- **ROM size allowlist**: `2048, 4096, 8192, 12288, 16384, 32768, 65536` bytes.
- `44` self-test vectors (magic `0x41323647` `"A26G"`).

## Artifacts

- `a26_atari2600_cart_pure_gs_gate.gs` — Pure-GS S1 linear `s:ints` source (`44/44` self-test vectors).
- `a26_atari2600_cart_pure_gs_gate.elf` — Deterministic static zero-libc ELF64 built with `gs_driver_p3.elf --det-compile`.
- `SHA256SUMS` — Integrity manifest for `README.md`, `.gs`, and `.elf`.

## Verification

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  a26_atari2600_cart_pure_gs_gate.gs a26_atari2600_cart_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
env -i PATH="" ./a26_atari2600_cart_pure_gs_gate.elf < in.bin > out.bin
sha256sum -c SHA256SUMS
```
