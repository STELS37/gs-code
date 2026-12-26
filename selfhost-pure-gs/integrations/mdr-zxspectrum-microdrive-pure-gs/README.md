# mdr-zxspectrum-microdrive-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and security validator for ZX Spectrum Interface 1 Microdrive `.mdr` 543-byte sector records and header/descriptor/data modulo-255 checksums.

## Validated Layout (543-byte sector record)
- Container length: `buf_len >= 543`, `buf_len % 543 == 0` or `(buf_len - 1) % 543 == 0` with trailing `write_protect` in `{0, 1}`
- Header `0..14`: `hdflag` bit 0 == 1, `hdnumb` in `1..254`, 2 zero unused bytes, 10-byte printable ASCII cartridge name, `hdchk` mod-255 over `0..13`
- Descriptor `15..29`: `recflg`, `recnum`, LE16 `reclen <= 512`, 10-byte printable ASCII filename, `deschk` mod-255 over `15..28`
- Payload `30..542`: 512-byte payload + `datachk` mod-255 over `30..541`

## Self-Test Gate
- Binary: `mdr_zxspectrum_microdrive_pure_gs_gate.elf` (` B`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- Vectors: `44/44 PASS` — `(1, 44, 44, 0, 16, 14, 14, 0x4D445231)`
  - Group A (16): framing, size mod 543, `write_protect`, `hdflag`, `hdnumb`, unused zero bytes
  - Group B (14): cartridge name, `hdchk`, `reclen`, filename
  - Group C (14): `deschk`, `datachk`, payload bit-flips, edge cases
- 2-run SHA-256 parity (`env -i PATH=""`): ``
