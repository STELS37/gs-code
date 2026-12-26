# lsb-release-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Linux `/etc/lsb-release`.

## Scope
- Allowlisted keys: `DISTRIB_ID`, `DISTRIB_RELEASE`, `DISTRIB_CODENAME`, `DISTRIB_DESCRIPTION`.
- Supports `KEY=VALUE` (unquoted `[A-Za-z0-9._+-]`), `KEY="VALUE"` (printable ASCII without `"`/`\`), `#` full-line comments, `LF`/`CRLF`.
- Rejects: unknown/lowercase/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage after closing quote, spaces/quotes/`#` in unquoted values, bare `CR`, control bytes, `DEL`.

## Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result`
- Binary: `lsb_release_etc_hdr_pure_gs_gate.elf` (`61770` B, sha256 `7ddbf708a71bf9298ac851058137bec03403529c36f09746cd84cd53f3490b3b`, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid vectors), magic `1280524882` (`"LSBR"`)
- Runtime parity (`env -i PATH=""`, 2 runs, 65,536 B): `d15150bf10d780b77aff7c1a511e48ae16340690b71e7ec940f75f9f23ee228f`
