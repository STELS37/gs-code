fn dsa_q() -> int = 8380417;
fn dsa_q_half() -> int = 4190208;

fn ctx_ok(ctx_len: int) -> int = ctx_len >= 0 && ctx_len <= 255 ? 1 : 0;
fn nonce_ok(nonce: int) -> int = nonce >= 0 && nonce <= 65535 ? 1 : 0;
fn sample_matrix_ok(x: int) -> int = x >= 0 && x < dsa_q() ? 1 : 0;
fn sample_small_accept(eta: int, x: int) -> int =
  eta == 2 ? (x >= 0 && x < 15 ? 1 : 0)
  : eta == 4 ? (x >= 0 && x < 9 ? 1 : 0)
  : 0;
fn sample_small_coeff(eta: int, x: int) -> int =
  sample_small_accept(eta, x) == 0 ? 9999999
  : eta == 2 ? (
      (2 - (x % 5)) < 0 ? (2 - (x % 5)) + dsa_q() : (2 - (x % 5))
    )
  : (
      (4 - x) < 0 ? (4 - x) + dsa_q() : (4 - x)
    );
fn centered_is_neg(n: int) -> int = n > dsa_q_half() && n < dsa_q() ? 1 : 0;
fn canonical_from_neg_mag(mag: int) -> int = mag > 0 && mag < dsa_q() ? dsa_q() - mag : (mag == 0 ? 0 : 9999999);
fn unpack_coeff_ok(val: int, maximum: int) -> int = val >= 0 && val <= maximum ? 1 : 0;
fn mask_len_ok(encoded_len: int, z_bits: int) -> int =
  z_bits > 0 && encoded_len == (32 * z_bits) ? 1 : 0;
fn mask_max_ok(gamma1: int, maximum: int) -> int =
  gamma1 > 0 && maximum == (2 * gamma1 - 1) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? ctx_ok(a)
  : mode == 2 ? nonce_ok(a)
  : mode == 3 ? sample_matrix_ok(a)
  : mode == 4 ? sample_small_accept(a, b)
  : mode == 5 ? sample_small_coeff(a, b)
  : mode == 6 ? centered_is_neg(a)
  : mode == 7 ? canonical_from_neg_mag(a)
  : mode == 8 ? unpack_coeff_ok(a, b)
  : mode == 9 ? (ctx_ok(a) == 1 && nonce_ok(b) == 1 && mask_len_ok(c, d) == 1 && mask_max_ok(e, f) == 1 && unpack_coeff_ok(g, f) == 1 ? 1 : 0)
  : 9999999;
