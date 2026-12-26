# GS Code Minimal Bootstrap Supply-Chain Bundle

Only **7** tracked `.elf` files exist in Git (all zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic, `<1 MiB` total).
Derived `.elf` artifacts are built on demand into `.gs-cache/cas/<sha256>` and never committed.

| Artifact | Bytes | SHA-256 | Role |
|---|---:|---|---|
| `bootstrap/gs-seed.x86_64.elf` | `100536 B` | `34a875d8ff423b8773f8c02d0300eea3b6b404f5831035c17c601229d916364e` | `gs multicall v18` seed |
| `bootstrap/stages/gs_launcher_p2.elf` | `79069 B` | `5867847aa59288e4f1f06ad4a1e64093f84aecadbf8c8676301292b7ce804747` | stage |
| `bootstrap/stages/native-record-elf-linker-linux.elf` | `290111 B` | `eb5f9de9ebd8614eda005331caea786e598128aec5e94711099ba368c079accd` | stage |
| `bootstrap/stages/native-record-emitter-linux.elf` | `103535 B` | `99ac7e463f8827bd4d80db21af912302da41081577352c292d11fe2bcb2e0d92` | stage |
| `bootstrap/stages/native-record-projector-linux.elf` | `105263 B` | `0c9ca2b490180199735090ca244afa3e8f1d4a898a693cf9fac7b3e59a29e3ca` | stage |
| `bootstrap/stages/native-source-inventory-builder-linux.elf` | `107471 B` | `c73c845402743d9b7cfb3539cf770467639e467c812c32c96394ecd3a60e67f5` | stage |
| `bootstrap/stages/native-source-inventory-resolver-linux.elf` | `48847 B` | `06c29c798ea1d47825fd40db2e5a4681ca7153a46f1ed058226a9be4f8d75bf8` | stage |

**Total tracked ELF bytes:** `834832 B` (`815.27 KiB`, `<1 MiB`).

## Verification (`env -i PATH=""`)
- `./bootstrap/gs-seed.x86_64.elf doctor .`
- `./bootstrap/gs-seed.x86_64.elf selftest`
- `./bootstrap/gs-seed.x86_64.elf fixed-point` (`5/5_PASS`)
