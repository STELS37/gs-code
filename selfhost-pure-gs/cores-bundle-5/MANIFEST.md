# gs-code/src Pure-GS Zero-Libc Bundle 5

Direct-to-main bundle in `/srv/projects/gs-code/selfhost-pure-gs/cores-bundle-5/`. Contains 3 verified zero-libc static ELF64 pure-GS cores (total **31,960 B** ELF64, **9,480 B** `.gs` source) with `dynamic_section=false`.

| Core | ELF64 size | ELF64 SHA-256 | `.gs` size | `.gs` SHA-256 |
| --- | ---: | --- | ---: | --- |
| `gs_constructive_core` | 12,884 B | `79faba524df5e6d07c86ced7ec87123658ec880a27d0a6dfbfae93df452d3527` | 3,645 B | `a415c40bdcb3cde5752c88b9fd1bdcc974cea23f7a293928f1cdbc1371b30aa1` |
| `native_raster_kernel` | 8,576 B | `80471a141d87af75d52d8c77e3e1ae3cf425b4d0c83b96c7fb1485e477d192bb` | 3,344 B | `51ce401f785322f58ea84dd62a19975c3f2db6bfad0f69d829c1db4fb020e698` |
| `gs_tensor_core` | 10,500 B | `c5ada1453604818012cf39339419cb42df68affabd29d07f8aa4537f1a11c784` | 2,491 B | `9bf8ba73a1d15be9890ee35dcca3995122cce1bdcdd5b60f2df48002660e24dc` |

## Verification

Run `sh verify_all_3.sh` inside `selfhost-pure-gs/cores-bundle-5/` (pure POSIX `sh`, no `awk`/`python`/`node`, hashes checked via `env -i PATH="" "$DIR/../bin/gs_sha256.elf"`).
