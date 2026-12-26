# philips-cdi-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Philips CD-i Green Book disc label and 2352-byte Mode 2 Form 1/2 sector sync/subheader headers.

## Specification
- Sector header slice (`0x00..0x1F`, `buf_len` in `32..2352`):
  - 12-byte sync `00 FF*10 00` (flat `iterate`)
  - BCD MSF address (`min 00..99`, `sec 00..59`, `sector 00..74`)
  - `mode == 2`
  - Duplicate 4-byte subheader (`buf[0x10..0x13] == buf[0x14..0x17]`)
  - `submode` mutually exclusive media bits (at most one of `video 0x02`, `audio 0x04`, `data 0x08`)
  - `"CD-I"` 4-byte ASCII system ID at `0x18..0x1B`

## Build & Verify
```sh
env -i PATH="" gs_driver_p3.elf --det-compile \
  philips_cdi_hdr_pure_gs_gate.gs \
  philips_cdi_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 4096,0,0,0,0,0,0,0 --region-result
```

- `op=99`: runs 44 built-in self-test vectors (`20` valid, `24` fail-closed negative).
- `op!=99`: validates raw sector header slice at word offset `64` with `buf_len` at word `1`.
- Output: `[0]=MAGIC (1128548681 / "CDI1")`, `[1]=OK`, `[2]=ERR`, `[3]=VAL (form 1/2 / pass)`, `[4]=TOTAL`.
