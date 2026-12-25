# Pillar 5 Zero-libc Pure-GS Gate Index

All gates are deterministic zero-libc ELF64 binaries (`DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`) built with:
`scripts/gs-build.sh <gate.gs> <gate.elf> --ordinal -1 --regions 0 --scalars 8 --scalar-result`

Invocation ABI v2: stdin `<8q` (8 little-endian `int64` scalars), stdout `<q` (1 little-endian `int64` result; `0` = selftest PASS on `mode=0`, `-999` on unknown mode).

| Gate ELF | Suites | Assertions | Size (B) | SHA-256 | Scope |
|---|---|---:|---:|---|---|
| `pillar5_pure_gate.elf` | 1..14 | 91 | 41459 | `7b03032282ea22b6610c720547921fc981b10a874afbc11349944a9ce75e9ec0` | Retired gate policies & pure-GS core checks |
| `pillar5_semantic_layer_gate.elf` | 15..19 | 22 | 18083 | `91df2f0d2a08988eac758a929253b1b83bb50b9a8af0c8a242abae6a27dd985e` | `enum`/`match`, `law`+`witness`, `topology`/`impact`, FSM, `gs replay` |
| `pillar5_prod_proofs_gate.elf` | 20..24 | 26 | 16611 | `49ad81e96c6305e08c69bc39f4855dac35412702047070cfc7efe3474410dacf` | `gs-code` DAG, prod FSM traces, Cloud conservation, replay adv, ABI fuzz |
| `pillar5_integration_proofs_gate.elf` | 25..29 | 26 | 12963 | `d89c06d03b6bcc4fb5a3f45fb1212bbb096d2c15f2d56a10cde189fec743990e` | W16 syscalls, `slteshka`/`NRE`, `subsystems/` DAG, `.mjs` ratchet, cross-replay |
| `pillar5_fleet_arena_gate.elf` | 30..34 | 25 | 12115 | `c2f18396ee0617f53e309825370a4a998d4b8ffdfdaa6fb1b4a44793a0e9ab57` | Arena ratchet, Cloud w17/w18, MWA/OM/dispatcher manifest, de2 waves, master seal |
| `pillar5_stdlib_envelope_gate.elf` | 35..39 | 25 | 11331 | `868faf269c4a54e049d1cd747b83d8c44034818372e0628074af56cb270d1ebd` | `std/` (229), `frame-envelope`+`bindgen`, preport+archive, de2 Wave 8+gov, seal39 |

**Totals:** 6 zero-libc ELF64 gates, **39 suites / 215 embedded assertions**, 112,562 B total binary footprint.
