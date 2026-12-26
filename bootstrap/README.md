# GS Code Trusted Bootstrap Manifest (Phase 0.1g)

- **Canonical seed:** `bootstrap/gs-seed.x86_64.elf` (72,864 B, static zero-libc ELF64 x86_64)
- **Canonical checksum:** `bootstrap/gs-seed.x86_64.elf.sha256` (`88f19273fc289716291ccfc0870e028c26030e0554f5b45b90dc582a6d64b86b`, verified from repo root via `sha256sum -c bootstrap/gs-seed.x86_64.elf.sha256`)
- **Minimal stage bundle:** `bootstrap/stages/` (6 ELF64 + `native-record-instruction-atlas.s32` + `SHA256SUMS`, verified via `(cd bootstrap/stages && sha256sum -c SHA256SUMS)`)
- **Tracked `.elf` policy:** strictly **7** `.elf` files in Git (`bootstrap/gs-seed.x86_64.elf` + 6 `bootstrap/stages/*.elf`); zero derived `.elf` committed. All derived binaries build on demand into `.gs-cache/cas/`.
- **Total bootstrap footprint (7 ELF + atlas):** **758,152 B** (`<1 MB`)
- **Zero-libc & determinism:** all 7 `.elf` files verified `INTERP=0 DYNAMIC=0 NEEDED=0`, `ELF64_ZERO_LIBC=PASS`, `DET=true`

## Canonical 7+1 Bootstrap SHA-256 Table

| File | Bytes | SHA-256 |
|---|---:|---|
| `bootstrap/gs-seed.x86_64.elf` | 72,864 | `88f19273fc289716291ccfc0870e028c26030e0554f5b45b90dc582a6d64b86b` |
| `bootstrap/stages/gs_launcher_p2.elf` | 79,069 | `5867847aa59288e4f1f06ad4a1e64093f84aecadbf8c8676301292b7ce804747` |
| `bootstrap/stages/native-source-inventory-builder-linux.elf` (S1) | 105,823 | `b355ad726962c7f46b161463c7654eac6b84f1a3a59e934aa3b4cc4becf09f9d` |
| `bootstrap/stages/native-source-inventory-resolver-linux.elf` (S2) | 34,063 | `d4121e1c5ef879ee28d60daf13c759e4bf69d6b9d16143d8751ed99a4de581d3` |
| `bootstrap/stages/native-record-projector-linux.elf` (S3) | 90,335 | `56e3c004f605ccc8552d7f5fd4e65450c5f0908f65dfaeaa90a23bbfda32cd69` |
| `bootstrap/stages/native-record-emitter-linux.elf` (S4) | 80,191 | `6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b` |
| `bootstrap/stages/native-record-elf-linker-linux.elf` (S5) | 287,503 | `55a1bb83b1e72686d37f11a8835b195ee2ca5690584fa95a4634e6159a0f1261` |
| `bootstrap/stages/native-record-instruction-atlas.s32` | 8,304 | `ff29b9cf1912422c78a2e1abc978e7ba34af092b3897f5d90164e019499ccde1` |

## Verified Clean-Clone Attestation (`env -i PATH=""`)

- `doctor .` → `GS_DOCTOR=PASS mode=self-contained seed_ok=1 seed_bytes=72864 launcher_ok=1 stages_ok=5/5 zero_libc=1`
- `selftest` → `GS_MULTICALL_SELFTEST=PASS checks=sha256,check-elf64,verify`
- `--fixed-point` → `SELFHOST_FIXED_POINT=5/5_PASS matches=5/5 zero_libc=5/5 total_s1_s5=597915B`
- `--det-compile` into `.gs-cache/cas/`:
  - `selfhost-pure-gs/src/gs_cli_pure.gs` → `97,645 B`, `det=1`, `zero_libc=1`, `67ca3a2073dea38650bd161c79585333f6dfb80b4e3e7d0fee67c8e30e62af88`
  - `apps/pure-gs/edge-proxy/main.gs` → `80,738 B`, `det=1`, `zero_libc=1`, `7c766c4445b6ecac93c40b0478f7d37a2bfe05f8e3400807f969e636123e8c47`
  - `std/verify_dns_tls_gate.gs` → `27,282 B`, `det=1`, `zero_libc=1`, `b8f2a0692b29bc0ba664d9e59e88215c1bff39837b2af35c6f0be333cd878c9a` (`RC=0`)
