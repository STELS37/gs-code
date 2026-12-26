# wii-cert-chain-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for Nintendo Wii `.cert` binary certificate chains.

## Validated Format

Flat iterative chain walk (maximum 8 certificates, exact `pos == buf_len` with zero trailing garbage):

- **BE32 `sig_type`**:
  - `0x00010000` (RSA-4096): 512 B signature + 60 B padding (`572 B`)
  - `0x00010001` (RSA-2048): 256 B signature + 60 B padding (`316 B`)
  - `0x00010002` (ECDSA): 60 B signature + 64 B padding (`124 B`)
- **64-byte `issuer`**: printable ASCII (`0x20..0x7E`) or NUL (`0x00`)
- **BE32 `key_type`**:
  - `0` (RSA-4096): 516 B public key + 52 B padding (`568 B`)
  - `1` (RSA-2048): 260 B public key + 52 B padding (`312 B`)
  - `2` (ECDSA): 60 B public key + 60 B padding (`120 B`)
- **64-byte `child_name`**: printable ASCII (`0x20..0x7E`) or NUL (`0x00`)
- **BE32 `key_id`**

Rejects truncation (`1`), invalid `sig_type` (`2`), invalid `key_type` (`3`), non-printable `issuer` (`4`), non-printable `child_name` (`5`), chains exceeding 8 certificates (`6`), and trailing garbage (`7`).

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/wii-cert-chain-pure-gs/wii_cert_chain_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/wii-cert-chain-pure-gs/wii_cert_chain_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI & Self-Tests

- Stdin: 8-byte little-endian count (`8192`) followed by `8192` little-endian `i32` zero words.
- Stdout: `32768` bytes (`<8192i`): slots `[0..43]` per-check flags (`1=PASS`), `[60]=44` passed, `[61]=44` total.
- Built artifacts: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`), `30,554 B`.
- Deterministic output SHA-256 (`env -i PATH=""`): `5a97e87193510c4e41bbc7ac06e4c5626ee149c58749af40ab350210d14bfa6d`.
