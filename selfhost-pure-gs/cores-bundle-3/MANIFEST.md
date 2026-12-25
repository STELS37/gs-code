# gs-code/src Pure-GS Zero-Libc Bundle 3

Isolated staging bundle on `de3` (`/tmp/gs-staging-src-bundle-3/`). Contains 3 verified zero-libc static ELF64 pure-GS cores (total **22,984 B** ELF64, **7,218 B** `.gs` source) with `dynamic_section=false`.

| Core | Source module | ELF64 size | ELF64 SHA-256 | `.gs` size | `.gs` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `gs_edit_session_core` | `/tmp/gs-staging-src-next/` | 5,172 B | `354ee3e49ad2608330190d165de1ccbf97657cf4669109a8076a1531a7d60723` | 1,673 B | `47a2b5ae39a53b60af61e21a70138fc47f17a015a46b1f8cd0578df6821fff6e` |
| `gs_record_buffer_core` | `/tmp/gs-staging-src-recbuf/` | 8,580 B | `5680785ef744335a137631502c5b92cdcede71493c1e9428374377bb8f9431ac` | 2,578 B | `ae0ab19858e8fc8afad87f36e7ad32a9f2898986960ba456456e40e170a64a7e` |
| `native_language_core` | `/tmp/gs-staging-src-lang/` | 9,232 B | `2a9f490c4c2a346e76a156c1d43c5942db8de329698249e52e337f0726f0cf8f` | 2,967 B | `375125998fec7d08a54a82ca1714f7398baa887baed3bba6678f8f5f05a5fcda` |

## Verification

Run `sh /tmp/gs-staging-src-bundle-3/verify_all_3.sh` (pure POSIX `sh`, no `awk`/`python`/`node`, hashes checked via `env -i PATH="" /srv/projects/gs-code/selfhost-pure-gs/bin/gs_sha256.elf`).
