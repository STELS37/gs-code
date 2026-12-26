# lua-bytecode-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc Lua 5.3 / 5.4 binary chunk header verifier (`GS-CODE-PURE-GS-LUA-BYTECODE-HDR-GUARD-CLOSURE`).

## Files
- `lua_bytecode_hdr_pure_gs_gate.gs` — strict linear `s:ints` parser, guard, and 44-check self-test gate.
- `lua_bytecode_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — integrity manifest.

## Verification Scope
- Exact 4-byte signature `\x1bLua` (`1B 4C 75 61`).
- Version allowlist: `0x53` (Lua 5.3) and `0x54` (Lua 5.4).
- Format byte `== 0x00`.
- Exact 6-byte `LUAC_DATA` anti-corruption sentinel (`19 93 0D 0A 1A 0A`).
- Type size allowlists: `sizeof(Instruction) == 4`, `sizeof(lua_Integer) in {4, 8}`, `sizeof(lua_Number) in {4, 8}` (and for 5.3 `sizeof(int) in {2, 4, 8}`, `sizeof(size_t) in {4, 8}`).
- Exact LE `LUAC_INT == 0x5678` at declared `sizeof(lua_Integer)`.
- Exact LE IEEE-754 `LUAC_NUM == 370.5` (`00 00 00 00 00 28 77 40` / `00 40 B9 43`).
- `num_upvalues <= 64` cap and truncation rejection.

## Summary ABI (`--geo 8192,0,0 --region-result`)
- `s[7936..7943]`: `overall_ok`, `passed` (44), `total` (44), `first_fail` (0), `g1`, `g2`, `g3`, `magic` (`0x4C554135` `"LUA5"`).
- `s[7944..7987]`: per-check pass flags (`1..44`).
