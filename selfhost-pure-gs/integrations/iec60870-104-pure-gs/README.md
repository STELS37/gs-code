# iec60870-104-pure-gs

Standalone deterministic Pure-GS zero-libc IEC 60870-5-104 APCI/ASDU parser and security verifier gate. Does not modify `std/`.

## Artifacts

- `iec60870_104_pure_gs_gate.gs` — strict linear `s:ints` Pure-GS source (no recursion, no nested `iterate`, no multi-use linear bindings, zero signed bit-31 shifts).
- `iec60870_104_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`16010` B, SHA-256 `a1b1793b7e09b5500bccffd93892ccd40f9fa8ed742c1b8a41dbb9c2fc8cebc2`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for `iec60870_104_pure_gs_gate.gs`, `iec60870_104_pure_gs_gate.elf`, and `README.md`.

## Security & Framing Coverage (42/42 Checks)

- APCI framing: exact `0x68` start byte, `4 <= apdu_len <= 253`, exact `2 + apdu_len == buf_len`.
- U-frame: `len == 4`, single-bit `STARTDT`/`STOPDT`/`TESTFR` act/con only (`0x07, 0x0B, 0x13, 0x23, 0x43, 0x83`), zero `c2/c3/c4`.
- S-frame: `len == 4`, `c1 == 0x01`, `c2 == 0x00`, `(c3 & 1) == 0`, 15-bit `rx_seq`.
- I-frame: `len >= 10`, `(c1 & 1) == 0`, `(c3 & 1) == 0`, 15-bit `tx_seq` / `rx_seq`.
- ASDU guards: `VSQ` `num_objects` `1..32` (anti-DoS cap), `COT` allowlist (`1..13`, `20`, `44..47`), `CA != 0`, `TypeID` allowlist (monitoring `1,3,5,7,9,11,13,30,36`, control `45..51,100..103`).
- `ro_mode=1` anti-control-command guard: rejects control/command `TypeID` (`45..51`, `100..107`).

## Verification

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/iec60870-104-pure-gs/iec60870_104_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/iec60870-104-pure-gs/iec60870_104_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

env -i PATH="" ./iec60870_104_pure_gs_gate.elf < in.bin > out.bin
```

- Result: `SUMMARY = (1, 42, 42, 0, 1, 1, 1, 1229275956)` (`magic = 0x49454334 = "IEC4"`), `42/42 PASS`, `FAILS = []`.
- 2-run output SHA-256 parity under `env -i PATH=""`: `16f2103863521f08c7a257279ae07816313eaeddd257c6850e7876193c517649` (`PARITY=true`).
