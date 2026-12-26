# cddl-rfc8610-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 RFC 8610 CDDL (Concise Data Definition Language) rule, group, map/array, occurrence indicator, and builtin type header validator gate.

## Validated Rules
- ASCII printable framing (`0x20..0x7E`), `LF` / `CRLF` line endings, `;` line comments; rejects invalid control bytes, lone `CR`, and `DEL`.
- Rule definitions: `ident = type`, `ident /= type`, and `ident //= group` (requires `>= 1` valid rule).
- Balanced `{}`, `[]`, and `()` delimiters (stack depth `<= 16`), including multi-line rules.
- Occurrence indicators (`?`, `*`, `+`), choice operator (`/`), map arrow (`=>`) and cut (`^=>`), range operators (`..`, `...`), quoted text strings (`"..."` with escape handling), and builtin type identifiers (`uint`, `nint`, `int`, `tstr`, `bstr`, `text`, `bytes`, `bool`, `nil`, `null`, `any`, `float`).
- Rejects unbalanced/mismatched delimiters, empty RHS, duplicate bare `=` rule definitions, invalid control bytes, unterminated strings, broken `^=>` cuts, invalid dot runs (`.` / `....`), and missing rule operators.

## Verification
- Build: `env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/cddl-rfc8610-hdr-pure-gs/cddl_rfc8610_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/cddl-rfc8610-hdr-pure-gs/cddl_rfc8610_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF: `529338` bytes, `SHA-256: d0c07c76da573a9d5afc9ebe61e060a03fb90877027ea5ee8062570ac3962ca6`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `44/44 PASS` (`magic=0x4344444c`, `"CDDL"`), 2-run parity under `env -i PATH=""`: `3313335aa47a1aa85104ab1bdc928e5766fc2e5db28e233fedd15aa32966f8a2`
