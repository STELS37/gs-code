# wii-tik-ticket-pure-gs

Standalone deterministic Pure-GS zero-libc Nintendo Wii `.tik` v0 signed ticket header and title metadata validator gate (`BL-051`).

## Coverage

- Exact 676-byte (`0x2A4`) Wii v0 ticket check (`err=1` on size mismatch).
- BE32 `sig_type` allowlist (`0x000..0x003`): `0x00010000` (RSA-4096), `0x00010001` (RSA-2048), `0x00010002` (ECDSA); rejects all other values (`err=2`).
- 60-byte signature zero padding (`0x104..0x13F`, `err=3` with exact offending offset).
- 64-byte printable ASCII `issuer` (`0x140..0x17F`): non-empty, strict printable ASCII (`0x20..0x7E`), trailing NUL padding with zero non-NUL bytes after first NUL (`err=4`).
- `tik_version == 0` (`0x1BC`, `err=5`), preserves `ca_crl_version` (`0x1BD`) and `signer_crl_version` (`0x1BE`).
- 8-byte `title_id` (`0x1DC..0x1E3`): non-zero (`high != 0 || low != 0`, `err=6`).
- `common_key_index` (`0x1F1`) in `{0, 1}` (retail / Korean, `err=7`).
- Strict single-use linear `s:ints`, flat `iterate`, zero recursion, zero libc dependencies, `44/44` self-test vectors.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/wii-tik-ticket-pure-gs/wii_tik_ticket_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/wii-tik-ticket-pure-gs/wii_tik_ticket_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, meta_ok=1, abi_ver=1, magic=0x54494b30)`.
2-run SHA-256 output parity: `357596e0a58d86e84823bbea4a4f131d78d79077b8caf6bafdfe1e17f7e3caa9`.
