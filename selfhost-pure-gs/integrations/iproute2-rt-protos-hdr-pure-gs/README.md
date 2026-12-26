# iproute2-rt-protos-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Linux iproute2 `/etc/iproute2/rt_protos` routing protocol table files.

## Rules Verified
- Printable ASCII with `LF` or `CRLF` endings; rejects `NUL`, control bytes `< 32` (except `TAB`/`LF`/`CR`), `DEL`, and bare `CR` (error `2`).
- Document length bounds `1..512` bytes (error `1`); requires at least one valid entry (error `9`).
- `#` full-line and inline comments and blank/whitespace-only lines allowed.
- Exactly 2 whitespace-separated tokens per entry: `<id> <name>` (error `3`).
- `<id>`: unsigned decimal `0..255` with no sign and no leading zero on multi-digit IDs (error `4`).
- `<name>`: length `1..32`, characters `[A-Za-z0-9_.-]`, must not start with `-` or `.` (error `5`).
- Reserved canonical IDs enforced: `0 unspec`, `1 redirect`, `2 kernel`, `3 boot`, `4 static` (error `6`).
- Duplicate protocol IDs rejected (error `7`).
- Duplicate protocol names rejected within up to 16 entries per document (error `8`).

## Files
- `iproute2_rt_protos_hdr_pure_gs_gate.gs` — pure-GS source (2-`iterate` single-pass architecture, linear `ints` state, zero libc)
- `iproute2_rt_protos_hdr_pure_gs_gate.elf` — deterministically compiled static zero-libc ELF64 (`--geo 16384,0,0 --region-result`)
- `SHA256SUMS` — checksums for source, ELF64 binary, and README

## Verification
- Build: `env -i PATH="" ../../bin/gs_driver_p3.elf --det-compile iproute2_rt_protos_hdr_pure_gs_gate.gs iproute2_rt_protos_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Run: `(printf '\000\100\000\000\000\000\000\000'; dd if=/dev/zero bs=65536 count=1 2>/dev/null) | env -i PATH="" ./iproute2_rt_protos_hdr_pure_gs_gate.elf`
- Self-tests: `44/44 PASS` (`20` positive + `24` negative) with `env -i PATH=""` 2-run stdout parity (`65,536` bytes).
- Summary magic at slot `16006`: `1381257298` (`"RTPR"`).
