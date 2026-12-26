fn hint_end_ok(at: int, end: int, omega: int) -> int =
  end >= at && end <= omega ? 1 : 0;

fn hint_idx_ok(has_prev: int, prev: int, j: int) -> int =
  j >= 0 && j < 256 && (has_prev == 0 || j > prev) ? 1 : 0;

fn hint_trail_ok(trail_val: int) -> int = trail_val == 0 ? 1 : 0;

fn encode_hint_ok(at: int, omega: int) -> int = at < omega ? 1 : 0;

fn sign_nonce_ok(nonce: int, l_param: int) -> int =
  l_param > 0 && nonce >= 0 && nonce <= (65536 - l_param) ? 1 : 0;

fn sign_accept(z_bad: int, r_bad: int, ct_bad: int, enc_ok: int) -> int =
  z_bad == 0 && r_bad == 0 && ct_bad == 0 && enc_ok == 1 ? 1 : 0;

fn verify_header_ok(pk_len: int, pk_exp: int, sig_len: int, sig_exp: int) -> int =
  pk_len == pk_exp && sig_len == sig_exp ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? hint_end_ok(a, b, c)
  : mode == 2 ? hint_idx_ok(a, b, c)
  : mode == 3 ? hint_trail_ok(a)
  : mode == 4 ? encode_hint_ok(a, b)
  : mode == 5 ? sign_nonce_ok(a, b)
  : mode == 6 ? sign_accept(a, b, c, d)
  : mode == 7 ? verify_header_ok(a, b, c, d)
  : mode == 8 ? (
      hint_end_ok(a, b, c) == 1 && hint_idx_ok(d, e, f) == 1 && hint_trail_ok(g) == 1 ? 1 : 0
    )
  : mode == 9 ? (a + b)
  : 999999;
