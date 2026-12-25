// Pure-GS zero-libc replacement of gs_greenchat_offgrid_keys.c (batch36)
fn check_keyid_meta(len: int, all_b64url: int) -> int =
  (len == 43 && all_b64url != 0) ? 1 : 0;

fn check_b64_meta(len: int, final_state: int) -> int =
  (len > 0 && len <= 512 && (len % 4) == 0 && final_state >= 1 && final_state <= 3) ? 1 : 0;

// returns err code (0 = ok, 1..5 = error)
fn check_binding_err(
  present: int, uid_match: int, kid_match: int,
  revoked: int, wiped: int, ref_safe: int,
  created_at: int, expires_at: int, refresh_exp: int
) -> int =
  (present != 1) ? 1 :
  ((uid_match != 1 || kid_match != 1) ? 2 :
  ((revoked == 1 || wiped == 1) ? 3 :
  ((ref_safe != 1 || refresh_exp <= created_at) ? 4 :
  ((expires_at > refresh_exp) ? 5 : 0))));

fn gs_greenchat_offgrid_keys_main() -> int =
  let ok =
    ((check_keyid_meta(43, 1) == 1) ? 1 : 0) +
    ((check_keyid_meta(5, 1) == 0) ? 1 : 0) +
    ((check_b64_meta(8, 3) == 1) ? 1 : 0) +
    ((check_b64_meta(6, 1) == 0) ? 1 : 0) +
    ((check_binding_err(1, 1, 1, 0, 0, 1, 100, 200, 300) == 0) ? 1 : 0) +
    ((check_binding_err(0, 1, 1, 0, 0, 1, 100, 200, 300) == 1) ? 1 : 0) +
    ((check_binding_err(1, 1, 1, 1, 0, 1, 100, 200, 300) == 3) ? 1 : 0) +
    ((check_binding_err(1, 1, 1, 0, 0, 1, 100, 400, 300) == 5) ? 1 : 0)
  in
  (ok == 8) ? 0 : 1;
