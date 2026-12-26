# GS Code Minimal Bootstrap Supply-Chain Bundle

Only **7** tracked `.elf` files exist in Git (all zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic, `<1 MB` total).
Derived `.elf` artifacts are built on demand into `.gs-cache/cas/<sha256>` and never committed.

| Artifact | Bytes | SHA-256 | Role |
|---|---:|---|---|
| `bootstrap/gs-seed.x86_64.elf` | `94264 B` | `388427bb815026ff5ec58ca822c7e262f01ac571b5c74a03857cfe006eba405a` | `gs multicall v17` seed |
| `bootstrap/stages/gs_launcher_p2.elf` | `79069 B` | `5867847aa59288e4f1f06ad4a1e64093f84aecadbf8c8676301292b7ce804747` | stage |
| `bootstrap/stages/native-record-elf-linker-linux.elf` | `290095 B` | `53daf7fe4b4626ab0300e41539d3abbc0718dc6ec2100b8125350d6c0bd4aaf3` | stage |
| `bootstrap/stages/native-record-emitter-linux.elf` | `102015 B` | `ae77f186e3880a1f31521a43c54cae6c4536bd791bcba3f121acecf0b813e414` | stage |
| `bootstrap/stages/native-record-projector-linux.elf` | `103695 B` | `8771475c48a6ec91ab3705f39f0f8d5bc09b43bb7a4f623afcb4276f7c6203c8` | stage |
| `bootstrap/stages/native-source-inventory-builder-linux.elf` | `105823 B` | `b355ad726962c7f46b161463c7654eac6b84f1a3a59e934aa3b4cc4becf09f9d` | stage |
| `bootstrap/stages/native-source-inventory-resolver-linux.elf` | `48719 B` | `1861d230d6d7cc4120080dbefbb336671b548d2bd7c4cc214fbadf004cff8e98` | stage |

**Total tracked ELF bytes:** `771248 B` (`753.17 KiB`, `<1 MB`).

## Verification (`env -i PATH=""`)
- `./bootstrap/gs-seed.x86_64.elf doctor .`
- `./bootstrap/gs-seed.x86_64.elf selftest`
- `./bootstrap/gs-seed.x86_64.elf fixed-point` (`5/5_PASS`)
