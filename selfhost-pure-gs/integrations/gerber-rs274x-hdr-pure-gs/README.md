# gerber-rs274x-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 framing validator for Gerber RS-274X PCB artwork files (`%FS`/`%MO`/`%ADD`/`D01-D03`/`M02*`).

## Validation Rules
- Non-empty ASCII stream (`buf_len >= 1`) containing only printable ASCII `0x20..0x7E` plus `CR`/`LF`
- Extended command blocks `%...*%` must be properly closed and `*`-terminated
- Mandatory valid `%FS(L|T)(A|I)X[1-6][1-6]Y[1-6][1-6]*%` format specification
- Mandatory valid `%MO(MM|IN)*%` unit specification
- Optional `%ADD[10..999]...*%` aperture definitions
- `*`-terminated word commands starting with `G`, `D`, `X`, `Y`, `I`, `J`, or `M`
- Mandatory terminating `M02*` command; no trailing unterminated word or unclosed `%` block

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gerber-rs274x-hdr-pure-gs/gerber_rs274x_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gerber-rs274x-hdr-pure-gs/gerber_rs274x_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Self-test: `44/44 PASS` (`magic_tag=0x47524258` `"GRBX"`)
- Linkage: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Deterministic build parity: `DET=true`
