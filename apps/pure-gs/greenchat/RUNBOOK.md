# GreenChat Release Pack v48 (`GC-RELEASE-V48`)

- Pure GS (`0` `.js`/`.mjs`, zero `/` or `%` in code lines).
- Compiled on `stack53-rc/gen4` (`319,670 B` S1–S5, `SHA256SUMS c2a7652a...` `7/7 OK`) with `env -i PATH=""` and `--ordinal -1 --regions 0 --scalars 9`.
- Extends `gc15_ext_flags` (`ext3_flags`, 9th scalar) with bits `48..51` (error codes `90188..90191`):
  - `bit 48` (`281474976710656`): `route_epoch_revoked` (`re_rv`) -> `90188` (fail-closed)
  - `bit 49` (`562949953421312`): `audit_token_expired` (`at_ex`) -> `90189` (fail-closed)
  - `bit 50` (`1125899906842624`): `gateway_pin_mismatch` (`gp_mm`) -> `90190` (fail-closed)
  - `bit 51` (`2251799813685248`): `gc49_v49_cluster_anchor_age_err` (`ca_ag`) -> `90191` (`ns - max(lt, rt) > 1298798110310400`)
- Verification:
  - `./verify_gc_pack_v48.sh`
  - Checks `SHA256SUMS` (`6/6 OK`), `JS_MJS_COUNT=0`, `NO_DIV_MOD_OK`, `ELF64_OK`, `DET_OK`, `3,956/3,956` structured (`3,876` compat + `80` new `v49`), `1,000/1,000` fuzz, `200/200` soak.
