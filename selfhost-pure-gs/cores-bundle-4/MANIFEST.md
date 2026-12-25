# gs-code/src Pure-GS Zero-Libc Bundle 4

Direct-to-main bundle in `/srv/projects/gs-code/selfhost-pure-gs/cores-bundle-4/`. Contains 3 verified zero-libc static ELF64 pure-GS cores (total **26,628 B** ELF64, **11,656 B** `.gs` source) with `dynamic_section=false`.

| Core | ELF64 size | ELF64 SHA-256 | `.gs` size | `.gs` SHA-256 |
| --- | ---: | --- | ---: | --- |
| `gs_integer_arena_core` | 14,004 B | `5236e5f99797b4de820db0cec6583e451cb9c9b6ac34104c3b4c7feab4a4ce0f` | 5,045 B | `61873c6f963f0fa2dda8c26b680bb9b04f608ddc3f78d3e7cc7431e3991c2fa2` |
| `native_relations_kernel` | 5,952 B | `de79ecf59982eff4830631054b07cb5c3ab0c7f5d1a99eea659fd7de165b6ea8` | 3,532 B | `2f598c484356c1892bc6650653d2db6871e6caec1e11b89665cb67968fae3069` |
| `native_values_kernel` | 6,672 B | `dffbc956e7a4d2984ff1deb57e75056ba42b47ee1d793c9ac93f3f3c7a266769` | 3,079 B | `9c08d44227afcc29de47138a2cb7c9c951f5e1260a2076dfb565f820eebb8003` |

## Verification

Run `sh verify_all_3.sh` inside `selfhost-pure-gs/cores-bundle-4/` (pure POSIX `sh`, no `awk`/`python`/`node`, hashes checked via `env -i PATH="" "$DIR/../bin/gs_sha256.elf"`).
