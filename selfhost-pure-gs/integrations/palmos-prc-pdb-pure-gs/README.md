# palmos-prc-pdb-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Palm OS `.prc`/`.pdb` 78-byte database headers and resource/record entry tables.

## Scope & Validation Rules

Validates the 78-byte Palm OS PRC/PDB header (`0x00..0x4D`) and walks all `num_records` entries via a flat `iterate(...)` pass:

- 32-byte NUL-padded printable ASCII `db_name` (`0x00..0x1F`): non-empty, printable ASCII (`0x20..0x7E`) before first NUL, all zero bytes after first NUL
- BE16 `attributes` (`0x20..0x21`): resource bit `0x0001` selects PRC (`10`-byte entries, BE32 `offset` at `+6`) vs. PDB (`8`-byte entries, BE32 `offset` at `+0`)
- BE16 `version` (`0x22..0x23`), bit-31-safe BE32 `create_time` (`0x24..0x27`) and `mod_time` (`0x28..0x2B`)
- 4-byte printable ASCII `type_id` (`0x3C..0x3F`) and `creator_id` (`0x40..0x43`)
- BE16 `num_records` (`0x4C..0x4D`): bounded `1..256`
- Subtraction-safe entry table bounds check: `78 + num_records * entry_size <= buf_len`
- Flat iterative entry walk verifying bit-31-safe BE32 offsets are strictly monotonic and satisfy `tbl_end <= offset < buf_len`

## Build & Verification Artifacts

- Source: `palmos_prc_pdb_pure_gs_gate.gs`
- Binary: `palmos_prc_pdb_pure_gs_gate.elf` (`55,018` bytes, static zero-libc ELF64)
- Flags: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true` (2x reproducible build parity)
- Binary SHA-256: `9e27f5686c1457d534c976d43fcf1c8c548d3c0fed030ca1b0d9c4eca6558c13`
- Self-test: `44/44 PASS` (`FAILS=[]`) under `env -i PATH=""`
- Output header: `magic=0x50444231` (`"PDB1"`)
- 2-run output parity SHA-256 (`32,768` bytes): `73f02bde4d5341a2843c77be4b3fc2a91d9343cc8dfb6ea35a148c41e6519123`

## Deterministic Build Command

```sh
gs_driver_p3.elf --det-compile \
  palmos_prc_pdb_pure_gs_gate.gs \
  palmos_prc_pdb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Stdin Format

`struct.pack('<II', 8192, 0) + b'\x00' * 32768`
