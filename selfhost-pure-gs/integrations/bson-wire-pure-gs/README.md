# MongoDB BSON v1.1 Wire Format Security Guard (`bson-wire-pure-gs`)

Standalone deterministic Pure-GS zero-libc parser and security verifier for MongoDB BSON v1.1 binary documents.

- Source: `bson_wire_pure_gs_gate.gs`
- Binary: `bson_wire_pure_gs_gate.elf` (static zero-libc ELF64, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: 46 deterministic test vectors covering 4-byte LE document size & exact buffer match, mandatory trailing `0x00` terminator, element type allowlist (`0x01..0x13`, rejecting deprecated `0x06`/`0x0C`/`0x0F`), C-string key validation (control bytes, empty/unterminated, strict `$`/`.` NoSQLi guard), string/binary/regex/subdocument/array bounds, binary subtype allowlist (`0x00..0x06`), strict boolean check, iterative nesting depth cap (`<= 8`), and element budget cap (`<= 64`).
- Strict linear `s:ints` without recursion or signed i32 bit-31 shifts.
- Verified with `env -i PATH=""` and 2-run SHA-256 parity.
