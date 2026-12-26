# mime-rfc2047-pure-gs

Standalone Pure-GS zero-libc RFC 2047 MIME encoded-word (`=?charset?Q|B?encoded-text?=`) parser/decoder and RFC 5322 email header folding/unfolding & header-injection security guard.

## Files
- `mime_rfc2047_pure_gs_gate.gs` — strict single-use linear `s:ints` source (`iterate(...)`, zero recursion, does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`).
- `mime_rfc2047_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary (`22970` bytes, `sha256: cd7042b35056fd609f8b74cfc1a640471289ff6d60a97e2897a8920bf7aaf4b9`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksum manifest for source, ELF64 binary, and README.

## Coverage (40/40 PASS)
- **Checks 1–10**: RFC 2047 encoded-word framing (`=?charset?Q|B?text?=`), charset allowlist (`UTF-8`, `US-ASCII`, `ISO-8859-1`, case-insensitive), encoding validation (`Q`/`B`), max length 75, nested/unclosed/malformed/whitespace rejection.
- **Checks 11–18**: Q-encoding decoder (`_` → space, `=XX` hex uppercase/lowercase, malformed hex rejection) and post-decode CRLF/bare-LF/NUL smuggling rejection.
- **Checks 19–26**: Base64 (`B`) decoder (padding `=`/`==`, malformed length/alphabet rejection) and post-decode CRLF/bare-LF/NUL smuggling rejection.
- **Checks 27–32**: RFC 5322 header folding/unfolding (`\r\n ` and `\r\n\t`), bare `\n`/`\r` rejection, line length (`<= 998`) and header count (`<= 64`) limits.
- **Checks 33–40**: Duplicate `From`/`Subject` rejection, header value CRLF/NUL check, `From`/`Reply-To` alignment check, and full end-to-end `=?UTF-8?B?SGk=?=` decode check.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mime-rfc2047-pure-gs/mime_rfc2047_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mime-rfc2047-pure-gs/mime_rfc2047_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
Executed under `env -i PATH=""` with `struct.pack("<Q", 8192) + b"\x00" * 32768`:
- `PASS=40/40`, `magic=0x4D323437` (`"M247"`), `abi_ver=1`
- 2-run SHA-256 parity: `fd9f30d2614c0d6829f937cbce8ef17366f514e4071b9b1d842711f649a443b7`
