# nrrd-sci-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **NRRD (`"NRRD0001".."NRRD0005"`) scientific N-D raster ASCII headers**.

## Validated Fields
- Exact 7-byte magic `"NRRD000"` + version digit `'1'..'5'` + `'\n'`
- Printable ASCII (`0x20..0x7E`), tab (`0x09`), and LF (`0x0A`) bytes across the header block
- Blank-line separator `"\n\n"` terminating the header
- Required fields:
  - `type:`
  - `dimension:` (`1..8`)
  - `sizes:` (positive integers matching `dimension`)
  - `encoding:` (`raw`, `ascii`, `gzip`, or `bzip2`)

## Build & Properties
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Static zero-libc ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Binary size: `` bytes
- Build / ELF SHA-256 (2x parity under `env -i PATH=""`): ``
- Runtime stdout SHA-256 (2x parity under `env -i PATH=""`, 32,768 B): ``
- Self-tests: `44/44 PASS` (`MAGIC=0x4e525244`, `DET_SUM=990`)

## Files
- `nrrd_sci_hdr_pure_gs_gate.gs`
- `nrrd_sci_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
