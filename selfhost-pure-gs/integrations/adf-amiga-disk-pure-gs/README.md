# adf-amiga-disk-pure-gs

Standalone deterministic Pure-GS zero-libc Amiga `.adf` OFS/FFS floppy bootblock header, geometry, and ones-complement 32-bit checksum validator gate (`BL-051`).

## Coverage

- Bootblock framing: `in_len >= 1024`, exact 3-byte ASCII `"DOS"` (`44 4F 53`) signature, flags byte in `0..7` (`OFS`/`FFS`, `INTL`, `DIRCACHE`).
- Checksum guard: BE32 bootblock checksum placeholder skip (`idx == 1`), safe 16-bit `(hi, lo)` split ones-complement 32-bit fold across all 256 words (zero signed `i32` bit-31 shifts), mismatch rejection.
- Geometry & rootblock bounds: BE32 `rootblock_sector` bit-31 clear and exact `880` (DD) / `1760` (HD), `sectors_per_track` (`11` DD / `22` HD), `heads == 2`, `cylinders == 80`.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero libc dependencies.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/adf-amiga-disk-pure-gs/adf_amiga_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/adf-amiga-disk-pure-gs/adf_amiga_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x41444631)`.
2-run SHA-256 output parity: `de668a6af84955f4bd157512c76dbe84291804e6824570e6e09198779ae80871`.
