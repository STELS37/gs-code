# gs-code Staging Bundle #58

- **Directory:** `/tmp/gs-staging-src-bundle-58/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Totals:** `3` cores (`next-171`–`next-173`, deduping `next-170`/`next-171` by keeping `next-171`), `19,968 B` ELF64, `7,182 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `PT_INTERP=0`, `NEEDED=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Core | `.gs` (B) | `.gs` SHA-256 | `.elf` (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `next-171` | `gs_python_codegen_core` | 3,255 | `13ee3da92a0666fb578ef370fefe5b3ad2076f0d1ef6338767291283726aa81f` | 8,128 | `5f5baf4ca68ae489ac760d226e38bd6c1b2f4cdd327bfcfc07cd71300b7bf133` |
| `next-172` | `gs_documentation_core` | 2,248 | `b98681bccc5bbe4a42832e95603509887b26f632e15ff75b59a4b2f8a58477fa` | 6,800 | `a55a3218a10c782053459734b45ae9254a4c8c1cc7668aba7e09ca645c19aa43` |
| `next-173` | `native_physical_buffer_core` | 1,679 | `9d4064992ee5efe5442a748d1b2af4b9bdab489e1e021739130d0436a984fbd8` | 5,040 | `4c52533eaf3a1682a4ba96450e02dc27d898637b10c99c6d6f85358cc9381e4a` |
