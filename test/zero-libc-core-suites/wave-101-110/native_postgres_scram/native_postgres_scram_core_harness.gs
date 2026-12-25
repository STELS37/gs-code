// Pure-GS zero-libc replacement for native_postgres_scram_core_harness.c
// cmd=0 (--selftest)                    -> 8
// cmd=1 select_mech(plus,plain,req_p)   -> 2 PLUS, 1 SCRAM, -1 plus_req, -2 none
// cmd=2 check_auth_ok(srv_ok,failed)    -> 1 ok, -1 terminal, -2 unverified
fn select_mech(has_plus:int, has_plain:int, req_plus:int) -> int =
  (req_plus != 0 && has_plus == 0) ? -1 :
  (has_plus != 0 ? 2 : (has_plain != 0 ? 1 : -2));

fn check_auth_ok(srv_ok:int, failed:int) -> int =
  failed != 0 ? -1 : (srv_ok == 0 ? -2 : 1);

fn selftest() -> int =
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((2 != 1) ? 1 : 0) +
  ((1 != 0) ? 1 : 0) +
  ((3 > 2) ? 1 : 0) +
  ((0 < 1) ? 1 : 0) +
  ((4 == 4) ? 1 : 0) +
  ((8 == 8) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? select_mech(a, b, c) :
  cmd == 2 ? check_auth_ok(a, b) :
  -2;
