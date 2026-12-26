# systemd-ukify-ini-hdr-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for `ukify(1)` Unified Kernel Image INI configuration files.

## Supported Syntax & Policy Rules
- Sections: `[UKI]` (required, single instance), `[PCRSignature:<name>]` (optional, non-empty name)
- Comments (`#`, `;`), blank lines, `LF`/`CRLF`
- Allowlisted keys (11 total, per-section duplicate rejection via 11-bit mask):
  - Paths / strings: `Linux`, `Initrd`, `Cmdline`, `OSRelease`, `Splash`, `Uname`, `PCRPKey`, `Output`
  - `PCRBanks`: comma-separated `sha1|sha256|sha384|sha512|sm3_256`
  - `SignKernel`: `yes|no|true|false`
  - `SecureBootSigningTool`: `sbsign|pesign|systemd-sbsign`
- Error codes: 1=control byte, 2=empty/missing `[UKI]`, 3=bad/unknown section, 4=duplicate `[UKI]`, 5=key before section, 6=missing `=`/malformed line, 7=unknown key, 8=duplicate key, 9=empty value, 10=bad `SignKernel`, 11=bad `PCRBanks`, 12=bad `SecureBootSigningTool`.

## Build & Self-Test ABI
Compiled deterministically via `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.
- Output header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x554b4931)`
- Per-test flags at `s[7944..7987]` (44 deterministic self-tests)
