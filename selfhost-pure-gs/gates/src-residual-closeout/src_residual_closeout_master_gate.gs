// Pure-GS master acceptance gate for src-residual-closeout (6 standalone src/*.py & src/*.mjs cores)
// Core ID: 9307
// ABI: mode (0=selftest, 1=verdict, 3=core_id, other=11), h0, core_count, sha_ok, zero_libc, inv_ok

fn s_lo(h0:int) -> int =
  ((h0 & 1) != 0 ? 9301 :
  ((h0 & 2) != 0 ? 9302 :
  ((h0 & 4) != 0 ? 9303 :
  ((h0 & 8) != 0 ? 9304 :
  ((h0 & 16) != 0 ? 9305 :
  ((h0 & 32) != 0 ? 9306 : 0))))));

fn s_verdict(h0:int, core_count:int, sha_ok:int, zero_libc:int, inv_ok:int) -> int =
  (s_lo(h0) != 0 ? s_lo(h0) :
  (core_count < 6 ? 50 :
  (sha_ok < 14 ? 51 :
  (zero_libc != 1 ? 52 :
  (inv_ok != 1 ? 53 : 0)))));

fn selftest() -> int =
  (s_verdict(0, 6, 14, 1, 1) != 0 ? 10 :
  (s_verdict(1, 6, 14, 1, 1) != 9301 ? 10 :
  (s_verdict(32, 6, 14, 1, 1) != 9306 ? 10 :
  (s_verdict(0, 5, 14, 1, 1) != 50 ? 10 :
  (s_verdict(0, 6, 13, 1, 1) != 51 ? 10 :
  (s_verdict(0, 6, 14, 0, 1) != 52 ? 10 :
  (s_verdict(0, 6, 14, 1, 0) != 53 ? 10 : 0)))))));

fn main(mode:int, h0:int, core_count:int, sha_ok:int, zero_libc:int, inv_ok:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? s_verdict(h0, core_count, sha_ok, zero_libc, inv_ok) :
  (mode == 3 ? 9307 : 11));
