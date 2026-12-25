// Wave 3 #2 (pure-GS zero-libc): Membership / RBAC permission decision
// Region 0 (out: ints): [exit_code, status_code, value, ...]
//   status_code: 0 = ALLOW, 1 = DENY_BANNED, 2 = DENY_MUTED, 3 = DENY_ROLE, 4 = ERR_BAD_INPUT
// Region 1 (args: ints): [role, req, banned, muted, is_write, ...]
// Scalar 0 (mode: int): 0 = selftest, 1 = check

fn pack_res(out: ints, rc: int, code: int, val: int) -> ints =
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, code) in
  ints_set(r1, 2, val);

fn check_perm(role: int, req: int, banned: int, muted: int, is_write: int) -> int =
  banned != 0 ? 1 :
  ((is_write != 0 && muted != 0) ? 2 :
  (role < req ? 3 : 0));

fn perm_selftest(out: ints) -> ints =
  check_perm(3, 2, 0, 0, 1) != 0 ? pack_res(out, 10, 0, 0) :
  (check_perm(5, 1, 1, 0, 0) != 1 ? pack_res(out, 11, 0, 0) :
  (check_perm(3, 1, 0, 1, 1) != 2 ? pack_res(out, 12, 0, 0) :
  (check_perm(1, 3, 0, 0, 0) != 3 ? pack_res(out, 13, 0, 0) :
  pack_res(out, 0, 0, 1))));

fn perm_decide(out: ints, res: int) -> ints =
  res == 0 ? pack_res(out, 0, 0, 0) : pack_res(out, 1, res, 0);

fn perm_eval(out: ints, role: int, req: int, banned: int, muted: int, is_write: int) -> ints =
  role < 0 || req < 0 || banned < 0 || muted < 0 || is_write < 0 ? pack_res(out, 2, 4, 0) :
  perm_decide(out, check_perm(role, req, banned, muted, is_write));

fn gc_io3_member_role_perm_main(out: ints, args: ints, mode: int) -> ints =
  mode == 0 ? perm_selftest(out) :
  (mode != 1 ? pack_res(out, 2, 4, 0) :
  perm_eval(out, ints_get(args, 0, 0), ints_get(args, 1, 0), ints_get(args, 2, 0), ints_get(args, 3, 0), ints_get(args, 4, 0)));
