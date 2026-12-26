# Pure-GS IEEE 1364 VCD Waveform Header Security Verifier (`vcd-waveform-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for IEEE 1364 Value Change Dump (`.vcd`) ASCII waveform headers (`vcd_waveform_hdr_pure_gs_gate.{gs,elf}`).

## Invariants
- Strictly linear `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion, zero nested `iterate`, zero external imports, zero `.sh/.py/.mjs/.c`.
- Character allowlist: printable ASCII (`32..126`) + `\n`, `\r`, `\t`; rejects NUL, control bytes, DEL, and non-ASCII (`>= 127`).
- Keyword allowlist: `$date`, `$version`, `$comment`, `$timescale`, `$scope`, `$var`, `$upscope`, `$enddefinitions`, `$end`; rejects unknown `$...` commands and stray tokens outside blocks.
- Mandatory `$end` closing every declaration block and mandatory `$enddefinitions $end` before EOF.
- `$timescale`: number in `{1, 10, 100}`, unit in `{s, ms, us, ns, ps, fs}`, rejects duplicates.
- Balanced `$scope`/`$upscope`: depth `0..8`, final depth `== 0`, rejects orphan `$upscope`.
- `$var`: count cap `<= 32`, bit width `1..1024`, unique IDs across declarations.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vcd-waveform-hdr-pure-gs/vcd_waveform_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vcd-waveform-hdr-pure-gs/vcd_waveform_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Summary
- `vcd_waveform_hdr_pure_gs_gate.elf`: `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- `42/42 PASS` (14 valid headers + 14 framing/control/keyword/block rejections + 14 scope/timescale/var/anti-bomb rejections) under `env -i PATH=""`.
