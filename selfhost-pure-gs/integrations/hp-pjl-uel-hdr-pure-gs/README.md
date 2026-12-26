# hp-pjl-uel-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for HP Printer Job Language (`@PJL`) and Universal Exit Language (`\x1B%-12345X`) framing headers.

## Build & ABI

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile hp_pjl_uel_hdr_pure_gs_gate.gs hp_pjl_uel_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: `env -i PATH="" ./hp_pjl_uel_hdr_pure_gs_gate.elf` with 8-byte LE64 prefix `8192` + `32768` zero bytes on stdin; writes `32768` bytes (`8192` LE32 words) to stdout.
- Summary words `0..7`: `(1, 44, 44, 0, 1, 1, 1, 827083344)` (`"PJL1"`).

## Validation Coverage (`44/44`)

- Leading and trailing 9-byte UEL `\x1B%-12345X` framing check and truncation rejection (`< 18` bytes).
- Flat `@PJL` command line sequence (`CR/LF` or `LF` terminated, printable ASCII `0x20..0x7E`, max line length `255`).
- Command recognition bitmask: `@PJL JOB` (1), `@PJL SET` (2), `@PJL ENTER LANGUAGE=` (4), `@PJL EOJ` (8), plus command count.
- Rejects missing/corrupted leading or trailing UEL, unknown line prefix, empty lines, control bytes (`< 0x20` or `> 0x7E`), oversized lines (`> 255`), bare `CR`, and unterminated lines.
