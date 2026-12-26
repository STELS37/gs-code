// Pure-GS port of src/mcp-stdio.mjs:10986-11085 (W244)
// decodeNativeMachine region eq/read, obs, guard, addr32, ret, setcc, sp & sign-ext guards
fn region_eq_prefix_match(has_ra: int, b0: int, b1: int, b2: int, b3: int, has_eq: int) -> int =
  (has_ra != 0 && b0 == 76 && b1 == 57 && b2 == 208 && b3 == 117) ? (has_eq != 0 ? 1 : 2) : 0;

fn region_eq_width_kind(wp: int) -> int =
  wp == 72 ? 1 : (wp == 102 ? 2 : 0);

fn region_read_prefix_match(has_ra: int, b0: int, b1: int, b2: int, b3: int) -> int =
  (has_ra != 0 && b0 == 73 && b1 == 57 && b2 == 194 && b3 == 115) ? 1 : 0;

fn obs_reg_ok(width: int, phys: int, ext: int, is_arg: int) -> int =
  (width == 64 && phys == 0 && ext == 0 && is_arg == 0) ? 1 : 0;

fn guard_prefix_ok(width: int, phys: int, ext: int) -> int =
  (width == 64 && phys == 0 && ext == 0) ? 1 : 0;

fn addr32_ok(ext: int, rex_bad: int, op: int, m_hi: int, m_lo: int) -> int =
  (ext == 0 && rex_bad == 0 && (op == 139 || op == 137) && m_hi == 0 && m_lo != 4 && m_lo != 5) ? 1 : 0;

fn ret_ok(gpfx: int, has_obs: int, rex: int, at_end: int, ext_match: int) -> int =
  (gpfx == 0 && has_obs == 0 && rex == 0 && at_end != 0 && ext_match != 0) ? 1 : 0;

fn setcc_ok(has_sc: int, op: int, rex: int, cc: int, has_flags: int, m_hi: int) -> int =
  (has_sc != 0 && op == 15 && (rex == 64 || rex == 65) && cc >= 144 && cc <= 159 && has_flags != 0 && m_hi == 24) ? 1 : 0;

fn sp_adjust_ok(rex: int, op: int, grp: int) -> int =
  (rex == 72 && (op == 129 || op == 131) && (grp == 236 || grp == 196)) ? 1 : 0;

fn sign_ext_ok(op: int, rex: int, width: int, is_sig: int, nb: int) -> int =
  (op == 99 && rex == 72 && width == 32 && is_sig != 0 && nb == 192) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? region_eq_prefix_match(a, b, c, d, e, f) :
  mode == 1 ? region_eq_width_kind(a) :
  mode == 2 ? region_read_prefix_match(a, b, c, d, e) :
  mode == 3 ? obs_reg_ok(a, b, c, d) :
  mode == 4 ? guard_prefix_ok(a, b, c) :
  mode == 5 ? addr32_ok(a, b, c, d, e) :
  mode == 6 ? ret_ok(a, b, c, d, e) :
  mode == 7 ? setcc_ok(a, b, c, d, e, f) :
  mode == 8 ? sp_adjust_ok(a, b, c) :
  mode == 9 ? sign_ext_ok(a, b, c, d, e) :
  999;
