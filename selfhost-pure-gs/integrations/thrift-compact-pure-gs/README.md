# thrift-compact-pure-gs

Standalone deterministic Pure-GS zero-libc **Apache Thrift** `TBinaryProtocol` and `TCompactProtocol` framing & security verifier gate.

## Verified Checks (42/42)

- **TBinaryProtocol**: strict `0x80010000` version + `msg_type` allowlist (`1..4`: `CALL`, `REPLY`, `EXCEPTION`, `ONEWAY`), non-empty printable ASCII method name (`1..64` B), 4-byte `seqid`, field type allowlist, `STOP` (`0x00`) terminator, truncation & trailing-garbage rejection, container size cap (`<= 32`), iterative struct nesting depth cap (`<= 8`).
- **TCompactProtocol**: `protocol_id == 0x82`, `version == 1`, `msg_type` allowlist (`1..4`), canonical unsigned varint & zigzag decoder (rejects overlong/non-canonical encodings and `> 5`-byte varints), field_id delta (`>= 1`) and explicit zigzag field_id, `LIST`/`SET`/`MAP` size cap (`<= 32` anti-DoS), iterative nesting depth cap (`<= 8`).

## Build & Run

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/thrift-compact-pure-gs/thrift_compact_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/thrift-compact-pure-gs/thrift_compact_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs magic `0x54485246` (`"THRF"`), `PASS=42`, `TOTAL=42`, `LAST_FAIL=0` in the 32,768-byte region buffer.
