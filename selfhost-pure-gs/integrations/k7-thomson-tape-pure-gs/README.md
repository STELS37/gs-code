# k7-thomson-tape-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Thomson MO5/TO7 `.k7` cassette tape leader, block framing, header filename ASCII, and negative-sum checksum integrity.

## Specification
- Flat byte-level iterative state machine (`iterate`, no nested `iterate`), capped at `<= 16` blocks per stream (`<= 1024` bytes).
- Optional leading `0x01` leader sync bytes before each block.
- 2-byte sync sequence: `0x3C 0x5A`.
- Block type: `0x00` (header, requires `data_len == 14` and printable ASCII `0x20..0x7E` for `8+3` filename), `0x01` (data, `data_len == 0` encodes `256` bytes), or `0xFF` (EOF, requires `data_len == 0`).
- 1-byte negative-sum checksum: `(block_type + data_len + sum(payload) + checksum) & 0xFF == 0`.

## Build & Verify
```sh
env -i PATH="" gs_driver_p3.elf --det-compile \
  k7_thomson_tape_pure_gs_gate.gs \
  k7_thomson_tape_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 4096,0,0,0,0,0,0,0 --region-result
```

- `op=99`: runs 44 built-in self-test vectors (`20` valid, `24` fail-closed negative).
- `op=1` (or default `op != 99`): validates raw `.k7` bytes at word offset `64` with byte length at word `1`.
