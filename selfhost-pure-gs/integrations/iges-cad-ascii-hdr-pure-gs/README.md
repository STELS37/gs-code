# iges-cad-ascii-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for IGES (`.IGS`/`.IGES`) 80-column fixed-width ASCII records, section ordering (`S -> G -> D -> P -> T`), right-aligned sequence numbers, and Terminate (`T`) section counts (`SxxxxxxxGxxxxxxxDxxxxxxxPxxxxxxx`).

## Files
- `iges_cad_ascii_hdr_pure_gs_gate.gs` — pure-GS validator and self-test suite (44 vectors)
- `iges_cad_ascii_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`` B, `sha256: `)
- `SHA256SUMS` — checksums for files in this directory

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/iges-cad-ascii-hdr-pure-gs/iges_cad_ascii_hdr_pure_gs_gate.gs \
  iges_cad_ascii_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Run with the standard 8-byte region-0 stdin header (`[8192, 0]` little-endian i32) plus 32768 zero bytes under `env -i PATH=""`. Expected output: 32768 bytes, `HDR=(1229407571, 1, 0, 44, 44, 44, 80, 16)`, 2-run SHA-256 parity ``.
