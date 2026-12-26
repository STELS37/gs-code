# kryoflux-raw-stream-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for KryoFlux (`.raw`) flux stream OOB block framing and header semantics.

## Coverage
- Flat single-`iterate` stream walker (cap `<= 32` blocks, 128 max step budget) with strict linear `s:ints`.
- Flux/NOP/OVL16 tokens: `0x0E..0xFF` (1B flux1), `0x00..0x07` (2B flux2), `0x08` (1B NOP1), `0x09` (2B NOP2), `0x0A` (3B NOP3), `0x0B` (1B OVL16), `0x0C` (3B flux3).
- OOB blocks (`0x0D`, `{type, LE16 size}`):
  - `0x01` `StreamInfo` (`size == 8`)
  - `0x02` `Index` (`size == 12`)
  - `0x03` `StreamEnd` (`size == 8`)
  - `0x04` `KFInfo` (`size > 0`, printable ASCII `0x20..0x7E` or NUL `0x00`)
  - `0x0D` `EOF` (`size == 0x0D0D`, exact terminator with no trailing bytes)
- Strict bounds checks (`pos <= blen`), missing-EOF rejection, block-cap enforcement, and `44/44` self-test suite (14 positive + 30 negative).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/kryoflux-raw-stream-pure-gs/kryoflux_raw_stream_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/kryoflux-raw-stream-pure-gs/kryoflux_raw_stream_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
