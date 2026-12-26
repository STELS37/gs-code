// mcp_linux_elf_seccomp_guards_pure.gs — src/mcp-stdio.mjs:9986-10085
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: layout_ok(fail_match, has_guard, rej_match, adm_at, comp_at, p) -> 1=ok, 0=fail
// mode 2: elf_len_ok(length) -> 1 if length > 176 else 0
// mode 3: effect_entry(first_byte, required) -> 2=seccomp_bootstrap, 1=unisolated, 0=fail
// mode 4: rel_bounds_ok(p, buf_len) -> 1 if p + 4 <= buf_len else 0
// mode 5: header_field_eq(actual, expected) -> 1 if equal else 0
fn mcp_layout_ok(fm: int, hg: int, rm: int, adm: int, comp: int, p: int) -> int =
  fm == 0 ? 0
  : hg != 0 ? (rm != 0 && adm == p && comp > adm ? 1 : 0)
  : (comp == p ? 1 : 0);

fn mcp_elf_len_ok(n: int) -> int =
  n > 176 ? 1 : 0;

fn mcp_effect_entry(fb: int, req: int) -> int =
  fb == 184 ? 2 : (req == 0 ? 1 : 0);

fn mcp_rel_ok(p: int, buf_len: int) -> int =
  p + 4 <= buf_len ? 1 : 0;

fn mcp_field_eq(a: int, b: int) -> int =
  a == b ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_layout_ok(a, b, c, d, e, f)
  : mode == 2 ? mcp_elf_len_ok(a)
  : mode == 3 ? mcp_effect_entry(a, b)
  : mode == 4 ? mcp_rel_ok(a, b)
  : mode == 5 ? mcp_field_eq(a, b)
  : 0;
