# au-snd-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for **Sun/NeXT Audio File (`.au`/`.snd`)** headers.

## Security & Framing Coverage (`42/42 PASS`)

- **Group A — Header Framing & Encoding Allowlist (21 checks)**:
  - Accepts all 8 allowlisted encodings (`1` ulaw8, `2` lin8, `3` lin16, `4` lin24, `5` lin32, `6` flt32, `7` flt64, `27` alaw8) and empty audio (`data_size=0`).
  - Rejects short/oversized buffers, malformed `".snd"` magic, invalid/unaligned/overflowing `data_offset`, unknown `data_size == 0xFFFFFFFF`, truncation, and trailing garbage.
- **Group B — Sample Rate, Channels, Alignment & Annotation Guards (21 checks)**:
  - Enforces `8000 <= sample_rate <= 384000`, `1 <= channels <= 8`, `data_size % (channels * bytes_per_sample) == 0`, and printable ASCII + NUL-padding annotation (`24..data_offset`).
  - Rejects bit-31 sizes/encodings, out-of-range encodings (`0`, `8`, `26`, `28`), out-of-range sample rates/channels, misaligned payloads, control/DEL bytes, and non-NUL bytes after NUL padding.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/au-snd-hdr-pure-gs/au_snd_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/au-snd-hdr-pure-gs/au_snd_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Strict linear single-use `s:ints`**: no recursion, no nested `iterate`, no signed bit-31 shifts, no reserved `record` keyword.
- **Zero-libc ELF64**: `` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **SHA-256**: ``.
- **2-run parity (`env -i PATH=""`)**: ``.
- **Region summary (`s[16000..16006]`)**: `OVERALL=1`, `PASS=42/42`, `FIRST_FAIL=0`, `A_PASS=21`, `B_OK=1`, `MAGIC=0x2e736e64`.
- Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
