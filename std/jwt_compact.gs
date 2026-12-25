// std/jwt_compact.gs — RFC 7519 Compact JWS/JWT Structural & Alg-Guard Contract (Pure-GS)
// Enforces exactly 3 segments (2 dots), non-empty header/payload/sig, alg!=none, bounded exp/nbf.

fn jwt_max_token_len() -> int = 8192;
fn jwt_alg_none() -> int = 0;
fn jwt_alg_hs256() -> int = 1;
fn jwt_alg_eddsa() -> int = 2;
fn jwt_alg_es256() -> int = 3;

fn jwt_ok() -> int = 0;
fn jwt_err_dots() -> int = -1;
fn jwt_err_empty() -> int = -2;
fn jwt_err_len() -> int = -3;
fn jwt_err_alg() -> int = -4;
fn jwt_err_exp() -> int = -5;

fn jwt_validate_layout(dot_count: int, hdr_len: int, pay_len: int, sig_len: int, alg: int) -> int =
  dot_count != 2 ? jwt_err_dots() :
  (hdr_len <= 0 || pay_len <= 0 || sig_len <= 0 ? jwt_err_empty() :
  (hdr_len + pay_len + sig_len + 2 > jwt_max_token_len() ? jwt_err_len() :
  (alg != jwt_alg_hs256() && alg != jwt_alg_eddsa() && alg != jwt_alg_es256() ? jwt_err_alg() : jwt_ok())));

fn jwt_check_time(now_s: int, nbf_s: int, exp_s: int, skew_s: int) -> int =
  skew_s < 0 || skew_s > 300 ? jwt_err_exp() :
  (now_s + skew_s < nbf_s ? jwt_err_exp() :
  (now_s - skew_s >= exp_s ? jwt_err_exp() : jwt_ok()));
