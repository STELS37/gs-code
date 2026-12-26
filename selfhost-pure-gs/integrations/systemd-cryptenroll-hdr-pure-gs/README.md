# systemd-cryptenroll-hdr-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for `systemd-cryptenroll(1)` TPM2, FIDO2, and PKCS#11 enrollment option lists.

## Supported Options & Policy Rules
- Comma- or whitespace-separated options, `#` comments, blank lines, `LF`/`CRLF`
- Allowlisted options (11 total, duplicate rejection via 11-bit mask):
  - `tpm2-device`: `auto` or `/dev/...`
  - `tpm2-pcrs`: PCR indices `0..23` joined by `+`
  - `tpm2-with-pin`: `yes|no|true|false`
  - `fido2-device`: `auto` or `/dev/...`
  - `fido2-with-client-pin`, `fido2-with-user-presence`, `fido2-with-user-verification`: `yes|no|true|false`
  - `pkcs11-token-uri`: `auto` or `pkcs11:...`
  - `recovery-key`, `password`: flag-only (no `=value`)
  - `wipe-slot`: `all|empty|tpm2|fido2|pkcs11|recovery|password` or slot `0..31`
- Error codes: 1=control byte, 2=unknown option, 3=duplicate option, 4=invalid bool, 5=invalid PCR list, 6=invalid device path, 7=invalid PKCS#11 URI, 8=flag/value mismatch, 9=invalid `wipe-slot`, 10=malformed syntax.

## Build & Self-Test ABI
Compiled deterministically via `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.
- Output header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x43524531)`
- Per-test flags at `s[7944..7987]` (44 deterministic self-tests)
