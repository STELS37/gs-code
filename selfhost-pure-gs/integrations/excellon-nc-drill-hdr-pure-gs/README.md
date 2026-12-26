# excellon-nc-drill-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **Excellon NC Drill (`.DRL`/`.XLN`)** PCB drill files.

## Scope

Validates ASCII Excellon NC Drill header and body framing (`CR/LF` or `LF` line endings, printable ASCII `0x20..0x7E`):

- Mandatory leading `M48` header start
- Units declaration `METRIC` or `INCH` (with optional `TZ`/`LZ`, `,TZ`/`,LZ`, or space `TZ`/`LZ`)
- At least one tool definition `T<num>C<diam>` (`num` `1..99`, positive decimal diameter with at most one decimal point)
- Header terminator `%` or `M95`
- Body commands: optional `G05`/`G90`/`G91`, tool selection `T<num>` referencing a previously defined tool, `X<n>Y<n>` drill hits (optional leading `+`/`-`), `;` comments, and blank lines
- Mandatory terminating `M30` with no trailing commands

Rejects truncated/empty input, missing `M48`, missing units, missing tool definitions, undefined tool references, hits before tool selection, missing `%`/`M95`, missing `M30`, trailing commands after `M30`, invalid diameters, bare `CR`, and control/non-printable bytes.

## Build & Verification

Built deterministically with `gs_driver_p3.elf --det-compile`:

```text
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/excellon-nc-drill-hdr-pure-gs/excellon_nc_drill_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/excellon-nc-drill-hdr-pure-gs/excellon_nc_drill_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Verified metrics:

- Binary: `excellon_nc_drill_hdr_pure_gs_gate.elf` (31,850 B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: `2e89c2fe9ee41a06415c42e878ee5653621458e482490aa6dae6752ce4e665d4`
- Source: `excellon_nc_drill_hdr_pure_gs_gate.gs` (16,735 B, SHA-256 `16a76a1f0ad1762ebde10a5b1e146f75f0b379fac3dc33fc7153df4b33e214cd`)
- Self-test: `44/44 PASS` (12 positive, 32 negative)
- 2-run stdout SHA-256 parity under `env -i PATH=""`: `25cbf05ce9e2f2c6d3a809397cec5bbce6601fefb17d21fa4707f542256673fc`

## Files

- `excellon_nc_drill_hdr_pure_gs_gate.gs`
- `excellon_nc_drill_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
