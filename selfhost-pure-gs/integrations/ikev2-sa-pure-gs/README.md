# ikev2-sa-pure-gs

Standalone deterministic Pure-GS zero-libc **RFC 7296 IKEv2** header, payload chain, and security verifier gate.

Scoped strictly to `selfhost-pure-gs/integrations/ikev2-sa-pure-gs/` (does **not** duplicate or modify `ipsec-esp-pure-gs/`).

## Verified Checks (42/42)

- **Header (28 B)**: non-zero initiator SPI, version `2.0` (`0x20`), exchange type allowlist (`34..37`), reserved flag bit rejection (`flags & 0xC7 != 0`), exact length match (`28 <= len <= 65536`).
- **Payload Chain**: iterative bounded walker (max 16 payloads), `plen >= 4`, bounds check (`off + plen <= total_len`), trailing-byte rejection.
- **Critical Bit Guard (`0x80`)**: rejects unknown payloads with critical bit set; safely skips unknown optional payloads.
- **Payload Validators**:
  - `SA` (`33`): minimum 8 B proposal header, `proposal_len >= 8` and within body.
  - `KE` (`34`): DH group allowlist (`14`, `19`, `20`, `31`), rejects weak groups (`1`, `2`, `5`, etc.) and non-zero reserved field.
  - `Ni/Nr` (`40`): RFC 7296 §3.9 nonce bounds (`16..256` B).
  - `Notify` (`41`) / `COOKIE` (`16390`): `protocol_id == 0`, `spi_size == 0`, cookie length `1..64` B.
  - `Delete` (`42`): protocol/SPI size consistency (`IKE`: `0`, `AH`/`ESP`: `4`), exact `num_spis * spi_size == rem`.
  - `CERT` (`37`) & `VID` (`43`): non-empty body and non-zero cert encoding.
  - `SKF` (`53`, RFC 7383): `1 <= frag_num <= total_frags <= 32` anti-DoS guard.

## Build & Run

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/ikev2-sa-pure-gs/ikev2_sa_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ikev2-sa-pure-gs/ikev2_sa_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs magic `0x494B4532` (`"IKE2"`), `PASS=42`, `TOTAL=42`, `FAIL=0` in the 32,768-byte region buffer.
