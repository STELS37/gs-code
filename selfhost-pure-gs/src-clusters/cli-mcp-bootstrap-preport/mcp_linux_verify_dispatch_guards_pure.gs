// mcp_linux_verify_dispatch_guards_pure.gs — src/mcp-stdio.mjs:9886-9985
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: verify_dispatch(selfhost, has_reg_opts, has_obs, uses_divrem, uses_regions, backend_src, has_src_res)
//         -> 0=fail, 1=safe64_divrem, 2=regions, 3=scalar_elf
// mode 2: selfhost_pref(has_other_opts, src_ok, uses_regions, fallback_ok)
//         -> 0=fail, 1=verified_src, 2=verified_rec
// mode 3: branch_target_ok(target, buf_len) -> 1 if 176 <= target < buf_len else 0
// mode 4: take_bounds_ok(p, need, buf_len, bytes_eq) -> 1 if p + need <= buf_len && bytes_eq else 0
// mode 5: fixed_node_route(is_fixed, is_record, is_variant, is_scalar) -> 1=rec_fixed, 2=rec_view, 3=var_fixed, 4=var_view, 5=scalar, 0=fail
fn mcp_verify_disp(sh: int, hro: int, ho: int, udr: int, ur: int, bsrc: int, hsr: int) -> int =
  (sh == 0 && hro == 0 && ho == 0 && udr != 0) ? 1
  : (ur != 0 || ((sh != 0 || bsrc != 0) && hsr != 0)) ? (ho != 0 ? 0 : 2)
  : hro != 0 ? 0
  : 3;

fn mcp_sh_pref(other: int, src_ok: int, ur: int, fb_ok: int) -> int =
  other != 0 ? 0
  : src_ok != 0 ? 1
  : ur == 0 ? 0
  : fb_ok != 0 ? 2
  : 0;

fn mcp_branch_ok(target: int, buf_len: int) -> int =
  target >= 176 && target < buf_len ? 1 : 0;

fn mcp_take_ok(p: int, need: int, buf_len: int, beq: int) -> int =
  p + need <= buf_len && beq != 0 ? 1 : 0;

fn mcp_node_route(fixed: int, rec: int, var: int, scal: int) -> int =
  rec != 0 ? (fixed != 0 ? 1 : 2)
  : var != 0 ? (fixed != 0 ? 3 : 4)
  : scal != 0 ? 5
  : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_verify_disp(a, b, c, d, e, f, g)
  : mode == 2 ? mcp_sh_pref(a, b, c, d)
  : mode == 3 ? mcp_branch_ok(a, b)
  : mode == 4 ? mcp_take_ok(a, b, c, d)
  : mode == 5 ? mcp_node_route(a, b, c, d)
  : 0;
