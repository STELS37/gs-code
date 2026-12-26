# GRE / VXLAN / Geneve Tunnel Encapsulation Pure-GS Security Gate

Standalone, deterministic, zero-libc Pure-GS subsystem implementing GRE (RFC 2784/2890), VXLAN (RFC 7348), and Geneve (RFC 8926) header parsing and fail-closed security verification.

All code follows strict single-use linear `s:ints` parameter threading (`fn __l_*`, zero recursion, zero nested `iterate`, zero multi-use `let` bindings on `ints`, zero signed i32 bit-31 shifts) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md` and does not modify `std/`.

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/tunnel-encap-pure-gs/tunnel_encap_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tunnel-encap-pure-gs/tunnel_encap_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verified Artifacts

| File | Size | SHA-256 |
| --- | ---: | --- |
| `tunnel_encap_pure_gs_gate.gs` | 18,736 B | `c658a9bbeaceff499b5f93b0b72eba1637f1e948fec680dbc1f7d12d52500ce1` |
| `tunnel_encap_pure_gs_gate.elf` | 16,890 B | `f7510a251d22437e5ac5b9c903bd3d76b8c40ba69525952a243334634b0cfee8` |

- Deterministic compile (`DET`): `true` (2x `--det-compile` identical SHA-256)
- Zero-libc ELF64 check: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution environment: `env -i PATH=""` (stdin frame: 8-byte LE word count `8192` + `8192 × 8` zero bytes)
- Result: `42/42 PASS` (`rc=0`, `first_fail=0`)
- 2-run stdout parity (`32,768 B`): `true` (`88d4e76ee91ba24cea46db50624716d1d7d9ee8c97db7d992bedb3223bb2241b`)

## Summary ABI (`s[7936..7985]`)

- `s[7936]`: `overall_ok` (`1`)
- `s[7937]`: `passed` (`42`)
- `s[7938]`: `total` (`42`)
- `s[7939]`: `first_fail` (`0`)
- `s[7940]`: `gre_ok` (`1`, checks 1–14)
- `s[7941]`: `vxlan_ok` (`1`, checks 15–28)
- `s[7942]`: `geneve_ok` (`1`, checks 29–42)
- `s[7943]`: `magic` (`0x544E4547` = `1414415687`, `"TNEG"`)
- `s[7944..7985]`: per-check flags (`1` = PASS)

## Coverage (42 Checks)

- **Checks 1–14 (GRE RFC 2784/2890)**: `C`/`K`/`S`/`ver=0` flags, dynamic header length (`4..16 B`), protocol allowlist (`0x0800`/`0x86DD`/`0x6558`), `Key`/`Seq` extraction as `hi16`/`lo16`, RFC 1071 checksum verification when `C=1`, `Reserved1==0`, reject reserved bits/version!=0/truncated options.
- **Checks 15–28 (VXLAN RFC 7348)**: 8-byte header bounds, `I`-flag=1 (`0x08`) strict check, zero reserved bytes (`1..3`, `7`), 24-bit VNI extraction & strict non-zero check, reject truncated/malformed/GPE flags.
- **Checks 29–42 (Geneve RFC 8926)**: `ver=0`, `opt_len` (4-byte words), `O`/`C` flags, reserved bits=0, protocol allowlist, 24-bit VNI strict non-zero check, TLV option bounds, option reserved bits check, reject unknown critical (`type & 0x80`) option class, accept unknown non-critical option, multi-option packet verification.
