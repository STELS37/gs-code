// tools/gs-ci/ci_preflight_exists_gate.gs — Pure-GS zero-libc replacement for
// `test -s <file> [&& test -s <file>...]` preflight checks in ci/mandatory-checks.json.
// Returns 0 iff argc >= 2 and every argument is an existing non-empty readable file
// (directories fail via EISDIR on read). Otherwise returns 2 (fail-closed).

effect(mmap)
fn cfg_copy_step(b:int, j:int) -> int =
  let done = k_get_u32_le(b, 0) in
  done != 0 ? b :
  let idx = k_get_u32_le(b, 4) in
  let c = cli_argv_byte(idx, j) in
  c <= 0 ?
    let _1 = k_put_u32_le(b, 0, 1) in
    let _2 = ksb(b, 64 + j, 0) in
    b + ((_1 + _2) & 0) :
  let _3 = ksb(b, 64 + j, c) in
  b + (_3 & 0);

effect(openat,read,close,mmap)
fn cfg_check_one(b:int, idx:int) -> int =
  let _0 = k_put_u32_le(b, 0, 0) in
  let _1 = k_put_u32_le(b, 4, idx) in
  let _2 = ksb(b, 4096 + 63, 0) in
  let b1 = iterate(cfg_copy_step, 4090, b + ((_0 + _1 + _2) & 0)) in
  let first = kb(b1, 64) in
  first == 0 ? 0 :
  let fd = k_fx_openat(0 - 100, b1 + 64, 0, 0) in
  fd < 0 ? 0 :
  let n = k_fx_read(fd, b1 + 16, 1) in
  let _cl = k_fx_close(fd) in
  (n > 0 ? 1 : 0) + (_cl & 0);

effect(openat,read,close,mmap)
fn cfg_loop(b:int, i:int) -> int =
  let bad = k_get_u32_le(b, 8) in
  bad != 0 ? b :
  let ok = cfg_check_one(b, i + 1) in
  ok != 0 ? b :
  let _w = k_put_u32_le(b, 8, 1) in
  b + (_w & 0);

effect(openat,read,close,mmap)
fn main() -> int =
  let ac = cli_argc() in
  ac < 2 ? 2 :
  let b = k_fx_mmap(8192) in
  b < 0 ? 2 :
  let _0 = k_put_u32_le(b, 8, 0) in
  let b1 = iterate(cfg_loop, ac - 1, b + (_0 & 0)) in
  k_get_u32_le(b1, 8) == 0 ? 0 : 2;
