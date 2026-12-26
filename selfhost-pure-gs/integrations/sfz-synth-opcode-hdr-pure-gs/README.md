# sfz-synth-opcode-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc SFZ v1/v2 sampler instrument definition validator (`<global>`/`<control>`/`<master>`/`<group>`/`<region>`).

## Validated Contract
- ASCII purity: printable ASCII (`0x20..0x7E`), `CR/LF` or `LF` line endings, `//` line comments and blank lines skipped, control bytes rejected.
- Section headers: `<global>`, `<control>`, `<master>`, `<group>`, `<region>`; rejects unclosed or unknown headers; requires at least one `<region>` with a `sample=` opcode.
- MIDI ranges: validates `key=`, `lokey=`, `hikey=`, `lovel=`, `hivel=` as decimal integers in `0..127` with `lokey <= hikey` and `lovel <= hivel`.
- Sample path traversal guard: rejects empty `sample=`, leading `/`, leading `\`, drive-letter `:`, and `..` traversal segments while permitting safe relative paths.
- Self-tests: `44/44` positive and negative vectors via a single flat byte state machine (zero nested `iterate`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sfz-synth-opcode-hdr-pure-gs/sfz_synth_opcode_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sfz-synth-opcode-hdr-pure-gs/sfz_synth_opcode_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Input: `struct.pack('<II', 8192, 0) + b'\x00' * 32768` on stdin.
- Output: `32768` bytes (`8192` LE `i32` words) on stdout.
- Header `s[7936..7943]`: `(1, 44, 44, 0, 1, 1, 1, 1397119537)` (`magic = 0x53465A31` / `"SFZ1"`).
- Flags `s[7944..7987]`: `44/44` per-check PASS(`1`).
