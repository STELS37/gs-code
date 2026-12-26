# jv3-trs80-disk-pure-gs

Standalone deterministic Pure-GS zero-libc TRS-80 `.jv3` floppy disk image sector header entry table and write-protect flag validator gate (`BL-051`).

## Coverage

- Bounded JV3 sector-header table prefix: `1..64` 3-byte entries `{track, sector, flags}` followed by trailing write-protect byte in `{0x00, 0xFF}`.
- Free slots: `track == 0xFF && sector == 0xFF && flags == 0xFF` accepted and counted; malformed partial `0xFF` entries rejected (`err=3`).
- Used slots: `track <= 99` (`err=4`), `sector <= 35` (`err=5`), `size_code = flags & 3` (`0->256, 1->128, 2->1024, 3->512`), side bit `(flags >> 4) & 1`, density bit `(flags >> 7) & 1`.
- Cumulative sector data length overflow guard (`err=6`, cap `1073741823`), invalid write-protect byte rejection (`err=2`), and truncation/bounds rejection (`err=1`).
- Strict single-use linear `s:ints`, flat `iterate`, zero recursion, zero libc dependencies, `44/44` self-test vectors.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/jv3-trs80-disk-pure-gs/jv3_trs80_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/jv3-trs80-disk-pure-gs/jv3_trs80_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x4a563331)`.
2-run SHA-256 output parity: `bf4e9cba64c3b53c730c5e2689bcd49bccce9947007d9b86599005972e7abb59`.
