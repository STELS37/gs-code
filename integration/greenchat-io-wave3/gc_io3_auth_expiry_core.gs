// Wave 3 #1 (pure-GS zero-libc): Auth token expiry, clock-skew & revocation gate
// Region 0 (out: ints): [exit_code, status_code, value, ...]
//   status_code: 0 = VALID, 1 = REVOKED, 2 = INVALID_WINDOW, 3 = NOT_YET_VALID, 4 = EXPIRED, 5 = ERR_BAD_INPUT
// Region 1 (args: ints): [now_s, exp_s, iat_s, skew_s, revoked, ...]
// Scalar 0 (mode: int): 0 = selftest, 1 = check

fn pack_res(out: ints, rc: int, code: int, val: int) -> ints =
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, code) in
  ints_set(r1, 2, val);

fn check_auth(now_s: int, exp_s: int, iat_s: int, skew_s: int, revoked: int) -> int =
  revoked != 0 ? 1 :
  (exp_s < iat_s ? 2 :
  ((iat_s > now_s && iat_s - now_s > skew_s) ? 3 :
  ((now_s >= exp_s && now_s - exp_s >= skew_s) ? 4 : 0)));

fn auth_selftest(out: ints) -> ints =
  check_auth(1000, 2000, 900, 30, 0) != 0 ? pack_res(out, 10, 0, 0) :
  (check_auth(1000, 2000, 900, 30, 1) != 1 ? pack_res(out, 11, 0, 0) :
  (check_auth(2030, 2000, 900, 30, 0) != 4 ? pack_res(out, 12, 0, 0) :
  (check_auth(800, 2000, 900, 30, 0) != 3 ? pack_res(out, 13, 0, 0) :
  pack_res(out, 0, 0, 1))));

fn auth_decide(out: ints, res: int) -> ints =
  res == 0 ? pack_res(out, 0, 0, 0) : pack_res(out, 1, res, 0);

fn auth_eval(out: ints, now_s: int, exp_s: int, iat_s: int, skew_s: int, revoked: int) -> ints =
  now_s < 0 || exp_s < 0 || iat_s < 0 || skew_s < 0 || revoked < 0 ? pack_res(out, 2, 5, 0) :
  auth_decide(out, check_auth(now_s, exp_s, iat_s, skew_s, revoked));

fn gc_io3_auth_expiry_main(out: ints, args: ints, mode: int) -> ints =
  mode == 0 ? auth_selftest(out) :
  (mode != 1 ? pack_res(out, 2, 5, 0) :
  auth_eval(out, ints_get(args, 0, 0), ints_get(args, 1, 0), ints_get(args, 2, 0), ints_get(args, 3, 0), ints_get(args, 4, 0)));
