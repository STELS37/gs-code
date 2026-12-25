# Subsystem: primary-directory (Gap Matrix Block #21)

- Source module: `src/generated/native-primary-directory.mjs` (`4,303 B`, `semanticHash=6af88d140fbebba1fe084f0d42c0f655b53c19dba3509ed5e218cbc7453a0a26`)
- Pure-GS source: `src/selfhost/primary-directory.gs` (read-only; subsystem-local `pd_wrap.gs` adds `ints`-taking wrappers for scalar entry points `primary_key_page_slot_r` and `primary_key_hash_finish_r`)
- Compiler: `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""`
- Verification: `DET_SLOT=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `ALL_PASS=10` (6/6 differential WASM parity + 4/4 fail-closed negative wire checks on `primary_key_page_apply.elf`), `SHA256SUMS 6/6 OK`
- Total binary size: `12,804 B`

| Binary | Entry Point | Flags | Size (B) | SHA-256 |
|---|---|---|---:|---|
| `primary_key_page_slot.elf` | `primary_key_page_slot_r` (ord `14`) | `--regions 1 --scalars 1 --bool-mask 0 --geo 1,0,0` | `1,709` | `a057bef9846a3c81bb28f9b43b22d91f54325714b5ee586800ec89dc27130fe2` |
| `primary_key_page_get.elf` | `primary_key_page_get` (ord `4`) | `--regions 1 --scalars 1 --bool-mask 0 --geo 128,0,0` | `1,692` | `664ba93200c98847a5c327fff5a52c1c300eb7f507dc76f142fad08b722f3cc6` |
| `primary_key_page_apply.elf` | `primary_key_page_apply` (ord `7`) | `--regions 1 --scalars 1 --bool-mask 0 --geo 384,0,0 --region-result` | `2,380` | `8a138728f0de1c866ea238e07ec36f7ad3539410039aa95180adbfc9ea8db609` |
| `primary_key_hash.elf` | `primary_key_hash` (ord `11`) | `--regions 1 --scalars 2 --bool-mask 0 --geo 64,0,0` | `2,066` | `6671a6ab52f8e1beba060e5b395d07091f576cd1ba894aaba31d699feedf8e95` |
| `primary_key_hash_finish.elf` | `primary_key_hash_finish_r` (ord `15`) | `--regions 1 --scalars 1 --bool-mask 0 --geo 1,0,0` | `2,163` | `64ccce46ccb5983a1b8f3d329e94a656a7e953accdd49e153af5e4f67c8fc7f1` |
| `primary_key_fingerprint.elf` | `primary_key_fingerprint` (ord `13`) | `--regions 1 --scalars 2 --bool-mask 0 --geo 64,0,0` | `2,794` | `04caa279436a0c711294f07313d2d05553985c7a6924c1fbdd5d676fbc527d10` |

Remaining 0-arg constants in `native-primary-directory.mjs`: `primary_key_page_width` (`128`), `primary_key_page_promote` (`32`), `primary_key_page_demote` (`16`).
