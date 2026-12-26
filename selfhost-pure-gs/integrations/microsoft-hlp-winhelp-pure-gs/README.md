# microsoft-hlp-winhelp-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the Windows 3.x/95 WinHelp (`.HLP`) 16-byte file header (`0x00035F3F`) and optional 9-byte internal `FILEHEADER` at `directory_start`.

## Build & ABI

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile microsoft_hlp_winhelp_pure_gs_gate.gs microsoft_hlp_winhelp_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: `env -i PATH="" ./microsoft_hlp_winhelp_pure_gs_gate.elf` with 8-byte LE64 prefix `8192` + `32768` zero bytes on stdin; writes `32768` bytes (`8192` LE32 words) to stdout.
- Summary words `0..7`: `(1, 44, 44, 0, 1, 1, 1, 827345992)` (`"HLP1"`).

## Validation Coverage (`44/44`)

- 16-byte header (`0x00..0x0F`): LE32 magic `0x00035F3F`, `entire_file_size` (`>= 16`, `<= buf_len`, no bit-31 overflow), `directory_start` (`>= 16`, `< entire_file_size`, no bit-31 overflow), `free_chain_start` (`0xFFFFFFFF` safe byte sentinel or `>= 16 && < entire_file_size`, no bit-31 overflow).
- Optional 9-byte internal `FILEHEADER` at `directory_start`: truncation check, `reserved_space` (`>= 9`, `<= entire_file_size - directory_start`, no bit-31 overflow), `used_space` (`<= reserved_space`, no bit-31 overflow), `file_flags` (`0x00` or `0x04`).
- Negative cases: truncation (0, 1, 4, 8, 15 B), bad magic bytes, OOB/bit-31 `entire_file_size`, `directory_start`, `free_chain_start`, and invalid/truncated `FILEHEADER` fields.
