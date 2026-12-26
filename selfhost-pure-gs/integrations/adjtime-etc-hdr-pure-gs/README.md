# adjtime-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Linux `/etc/adjtime` (`adjtime_config(5)` / `hwclock(8)`).

## Scope
- Line 1: `<drift_float> <last_adjust_epoch_u> <adjustment_s>`
- Line 2: `<last_calib_epoch_u>`
- Line 3: `UTC` | `LOCAL` (exact uppercase)
- Strict token counts per line, signed decimal float validation for drift, no leading zeros on multi-digit integers, `LF`/`CRLF`, optional trailing newline.
- Rejects: missing lines/fields, extra tokens/lines, invalid mode strings, malformed numbers, bare `CR`, control bytes, `DEL`.

## Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result`
- Binary: `adjtime_etc_hdr_pure_gs_gate.elf` (`77034` B, sha256 `ae2d88b4fce64cfddb3b0f30f604703d74a879130e479a7a8f194fdf1bd77f47`, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid vectors), magic `1094994516` (`"ADJT"`)
- Runtime parity (`env -i PATH=""`, 2 runs, 65,536 B): `e5f6fe65b01ebbdfe2a1bf87528d8bf802bf8098c2e209b0eb8005a96c07b72a`
