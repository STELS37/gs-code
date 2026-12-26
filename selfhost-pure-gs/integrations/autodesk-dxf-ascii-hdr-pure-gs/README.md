# autodesk-dxf-ascii-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for AutoCAD ASCII `.DXF` group-code framing (`0/SECTION/2/HEADER`, balanced `ENDSEC`, `$ACADVER`, terminating `0/EOF`).

## Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/autodesk-dxf-ascii-hdr-pure-gs/autodesk_dxf_ascii_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/autodesk-dxf-ascii-hdr-pure-gs/autodesk_dxf_ascii_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verify

```sh
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  ./selfhost-pure-gs/integrations/autodesk-dxf-ascii-hdr-pure-gs/autodesk_dxf_ascii_hdr_pure_gs_gate.elf | \
  sha256sum
```

## Properties

- **Source**: `autodesk_dxf_ascii_hdr_pure_gs_gate.gs` (350 lines)
- **ELF64 binary**: `autodesk_dxf_ascii_hdr_pure_gs_gate.elf` (69690 bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Build SHA-256**: `c36342d9371de5d74ea49fe42722a521388f257468b1831ad79e713e90845520`
- **Runtime stdout SHA-256**: `942be1d245bede208a71d970b19ab6dc815040d8b0430e601a23200d427dcd53`
- **Self-test header**: `magic=0x44584630` (`"DXF0"`), `PASS=44/44`, `DET_SUM=990`
- **Validation coverage**: LF/CRLF line framing, bare CR & control char rejection, non-negative integer group codes `0..1071`, exact 32-bit split ASCII keyword matching for `SECTION`/`ENDSEC`/`EOF`/`HEADER`/`TABLES`/`BLOCKS`/`ENTITIES`/`$ACADVER`, `AC1009`..`AC1032` version checks, truncation, unbalanced sections, missing EOF, and trailing bytes after EOF.
- **No external helpers**: 0 new `.sh`, `.py`, `.mjs`, or `.c` files.
