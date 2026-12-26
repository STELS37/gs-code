# rpc-xdr-nfs-pure-gs

Autonomous deterministic Pure-GS zero-libc RFC 5531 ONC RPC v2 and RFC 4506 XDR parser & security verifier.

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, `iterate` loops only, single-use bindings, zero signed bit-31 shifts; zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **ONC RPC v2 (RFC 5531)**:
  - TCP record marking: `last_frag=1` strict guard, `1 <= frag_len <= 65536`, MSB overflow rejection, exact buffer match (reject truncation and trailing bytes).
  - Message framing: `msg_type` (`0=CALL`, `1=REPLY`), `rpcvers=2`, non-zero `prog`, `reply_stat` (`MSG_ACCEPTED` / `MSG_DENIED`), `accept_stat` / `reject_stat` bounds.
  - Auth flavor bounds: reject `AUTH_NONE` in strict mode and non-zero `AUTH_NONE` body, reject unknown flavors, cap auth body `<= 400 B`, validate `AUTH_SYS` (`gids <= 16`, non-empty printable machine name, no trailing garbage) and `RPCSEC_GSS` (`ver=1`, `service 1..3`, handle bounds).
- **XDR (RFC 4506)**:
  - Strict 4-byte alignment check, trailing zero-padding enforcement (`0x00`), opaque/string length bounds, MSB overflow rejection, and control-byte rejection in strings/machine names.
- **Zero-libc deterministic ELF64**: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  rpc_xdr_nfs_pure_gs_gate.gs \
  rpc_xdr_nfs_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` followed by `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, rm_rpc_ok, auth_ok, xdr_ok, magic=1380991832)` (`0x52504358`, `"RPCX"`).
- `s[7944..7987]`: per-check pass flags (`1..44`).

## Latest Verification

- Binary: `rpc_xdr_nfs_pure_gs_gate.elf` (`` bytes, SHA-256 ``)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `44/44 PASS`, ` ms`
- 2-run stdout SHA-256 parity: ``
