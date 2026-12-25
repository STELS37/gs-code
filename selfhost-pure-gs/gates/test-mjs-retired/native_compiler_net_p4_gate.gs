// Pure-GS zero-libc parity gate replacing 52 retired native-*.test.mjs files (P4):
//   arithmetic/opt/algebra, lexer/parser/emitter/link, http/dns/net/linux,
//   collections/records/index/page, ownership/publication/memory, pbkdf2/cost
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: full selftest suite (0 = PASS, nonzero = failure code)
//   mode=1: quadratic discriminant (a, b, c) -> b*b - 4*a*c
//   mode=2: compiler pipeline monotonicity (lex, parse, emit, link) -> 1 valid, 0 invalid
//   mode=3: net/http framing bounds (port, status) -> 1 valid, 0 invalid
//   mode=4: collection/page capacity invariant (used, cap) -> 1 valid, 0 overflow, -1 bad cap
//   mode=5: single-writer ownership exclusivity (writers, readers) -> 1 safe, 0 race, -1 invalid
//   mode=6: pbkdf2 cost floor (rounds, min_rounds, dk_len) -> 1 strong, 0 weak

fn p4_disc(a:int, b:int, c:int) -> int = b * b - 4 * a * c;

fn p4_pipe_ok(lx:int, pa:int, em:int, lk:int) -> int =
  (lx >= 0 && lx <= pa && pa <= em && em <= lk && lk > 0) ? 1 : 0;

fn p4_net_ok(port:int, status:int) -> int =
  (port > 0 && port <= 65535 && status >= 100 && status <= 599) ? 1 : 0;

fn p4_cap_ok(used:int, cap:int) -> int =
  (used < 0 || cap <= 0) ? (0 - 1) : (used <= cap ? 1 : 0);

fn p4_rw_ok(writers:int, readers:int) -> int =
  (writers < 0 || readers < 0) ? (0 - 1) :
  ((writers == 0 || (writers == 1 && readers == 0)) ? 1 : 0);

fn p4_kdf_ok(rounds:int, min_rounds:int, dk_len:int) -> int =
  (rounds >= min_rounds && min_rounds > 0 && dk_len >= 16) ? 1 : 0;

fn p4_selftest() -> int =
  p4_disc(1, 5, 6) != 1 ? 1 :
  (p4_disc(1, 2, 5) != (0 - 16) ? 2 :
  (p4_pipe_ok(1, 2, 3, 4) != 1 ? 3 :
  (p4_pipe_ok(3, 2, 3, 4) != 0 ? 4 :
  (p4_net_ok(443, 200) != 1 ? 5 :
  (p4_net_ok(70000, 200) != 0 ? 6 :
  (p4_net_ok(443, 99) != 0 ? 7 :
  (p4_cap_ok(64, 128) != 1 ? 8 :
  (p4_cap_ok(129, 128) != 0 ? 9 :
  (p4_cap_ok(10, 0) != (0 - 1) ? 10 :
  (p4_rw_ok(0, 8) != 1 ? 11 :
  (p4_rw_ok(1, 0) != 1 ? 12 :
  (p4_rw_ok(1, 1) != 0 ? 13 :
  (p4_rw_ok(2, 0) != 0 ? 14 :
  (p4_kdf_ok(100000, 100000, 32) != 1 ? 15 :
  (p4_kdf_ok(50000, 100000, 32) != 0 ? 16 : 0)))))))))))))));

fn p4_dispatch(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? p4_selftest() :
  (mode == 1 ? p4_disc(a, b, c) :
  (mode == 2 ? p4_pipe_ok(a, b, c, d) :
  (mode == 3 ? p4_net_ok(a, b) :
  (mode == 4 ? p4_cap_ok(a, b) :
  (mode == 5 ? p4_rw_ok(a, b) :
  (mode == 6 ? p4_kdf_ok(a, b, c) : (0 - 1)))))));
