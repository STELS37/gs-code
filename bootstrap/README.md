# GS Code Minimal Bootstrap Supply-Chain Bundle

Only **7** tracked `.elf` files exist in Git (all zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic, `<1 MB` total).
Derived `.elf` artifacts are built on demand into `.gs-cache/cas/<sha256>` and never committed.

| Artifact | Bytes | SHA-256 | Role |
|---|---:|---|---|
| `bootstrap/gs-seed.x86_64.elf` | `94264 B` | `388427bb815026ff5ec58ca822c7e262f01ac571b5c74a03857cfe006eba405a` | `gs multicall v14` seed |
| `bootstrap/stages/gs_launcher_p2.elf` | `79069 B` | `5867847aa59288e4f1f06ad4a1e64093f84aecadbf8c8676301292b7ce804747` | stage |
| `bootstrap/stages/native-record-elf-linker-linux.elf` | `287503 B` | `55a1bb83b1e72686d37f11a8835b195ee2ca5690584fa95a4634e6159a0f1261` | stage |
| `bootstrap/stages/native-record-emitter-linux.elf` | `80191 B` | `6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b` | stage |
| `bootstrap/stages/native-record-projector-linux.elf` | `90335 B` | `56e3c004f605ccc8552d7f5fd4e65450c5f0908f65dfaeaa90a23bbfda32cd69` | stage |
| `bootstrap/stages/native-source-inventory-builder-linux.elf` | `105823 B` | `b355ad726962c7f46b161463c7654eac6b84f1a3a59e934aa3b4cc4becf09f9d` | stage |
| `bootstrap/stages/native-source-inventory-resolver-linux.elf` | `34063 B` | `d4121e1c5ef879ee28d60daf13c759e4bf69d6b9d16143d8751ed99a4de581d3` | stage |

**Total tracked ELF bytes:** `771248 B` (`753.17 KiB`, `<1 MB`).

## Verification (`env -i PATH=""`)
- `./bootstrap/gs-seed.x86_64.elf doctor .`
- `./bootstrap/gs-seed.x86_64.elf selftest`
- `./bootstrap/gs-seed.x86_64.elf fixed-point` (`5/5_PASS`)
