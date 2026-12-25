# Staging Bundle #54 (`cores-bundle-54` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 |
|---|---|---:|---|---:|---|
| `next-158` | `native_append_core` | 5,472 B | `65c18d258e59c75da08b67e27b20b8ad1ae28187862d541dd1593e9b8da98028` | 1,962 B | `a72e14dc8f6f83b9b8d9511b9451c0a311c5b630e2017b593892de8e765b076c` |
| `next-159` | `gs_module_proof_core` | 7,280 B | `7e21c1c8360a829330c5102b86b0aaf0a3858303ebc028734cb6d6a9848d64ee` | 2,575 B | `4e247d74db46db4c5135d7eba17997fd491c6a993f8d1bee37bcac3e211212c6` |
| `next-160` | `gs_evolution_trial_core` | 7,888 B | `ffbedd89e712eab886ff0b929ac9c033ac58e88bc9498eff3f6c500dd3eedc4d` | 3,538 B | `34beb85ceff23bae9f4c0c91b287aee2feeaaa093358ee73b06a04d0d8490d97` |

Totals: `ELF64_BYTES=20640` (3/3), `SRC_BYTES=8075` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
