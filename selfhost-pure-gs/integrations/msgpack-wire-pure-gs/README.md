# MessagePack Wire Format Security Guard (`msgpack-wire-pure-gs`)

Standalone deterministic Pure-GS zero-libc parser and security verifier for MessagePack wire format.

- Source: `msgpack_wire_pure_gs_gate.gs`
- Binary: `msgpack_wire_pure_gs_gate.elf` (static zero-libc ELF64, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: 56 deterministic test vectors covering fixint/fixmap/fixarray/fixstr, nil/bool/int/uint/float/bin/str/array/map/ext, reserved `0xC1` rejection, canonical shortest integer/string/container/ext encoding, truncated payload and trailing garbage rejection, strict printable ASCII strings, iterative nesting depth cap (`<= 8`), container element cap (`<= 32`), exact byte-span duplicate map key rejection, and ext type/size guards.
- Strict linear `s:ints` without recursion or signed i32 bit-31 shifts.
- Verified with `env -i PATH=""` and 2-run SHA-256 parity.
