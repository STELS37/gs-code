# locale-gen-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Linux glibc `/etc/locale.gen`.

## Scope
- Format: `<locale> <charset>` per active line; `#` full-line comments; `LF`/`CRLF`.
- Locale syntax: `<lang>[_<TERRITORY>][.<codeset>][@<modifier>]`
  - `lang`: 2..3 lowercase ASCII `[a-z]`
  - `TERRITORY`: 2 uppercase ASCII `[A-Z]`
  - `codeset`: 1..16 `[A-Za-z0-9-]` (no leading/trailing `-`)
  - `modifier`: 1..16 `[A-Za-z0-9_]`
- Allowlisted charsets: `UTF-8`, `ISO-8859-1`, `ISO-8859-2`, `ISO-8859-5`, `ISO-8859-7`, `ISO-8859-15`, `KOI8-R`, `KOI8-U`, `CP1251`, `EUC-JP`, `EUC-KR`, `GB2312`, `GB18030`, `BIG5`, `US-ASCII`, `SHIFT_JIS`.
- Rejects: missing/unknown/lowercase charset, extra tokens, inline `#`, duplicate `<locale>` (exact hash+len table), invalid locale syntax, bare `CR`, control bytes, `DEL`.

## Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result`
- Binary: `locale_gen_etc_hdr_pure_gs_gate.elf` (`57978` B, sha256 `00b4afb8deae500b05cd3be0bda16ef49a639e3db03545af0d108b917cb53747`, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid vectors), magic `1279739214` (`"LGEN"`)
- Runtime parity (`env -i PATH=""`, 2 runs, 65,536 B): `68d717d10cb79cafdf41e187537d5b5a5472416561e191bb2e7348b21dae0717`
