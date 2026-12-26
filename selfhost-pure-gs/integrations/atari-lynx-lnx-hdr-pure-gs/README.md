# atari-lynx-lnx-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Atari Lynx `.lnx` `"LYNX"` 64-byte cartridge headers (`0x00..0x3F`).

## Checks Performed
- Header truncation (`hdr_len >= 64`)
- Exact 4-byte ASCII magic `"LYNX"` (`0x00..0x03`)
- LE16 `page_size_bank0` (`0x04..0x05`) and `page_size_bank1` (`0x06..0x07`): `0` or `128..4096`
- LE16 `version == 1` (`0x08..0x09`)
- 32-byte NUL-padded printable ASCII `cart_name` (`0x0A..0x29`, rejects non-printable and non-NUL after NUL)
- 16-byte NUL-padded printable ASCII `manufacturer` (`0x2A..0x39`, rejects non-printable and non-NUL after NUL)
- `rotation` (`0x3A`) in `{0 (none), 1 (left), 2 (right)}`
- 5 zeroed spare bytes (`0x3B..0x3F`)

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  atari_lynx_lnx_hdr_pure_gs_gate.gs atari_lynx_lnx_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verification Summary
- Artifact: `atari_lynx_lnx_hdr_pure_gs_gate.elf` (`18,986 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Self-tests: `44/44 PASS` under `env -i PATH=""`
- Output summary: `(1, 44, 44, 0, 1, 1, 1, 1280202801)` (`"LNX1"`)
- 2-run stdout SHA-256 parity: `b1f9fe50d4a58e97e91afa4c5849086b592269f0f37ce62f7962a245d3be9789`
- Helper scripts added: `0` (`.sh`/`.py`/`.mjs`/`.c`)
