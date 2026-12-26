# uri-template-rfc6570-pure-gs

Standalone deterministic Pure-GS zero-libc **RFC 6570 URI Template expander (Levels 1–4)** and **RFC 3986 §6.2 URL canonicalizer** gate.

## Build & Properties
- Source: `uri_template_rfc6570_pure_gs_gate.gs` (strict single-use linear `s:ints`, zero recursion, flat `iterate(...)`, zero `record`, zero bit-31 shifts, unconditional `wr()`).
- Binary: `uri_template_rfc6570_pure_gs_gate.elf` (**69,962 bytes**, SHA-256 `552318badc11ee58fbd95e57e7261eade3bf9a3d307f627a6288bec800738d84`).
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile uri_template_rfc6570_pure_gs_gate.gs uri_template_rfc6570_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.
- Static zero-libc: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Region ABI (`8192` i32 words, `32768` B LE)
- Input: `<Q 8192` + `32768` zero bytes on stdin.
- `s[0..511]`: template / URL input bytes.
- `s[512..1023]`: variable value arena.
- `s[1024..1036]`: state (`err_code`, `out_len`, `expr_op`, `first_sep`, `join_sep`, `named`, `ifemp`, `allow_reserved`, `has_emitted`, `in_expr`, `expr_start`, `canon_len`, `var_count`).
- `s[1600..1695]`: variable table (7 seeded vars: `var`, `hello`, `path`, `empty`, `list`, `x`, `y`).
- `s[1700..1763]`: list item descriptors.
- `s[1764..1827]`: dot-segment stack.
- `s[2048..3071]`: template expander output buffer.
- `s[3072..4095]`: URL canonicalizer output buffer.
- `s[7936..7943]`: summary `(overall_ok, passed, total, last_fail, tpl_ok, canon_ok, abi_ver=1, magic=1431582261 ["UT65"])`.
- `s[7944..7991]`: per-check PASS(1)/FAIL(0) flags for checks `1..48`.

## Coverage (`48/48 PASS`)
- Checks `1–24`: RFC 6570 Levels 1–4 expansion (`{var}`, `{+var}`, `{#var}`, `{.var}`, `{/var}`, `{;var}`, `{?var}`, `{&var}`, prefix modifiers `{var:N}`, explode `{var*}`, percent-encoding `unreserved` vs `reserved`, undefined variables).
- Checks `25–36`: strict template syntax rejection (unclosed `{`, nested `{`, stray `}`, empty expression, invalid varname, invalid prefix `0` or non-numeric or out-of-range, invalid modifier combinations).
- Checks `37–48`: RFC 3986 §6.2 URL canonicalizer (scheme/host lowercasing, default port stripping `:80`/`:443`, non-default port retention, `%XX` uppercase & unreserved decoding, dot-segment normalization & leading `..` clamp, query/fragment canonicalization, invalid/truncated `%` rejection).
