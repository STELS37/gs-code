# Zero-Copy 4-Region Service Envelope ABI v1 Gate (`hdr`, `req`, `resp`, `auth`)

**Status:** VERIFIED (`GS_FRAME_ENVELOPE_GATE=PASS`, `assertions=29/29`, `regions=4`, `fields_tested=32`, `DET=true`, `zero_libc=1`)  
**Source Library:** `std/frame-envelope.gs` (imports `std/frame-abi`)  
**Specification:** `docs/ZERO_COPY_FRAME_ABI_SPEC.md`

## Artifacts

| File | Mode | Size | Entry | Flags |
|---|---|---:|---|---|
| `gs_frame_envelope.elf` | `--region-result` | 10,447 B | `fenv_dispatch_envelope` (`--ordinal -1`) | `--regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0` |
| `build_and_test.sh` | Pure POSIX gate | — | Resolves `import std/frame-abi` via `gs-build.sh --list-deps`, builds with `DET=true` + zero-libc, runs 29 live 4-region binary assertions in `env -i PATH=""` | Zero `node`/`python`/`awk`/`perl`/`ruby`/`/tmp` |

## 4-Region Memory Layout

- `r0 = resp` (`cap 64`): In-place zero-copy response buffer returned on `--region-result` (`[0]=magic`, `[1]=status`, `[2]=out_len`, `[3]=checksum`, `[4..]=payload`).
- `r1 = hdr` (`cap 16`): `[0]=magic(1196639540/"GSE4")`, `[1]=version(1)`, `[2]=opcode(1..3)`, `[3]=req_len`, `[4]=auth_len`, `[5]=req_cap_mask`, `[6]=nonce`, `[7]=deadline_epoch`.
- `r2 = req` (`cap 64`): Unpacked request payload (tested with 32 logical `i32` fields across `REDUCE_STATS`, `WEIGHTED_AUDIT`, and `DUAL_SLICE`).
- `r3 = auth` (`cap 16`): `[0]=principal_id`, `[1]=role_level`, `[2]=granted_cap_mask`, `[3]=now_epoch`, `[4]=token_tag`.

## Fail-Closed Security Matrix (Verified Live)

| Code | Name | Verified Trigger |
|---:|---|---|
| `1` | `ENV_ERR_BAD_MAGIC` | `hdr[0] != 1196639540` |
| `2` | `ENV_ERR_BAD_VERSION` | `hdr[1] != 1` |
| `3` | `ENV_ERR_BOUNDS` | `req_len > 64` or `auth_len < 5` |
| `4` | `ENV_ERR_BAD_OPCODE` | `opcode = 9` |
| `5` | `ENV_ERR_CAP_DENIED` | `(granted_cap_mask & req_cap_mask) != req_cap_mask` |
| `6` | `ENV_ERR_EXPIRED` | `now_epoch > deadline_epoch` |
| `7` | `ENV_ERR_AUTH_TAG` | `auth[4] != expected_tag(hdr, req, auth)` |
