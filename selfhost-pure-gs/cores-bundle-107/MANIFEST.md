# Pure-GS Staging Bundle 105 (`next-310..312`)

Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8`, `env -i PATH=""`, `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`).

## Included Cores

1. `next-310` — `src/generated/native-elf-record.mjs` (`15,651 B`, sha256 `15d7013feb0415e776deec99e950e9d73bb57642e110e89187e7b61e2bab3644`)
   - `src/gs_native_elf_record_core.gs` (`2,614 B`, sha256 `860521b2010c31b212bd5c02054432d4344953ccf8f8215d8069c34ae038ddd5`)
   - `bin/gs_native_elf_record_core.elf` (`10,304 B`, sha256 `36f622ceda95f8aac78f7d83e1b02960054219b1ca65dd341bea9e572f8fb809`)
   - Scalar ABI (`modes 0..10`): table lengths (`record_len`) and exact x86-64 machine-code byte sequences for `record_frame`, `record_header`, `record_init`, `record_load`, `record_store`, `record_region`, `record_first`, `record_bool`, `record_payload`, `record_empty`.

2. `next-311` — `src/generated/native-parser-graph.mjs` (`23,899 B`, sha256 `5b1d039164adfd6eebd81ae43824511335951b689165b1c86b18a3bae3af36c7`)
   - `src/gs_native_parser_graph_core.gs` (`792 B`, sha256 `96ee12111d54caab6ec454b9c784c72704090ec954a4ca8140099ce0cec284f9`)
   - `bin/gs_native_parser_graph_core.elf` (`3,664 B`, sha256 `cf05f6f447a95eb5acec4615112ad9283dd31d570c711ec0807ef1d467e5da26`)
   - Scalar ABI (`modes 0..4`): `pg_workspace`, `pg_frame`, `pg_address`, `pg_punctuation`, `pg_token_capacity`.
   - `--regions 0` ceiling note: `pg_field`/`pg_peek`/`pg_fail`/`pg_phase`/`pg_new_frame`/`pg_push`/`pg_node`/`pg_value`/`pg_start`/`pg_let_*`/`pg_match_*`/`pg_step`/`pg_parse*`/`pg_token_step`/`pg_tokens` mutate persistent int-array AST/token graph regions; lowering plan is region-ABI (`--regions >= 1`) driven by these scalar addressing kernels.

3. `next-312` — `src/generated/native-x86-crypto.mjs` (`30,679 B`, sha256 `9c1387462fbece3b089776b2b3bb243462d1f345b9f46ce5f0b6680841abe2df`)
   - `src/gs_native_x86_crypto_core.gs` (`2,517 B`, sha256 `219164f7a5d9c24ae028b4ef1dc95781ad4f828800232c5f82ba25fff432e438`)
   - `bin/gs_native_x86_crypto_core.elf` (`9,504 B`, sha256 `7ce48a0f11e9d74be321c84ea07bab952585280ea6817c60ccdbb1823933549d`)
   - Scalar ABI (`modes 0..5`): exact byte tables for `crypto_word_endian` (`f11`), `crypto_gcm_nibble_mask` (`f41`), `crypto_gcm_reverse_nibbles` (`f42`), `crypto_gcm_polynomial` (`f43`), `crypto_internal_return` (`f54`), and full 16x16 `crypto_gcm_tail_mask(row, col)` (`f44`).

Totals: `5,923 B` `.gs` / `23,472 B` static zero-libc ELF64. Zero-Python verification via `verify_all_3.sh` using repo-local pure-GS gates (`../bin/` or `/srv/projects/gs-code/selfhost-pure-gs/bin/`).
