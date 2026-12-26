# sna-zxspectrum-snap-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the **ZX Spectrum `.sna`** (48K / 128K) snapshot header and exact file size framing.

## Checks enforced
- Header framing & exact declared file size:
  - 48K mode: `declared_size == 49179` (`hdr_len >= 27`).
  - 128K modes: `declared_size == 131103` or `147487` (`hdr_len >= 31`, 4-byte extended footer present).
  - Rejects truncated headers (`< 27`), missing 128K footer (`< 31`), or mismatched file sizes.
- 27-byte Z80 register header (`I`, `HL'`, `DE'`, `BC'`, `AF'`, `HL`, `DE`, `BC`, `IY`, `IX`, `IFF2`, `R`, `AF`, `SP`, `IM`, `border`):
  - `IFF2` bit-2 mask check (`(iff2 & 0xFB) == 0`, extracts bit 2 as `0`/`1`).
  - `IM` strictly in `{0, 1, 2}`.
  - `border` color strictly in `0..7`.
  - 48K `SP` strictly in `0x4000..0xFFFE` (`16384..65534`).
- 4-byte 128K extended footer (`PC`, `port_7FFD`, `tr_dos`):
  - `tr_dos` strictly in `{0, 1}`.

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sna-zxspectrum-snap-pure-gs/sna_zxspectrum_snap_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sna-zxspectrum-snap-pure-gs/sna_zxspectrum_snap_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs a 32,768-byte little-endian `s:ints` region with `<8i` summary at word index `7936` and 44 per-check pass/fail flags at word indices `7944..7987`.
