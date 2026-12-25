# gs-code Staging Bundle #63

- **Directory:** `/tmp/gs-staging-src-bundle-63/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Totals:** `3` cores (`next-186`–`next-188`), `16,048 B` ELF64, `5,139 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `PT_INTERP=0`, `NEEDED=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Core | `.gs` (B) | `.gs` SHA-256 | `.elf` (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `next-186` | `gs_machine_linux_container_core` | 1,597 | `8bdb14aa0db77e5a31a05d5ac32380269cec208cf695085a4088726ae830222d` | 5,488 | `f5020c1b52555c7be92bc1aaa5fb494399b5d4e312b2b50cc6824a6b8795ecdd` |
| `next-187` | `gs_model_source_trace_core` | 1,944 | `c0e8e82d044435c8ac64bb44979724c6b26ef3c85bd7cd9c0b45aa27c07daf60` | 5,520 | `644f6d91c672d0f79fd5f676289dc58d9b5b8d35b9003d1f97a4aaff260945e7` |
| `next-188` | `gs_call_admission_core` | 1,598 | `b73fed50d860cd7c482ed588a34238345ff6faf3913570bc6856cec9e8f6af08` | 5,040 | `a91c52f284dbe8d802846551276473f3ebf53584fb0949b6c185bbc16e36fbc8` |
