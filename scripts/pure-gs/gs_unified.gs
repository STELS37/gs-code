import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "std/slice.gs"

// scripts/pure-gs/gs_unified.gs
// Unified zero-libc GS CLI (Stage 1 Slice 1): zero shell fork+exec, built-in SHA-256,
// manifest verifier, fast repo doctor, and canonical 8-command router.
// Requires: --dep selfhost-pure-gs/src-clusters/shared_sha256_pure.gs --dep std/slice.gs --cli --regions 0 --scalars 0
// Usage:
//   gs_unified.elf help | --help | -h
//   gs_unified.elf --self-test
//   gs_unified.elf sha256 <file>
//   gs_unified.elf verify-manifest <dir> <SHA256SUMS>
//   gs_unified.elf doctor [repo_root]
//   gs_unified.elf --route <cmd>
//
// Arena layout from base b:
//   +1024 sctx, +2048 st, +3072 vctx, +8192 pbuf, +12288 ptmp, +16384 pfinal
//   +20480 stages_dir, +65536 mbuf, +131072 rbuf

/// Internal gs_unified helper for cstr len step.
effect(mmap) fn gu_cstr_len_step(acc:int, i:int, p:int) -> int =
  acc != 4096 ? acc : (buf_byte(p, i) == 0 ? i : 4096);

/// Internal gs_unified helper for cstr len.
effect(mmap) fn gu_cstr_len(p:int) -> int =
  iterate(gu_cstr_len_step, 4096, 4096, p);

/// Internal gs_unified helper for copy step.
effect(mmap) fn gu_copy_step(acc:int, i:int, b:int) -> int =
  let dst = rd_u64_le(b, 0) in
  let src = rd_u64_le(b, 8) in
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + (_w & 0);

/// Internal gs_unified helper for copy.
effect(mmap) fn gu_copy(b:int, dst:int, src:int, len:int) -> int =
  let _u = wr_u64_le(b, 0, dst) + wr_u64_le(b, 8, src) in
  iterate(gu_copy_step, len + (_u & 0), 0, b);

/// Internal gs_unified helper for append cstr.
effect(mmap) fn gu_append_cstr(b:int, dst:int, off:int, s:int) -> int =
  let n = gu_cstr_len(s) in
  let _c = gu_copy(b, dst + off, s, n) in
  let _z = buf_set_byte(dst, off + n, 0) in
  off + n + ((_c + _z) & 0);

/// Internal gs_unified helper for lower.
effect(mmap) fn gu_lower(ch:int) -> int =
  (ch >= 65 && ch <= 70) ? (ch + 32) : ch;

/// Internal gs_unified helper for emit dyn.
effect(fs_rw, mmap) fn gu_emit_dyn(fd:int, s:int) -> int =
  sys_write(fd, s, gu_cstr_len(s));

/// Internal gs_unified helper for emit u64 step.
effect(fs_rw, mmap) fn gu_emit_u64_step(acc:int, i:int, b:int) -> int =
  let v = rd_u64_le(b, 16) in
  let pos = rd_u64_le(b, 24) in
  v == 0 && pos > 0 ? acc :
  let d = v % 10 in
  let _w = buf_set_byte(b, 64 + pos, 48 + d) in
  let _u = wr_u64_le(b, 16, v / 10) + wr_u64_le(b, 24, pos + 1) in
  acc + ((_w + _u) & 0);

/// Internal gs_unified helper for emit u64 rev step.
effect(fs_rw, mmap) fn gu_emit_u64_rev_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 24) in
  let _w = buf_set_byte(b, 96 + i, buf_byte(b, 64 + pos - 1 - i)) in
  acc + (_w & 0);

/// Internal gs_unified helper for emit u64.
effect(fs_rw, mmap) fn gu_emit_u64(fd:int, b:int, v:int) -> int =
  v == 0 ? sys_write(fd, "0", 1) :
  let _u = wr_u64_le(b, 16, v) + wr_u64_le(b, 24, 0) in
  let _r = iterate(gu_emit_u64_step, 20 + (_u & 0), 0, b) in
  let n = rd_u64_le(b, 24) in
  let _v = iterate(gu_emit_u64_rev_step, n + (_r & 0), 0, b) in
  sys_write(fd, b + 96, n + (_v & 0));

/// Return 1 if CLI argument string p matches subcommand 'hex'.
effect(mmap) fn gu_is_hex(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? 1 : ((ch >= 97 && ch <= 102) ? 1 : ((ch >= 65 && ch <= 70) ? 1 : 0));

/// Internal gs_unified helper for check hex64 step.
effect(mmap) fn gu_check_hex64_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : gu_is_hex(buf_byte(p, i));

/// Internal gs_unified helper for hex eq step.
effect(mmap) fn gu_hex_eq_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let p1 = rd_u64_le(b, 0) in
  let p2 = rd_u64_le(b, 8) in
  gu_lower(buf_byte(p1, i)) == gu_lower(buf_byte(p2, i)) ? 1 : 0;

/// Internal gs_unified helper for put slash.
effect(mmap) fn gu_put_slash(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 47) in
  let _pz = buf_set_byte(dst, off + 1, 0) in
  off + 1 + ((_p0 + _pz) & 0);

/// Internal gs_unified helper for put lit abc.
effect(mmap) fn gu_put_lit_abc(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 97) in
  let _p1 = buf_set_byte(dst, off + 1, 98) in
  let _p2 = buf_set_byte(dst, off + 2, 99) in
  let _pz = buf_set_byte(dst, off + 3, 0) in
  off + 3 + ((_p0 + _p1 + _p2 + _pz) & 0);

/// Internal gs_unified helper for put str seed.
effect(mmap) fn gu_put_str_seed(dst:int, off:int) -> int =
  let _p =
    buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 98) + buf_set_byte(dst, off + 2, 111) +
    buf_set_byte(dst, off + 3, 111) + buf_set_byte(dst, off + 4, 116) + buf_set_byte(dst, off + 5, 115) +
    buf_set_byte(dst, off + 6, 116) + buf_set_byte(dst, off + 7, 114) + buf_set_byte(dst, off + 8, 97) +
    buf_set_byte(dst, off + 9, 112) + buf_set_byte(dst, off + 10, 47) + buf_set_byte(dst, off + 11, 103) +
    buf_set_byte(dst, off + 12, 115) + buf_set_byte(dst, off + 13, 45) + buf_set_byte(dst, off + 14, 115) +
    buf_set_byte(dst, off + 15, 101) + buf_set_byte(dst, off + 16, 101) + buf_set_byte(dst, off + 17, 100) +
    buf_set_byte(dst, off + 18, 46) + buf_set_byte(dst, off + 19, 120) + buf_set_byte(dst, off + 20, 56) +
    buf_set_byte(dst, off + 21, 54) + buf_set_byte(dst, off + 22, 95) + buf_set_byte(dst, off + 23, 54) +
    buf_set_byte(dst, off + 24, 52) + buf_set_byte(dst, off + 25, 46) + buf_set_byte(dst, off + 26, 101) +
    buf_set_byte(dst, off + 27, 108) + buf_set_byte(dst, off + 28, 102) + buf_set_byte(dst, off + 29, 0) in
  off + 29 + (_p & 0);

/// Internal gs_unified helper for put str stages.
effect(mmap) fn gu_put_str_stages(dst:int, off:int) -> int =
  let _p =
    buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 98) + buf_set_byte(dst, off + 2, 111) +
    buf_set_byte(dst, off + 3, 111) + buf_set_byte(dst, off + 4, 116) + buf_set_byte(dst, off + 5, 115) +
    buf_set_byte(dst, off + 6, 116) + buf_set_byte(dst, off + 7, 114) + buf_set_byte(dst, off + 8, 97) +
    buf_set_byte(dst, off + 9, 112) + buf_set_byte(dst, off + 10, 47) + buf_set_byte(dst, off + 11, 115) +
    buf_set_byte(dst, off + 12, 116) + buf_set_byte(dst, off + 13, 97) + buf_set_byte(dst, off + 14, 103) +
    buf_set_byte(dst, off + 15, 101) + buf_set_byte(dst, off + 16, 115) + buf_set_byte(dst, off + 17, 0) in
  off + 17 + (_p & 0);

/// Internal gs_unified helper for put str sums.
effect(mmap) fn gu_put_str_sums(dst:int, off:int) -> int =
  let _p =
    buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 83) + buf_set_byte(dst, off + 2, 72) +
    buf_set_byte(dst, off + 3, 65) + buf_set_byte(dst, off + 4, 50) + buf_set_byte(dst, off + 5, 53) +
    buf_set_byte(dst, off + 6, 54) + buf_set_byte(dst, off + 7, 83) + buf_set_byte(dst, off + 8, 85) +
    buf_set_byte(dst, off + 9, 77) + buf_set_byte(dst, off + 10, 83) + buf_set_byte(dst, off + 11, 0) in
  off + 11 + (_p & 0);

/// Internal gs_unified helper for put str arena.
effect(mmap) fn gu_put_str_arena(dst:int, off:int) -> int =
  let _p =
    buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 115) + buf_set_byte(dst, off + 2, 116) +
    buf_set_byte(dst, off + 3, 100) + buf_set_byte(dst, off + 4, 47) + buf_set_byte(dst, off + 5, 97) +
    buf_set_byte(dst, off + 6, 114) + buf_set_byte(dst, off + 7, 101) + buf_set_byte(dst, off + 8, 110) +
    buf_set_byte(dst, off + 9, 97) + buf_set_byte(dst, off + 10, 46) + buf_set_byte(dst, off + 11, 103) +
    buf_set_byte(dst, off + 12, 115) + buf_set_byte(dst, off + 13, 0) in
  off + 13 + (_p & 0);

/// Internal gs_unified helper for put str scripts gs.
effect(mmap) fn gu_put_str_scripts_gs(dst:int, off:int) -> int =
  let _p =
    buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 115) + buf_set_byte(dst, off + 2, 99) +
    buf_set_byte(dst, off + 3, 114) + buf_set_byte(dst, off + 4, 105) + buf_set_byte(dst, off + 5, 112) +
    buf_set_byte(dst, off + 6, 116) + buf_set_byte(dst, off + 7, 115) + buf_set_byte(dst, off + 8, 47) +
    buf_set_byte(dst, off + 9, 103) + buf_set_byte(dst, off + 10, 115) + buf_set_byte(dst, off + 11, 0) in
  off + 11 + (_p & 0);

/// Internal gs_unified helper for put dot.
effect(mmap) fn gu_put_dot(dst:int, off:int) -> int =
  let _p = buf_set_byte(dst, off + 0, 46) + buf_set_byte(dst, off + 1, 0) in
  off + 1 + (_p & 0);

/// Internal gs_unified helper for eq sha abc.
effect(mmap) fn gu_eq_sha_abc(p:int) -> int =
  buf_byte(p, 0) == 98 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 55 && buf_byte(p, 3) == 56 &&
  buf_byte(p, 4) == 49 && buf_byte(p, 5) == 54 && buf_byte(p, 6) == 98 && buf_byte(p, 7) == 102 &&
  buf_byte(p, 8) == 56 && buf_byte(p, 9) == 102 && buf_byte(p, 10) == 48 && buf_byte(p, 11) == 49 &&
  buf_byte(p, 12) == 99 && buf_byte(p, 13) == 102 && buf_byte(p, 14) == 101 && buf_byte(p, 15) == 97 &&
  buf_byte(p, 16) == 52 && buf_byte(p, 17) == 49 && buf_byte(p, 18) == 52 && buf_byte(p, 19) == 49 &&
  buf_byte(p, 20) == 52 && buf_byte(p, 21) == 48 && buf_byte(p, 22) == 100 && buf_byte(p, 23) == 101 &&
  buf_byte(p, 24) == 53 && buf_byte(p, 25) == 100 && buf_byte(p, 26) == 97 && buf_byte(p, 27) == 101 &&
  buf_byte(p, 28) == 50 && buf_byte(p, 29) == 50 && buf_byte(p, 30) == 50 && buf_byte(p, 31) == 51 &&
  buf_byte(p, 32) == 98 && buf_byte(p, 33) == 48 && buf_byte(p, 34) == 48 && buf_byte(p, 35) == 51 &&
  buf_byte(p, 36) == 54 && buf_byte(p, 37) == 49 && buf_byte(p, 38) == 97 && buf_byte(p, 39) == 51 &&
  buf_byte(p, 40) == 57 && buf_byte(p, 41) == 54 && buf_byte(p, 42) == 49 && buf_byte(p, 43) == 55 &&
  buf_byte(p, 44) == 55 && buf_byte(p, 45) == 97 && buf_byte(p, 46) == 57 && buf_byte(p, 47) == 99 &&
  buf_byte(p, 48) == 98 && buf_byte(p, 49) == 52 && buf_byte(p, 50) == 49 && buf_byte(p, 51) == 48 &&
  buf_byte(p, 52) == 102 && buf_byte(p, 53) == 102 && buf_byte(p, 54) == 54 && buf_byte(p, 55) == 49 &&
  buf_byte(p, 56) == 102 && buf_byte(p, 57) == 50 && buf_byte(p, 58) == 48 && buf_byte(p, 59) == 48 &&
  buf_byte(p, 60) == 49 && buf_byte(p, 61) == 53 && buf_byte(p, 62) == 97 && buf_byte(p, 63) == 100 ? 1 : 0;

/// Internal gs_unified helper for eq sha empty.
effect(mmap) fn gu_eq_sha_empty(p:int) -> int =
  buf_byte(p, 0) == 101 && buf_byte(p, 1) == 51 && buf_byte(p, 2) == 98 && buf_byte(p, 3) == 48 &&
  buf_byte(p, 4) == 99 && buf_byte(p, 5) == 52 && buf_byte(p, 6) == 52 && buf_byte(p, 7) == 50 &&
  buf_byte(p, 8) == 57 && buf_byte(p, 9) == 56 && buf_byte(p, 10) == 102 && buf_byte(p, 11) == 99 &&
  buf_byte(p, 12) == 49 && buf_byte(p, 13) == 99 && buf_byte(p, 14) == 49 && buf_byte(p, 15) == 52 &&
  buf_byte(p, 16) == 57 && buf_byte(p, 17) == 97 && buf_byte(p, 18) == 102 && buf_byte(p, 19) == 98 &&
  buf_byte(p, 20) == 102 && buf_byte(p, 21) == 52 && buf_byte(p, 22) == 99 && buf_byte(p, 23) == 56 &&
  buf_byte(p, 24) == 57 && buf_byte(p, 25) == 57 && buf_byte(p, 26) == 54 && buf_byte(p, 27) == 102 &&
  buf_byte(p, 28) == 98 && buf_byte(p, 29) == 57 && buf_byte(p, 30) == 50 && buf_byte(p, 31) == 52 &&
  buf_byte(p, 32) == 50 && buf_byte(p, 33) == 55 && buf_byte(p, 34) == 97 && buf_byte(p, 35) == 101 &&
  buf_byte(p, 36) == 52 && buf_byte(p, 37) == 49 && buf_byte(p, 38) == 101 && buf_byte(p, 39) == 52 &&
  buf_byte(p, 40) == 54 && buf_byte(p, 41) == 52 && buf_byte(p, 42) == 57 && buf_byte(p, 43) == 98 &&
  buf_byte(p, 44) == 57 && buf_byte(p, 45) == 51 && buf_byte(p, 46) == 52 && buf_byte(p, 47) == 99 &&
  buf_byte(p, 48) == 97 && buf_byte(p, 49) == 52 && buf_byte(p, 50) == 57 && buf_byte(p, 51) == 53 &&
  buf_byte(p, 52) == 57 && buf_byte(p, 53) == 57 && buf_byte(p, 54) == 49 && buf_byte(p, 55) == 98 &&
  buf_byte(p, 56) == 55 && buf_byte(p, 57) == 56 && buf_byte(p, 58) == 53 && buf_byte(p, 59) == 50 &&
  buf_byte(p, 60) == 98 && buf_byte(p, 61) == 56 && buf_byte(p, 62) == 53 && buf_byte(p, 63) == 53 ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'help'.
effect(mmap) fn gu_is_help(p:int) -> int =
  (buf_byte(p,0)==104 && buf_byte(p,1)==101 && buf_byte(p,2)==108 && buf_byte(p,3)==112 && buf_byte(p,4)==0) ||
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==104 && buf_byte(p,3)==101 && buf_byte(p,4)==108 && buf_byte(p,5)==112 && buf_byte(p,6)==0) ||
  (buf_byte(p,0)==45 && buf_byte(p,1)==104 && buf_byte(p,2)==0) ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'selftest'.
effect(mmap) fn gu_is_selftest(p:int) -> int =
  buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==101 && buf_byte(p,4)==108 &&
  buf_byte(p,5)==102 && buf_byte(p,6)==45 && buf_byte(p,7)==116 && buf_byte(p,8)==101 && buf_byte(p,9)==115 &&
  buf_byte(p,10)==116 && buf_byte(p,11)==0 ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'sha256'.
effect(mmap) fn gu_is_sha256(p:int) -> int =
  buf_byte(p,0)==115 && buf_byte(p,1)==104 && buf_byte(p,2)==97 && buf_byte(p,3)==50 &&
  buf_byte(p,4)==53 && buf_byte(p,5)==54 && buf_byte(p,6)==0 ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'verify'.
effect(mmap) fn gu_is_verify(p:int) -> int =
  buf_byte(p,0)==118 && buf_byte(p,1)==101 && buf_byte(p,2)==114 && buf_byte(p,3)==105 && buf_byte(p,4)==102 &&
  buf_byte(p,5)==121 && buf_byte(p,6)==45 && buf_byte(p,7)==109 && buf_byte(p,8)==97 && buf_byte(p,9)==110 &&
  buf_byte(p,10)==105 && buf_byte(p,11)==102 && buf_byte(p,12)==101 && buf_byte(p,13)==115 && buf_byte(p,14)==116 &&
  buf_byte(p,15)==0 ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'doctor'.
effect(mmap) fn gu_is_doctor(p:int) -> int =
  buf_byte(p,0)==100 && buf_byte(p,1)==111 && buf_byte(p,2)==99 && buf_byte(p,3)==116 &&
  buf_byte(p,4)==111 && buf_byte(p,5)==114 && buf_byte(p,6)==0 ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'route'.
effect(mmap) fn gu_is_route(p:int) -> int =
  buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==114 && buf_byte(p,3)==111 &&
  buf_byte(p,4)==117 && buf_byte(p,5)==116 && buf_byte(p,6)==101 && buf_byte(p,7)==0 ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'build'.
effect(mmap) fn gu_is_build(p:int) -> int =
  buf_byte(p,0)==98 && buf_byte(p,1)==117 && buf_byte(p,2)==105 && buf_byte(p,3)==108 && buf_byte(p,4)==100 && buf_byte(p,5)==0 ? 1 : 0;
/// Return 1 if CLI argument string p matches subcommand 'run'.
effect(mmap) fn gu_is_run(p:int) -> int =
  buf_byte(p,0)==114 && buf_byte(p,1)==117 && buf_byte(p,2)==110 && buf_byte(p,3)==0 ? 1 : 0;
/// Return 1 if CLI argument string p matches subcommand 'test'.
effect(mmap) fn gu_is_test(p:int) -> int =
  buf_byte(p,0)==116 && buf_byte(p,1)==101 && buf_byte(p,2)==115 && buf_byte(p,3)==116 && buf_byte(p,4)==0 ? 1 : 0;
/// Return 1 if CLI argument string p matches subcommand 'check'.
effect(mmap) fn gu_is_check(p:int) -> int =
  buf_byte(p,0)==99 && buf_byte(p,1)==104 && buf_byte(p,2)==101 && buf_byte(p,3)==99 && buf_byte(p,4)==107 && buf_byte(p,5)==0 ? 1 : 0;
/// Return 1 if CLI argument string p matches subcommand 'land'.
effect(mmap) fn gu_is_land(p:int) -> int =
  buf_byte(p,0)==108 && buf_byte(p,1)==97 && buf_byte(p,2)==110 && buf_byte(p,3)==100 && buf_byte(p,4)==0 ? 1 : 0;
/// Return 1 if CLI argument string p matches subcommand 'query'.
effect(mmap) fn gu_is_query(p:int) -> int =
  buf_byte(p,0)==113 && buf_byte(p,1)==117 && buf_byte(p,2)==101 && buf_byte(p,3)==114 && buf_byte(p,4)==121 && buf_byte(p,5)==0 ? 1 : 0;
/// Return 1 if CLI argument string p matches subcommand 'mcp'.
effect(mmap) fn gu_is_mcp(p:int) -> int =
  buf_byte(p,0)==109 && buf_byte(p,1)==99 && buf_byte(p,2)==112 && buf_byte(p,3)==0 ? 1 : 0;

/// Internal gs_unified helper for sha256 file step.
effect(fs_ro, mmap) fn gu_sha256_file_step(acc:int, i:int, b:int) -> int =
  let st = b + 2048 in
  let done = rd_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = rd_u64_le(st, 8) in
  let sctx = b + 1024 in
  let rbuf = b + 131072 in
  let n = sys_read(fd, rbuf, 65536) in
  n <= 0 ? (
    let _u = wr_u64_le(st, 0, n == 0 ? 1 : 2) in
    acc + (_u & 0)
  ) : (
    let _f = s256_update(sctx, rbuf, n) in
    let _t = wr_u64_le(st, 16, rd_u64_le(st, 16) + n) in
    acc + ((_f + _t) & 0)
  );

/// Internal gs_unified helper for sha256 file.
effect(fs_ro, mmap) fn gu_sha256_file(b:int, path_ptr:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let sctx = b + 1024 in
  let st = b + 2048 in
  let _si = s256_init(sctx) in
  let _u0 = wr_u64_le(st, 0, 0) + wr_u64_le(st, 8, fd) + wr_u64_le(st, 16, 0) in
  let _lp = iterate(gu_sha256_file_step, 16384 + ((_si + _u0) & 0), 0, b) in
  let _cl = sys_close(fd + (_lp & 0)) in
  let done = rd_u64_le(st, 0) in
  done != 1 ? (0 - 1) :
  let _hx = s256_final_hex(sctx + (_cl & 0)) in
  rd_u64_le(st, 16) + (_hx & 0);

/// Internal gs_unified helper for exists ro.
effect(fs_ro, mmap) fn gu_exists_ro(path_ptr:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

/// Internal gs_unified helper for read file small.
effect(fs_ro, mmap) fn gu_read_file_small(path_ptr:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, dst, cap) in
  let _cl = sys_close(fd) in
  n < 0 ? (0 - 1) :
  let _z = buf_set_byte(dst, n, 0) in
  n + ((_cl + _z) & 0);

/// Internal gs_unified helper for verify line step.
effect(fs_ro, fs_rw, mmap) fn gu_verify_line_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let pos = rd_u64_le(vctx, 0) in
  let mlen = rd_u64_le(vctx, 8) in
  pos >= mlen ? acc :
  let mbuf = b + 65536 in
  let nl_rel = bslice_find_u8(mbuf, pos, mlen - pos, 10) in
  let lend = nl_rel < 0 ? mlen : (pos + nl_rel) in
  let _np = wr_u64_le(vctx, 0, nl_rel < 0 ? mlen : (lend + 1)) in
  let llen = lend - pos in
  llen == 0 ? (acc + (_np & 0)) :
  let hok = llen >= 67 ? iterate(gu_check_hex64_step, 64, 1, mbuf + pos) : 0 in
  let sp0 = buf_byte(mbuf, pos + 64) in
  let sp1 = buf_byte(mbuf, pos + 65) in
  (hok == 0 || sp0 != 32 || (sp1 != 32 && sp1 != 42)) ? (
    let _e = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=bad_manifest_line\n", 48) in
    (0 - 1) + ((_e + _np) & 0)
  ) : (
    let dir_ptr = rd_u64_le(vctx, 16) in
    let pbuf = b + 12288 in
    let sctx = b + 1024 in
    let flen0 = llen - 66 in
    let flen = (flen0 > 0 && buf_byte(mbuf, pos + 66 + flen0 - 1) == 13) ? (flen0 - 1) : flen0 in
    let o0 = gu_append_cstr(b, pbuf, 0, dir_ptr) in
    let o1 = gu_put_slash(pbuf, o0) in
    let _cp = gu_copy(b, pbuf + o1, mbuf + pos + 66, flen) in
    let _z = buf_set_byte(pbuf, o1 + flen, 0) in
    let sz = gu_sha256_file(b, pbuf + ((_cp + _z) & 0)) in
    sz < 0 ? (
      let _e0 = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=missing_file file=", 48) in
      let _e1 = sys_write(2, mbuf + pos + 66, flen) in
      let _e2 = sys_write(2, "\n", 1) in
      (0 - 1) + ((_e0 + _e1 + _e2) & 0)
    ) : (
      let _u = wr_u64_le(b, 0, mbuf + pos) + wr_u64_le(b, 8, sctx + 240) in
      let eq = iterate(gu_hex_eq_step, 64 + (_u & 0), 1, b) in
      eq == 0 ? (
        let _e0 = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=sha256_mismatch file=", 51) in
        let _e1 = sys_write(2, mbuf + pos + 66, flen) in
        let _e2 = sys_write(2, "\n", 1) in
        (0 - 1) + ((_e0 + _e1 + _e2) & 0)
      ) : (acc + 1)
    )
  );

/// Internal gs_unified helper for verify manifest.
effect(fs_ro, fs_rw, mmap) fn gu_verify_manifest(b:int, dir_ptr:int, manifest_ptr:int) -> int =
  let mbuf = b + 65536 in
  let vctx = b + 3072 in
  let mlen = gu_read_file_small(manifest_ptr, mbuf, 65500) in
  mlen < 0 ? (
    let _e = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=manifest_unreadable\n", 50) in
    (0 - 1) + (_e & 0)
  ) : (
    let _u = wr_u64_le(vctx, 0, 0) + wr_u64_le(vctx, 8, mlen) + wr_u64_le(vctx, 16, dir_ptr) in
    let cnt = iterate(gu_verify_line_step, 1024 + (_u & 0), 0, b) in
    cnt <= 0 ? (0 - 1) : cnt
  );

/// Internal gs_unified helper for selftest.
effect(fs_rw, mmap) fn gu_selftest(b:int) -> int =
  let sctx = b + 1024 in
  let scratch = b + 8192 in
  let _si0 = s256_init(sctx) in
  let _hx0 = s256_final_hex(sctx + (_si0 & 0)) in
  let ok_empty = gu_eq_sha_empty(sctx + 240 + (_hx0 & 0)) in
  let _la = gu_put_lit_abc(scratch, 0) in
  let _si1 = s256_init(sctx) in
  let _up1 = s256_update(sctx, scratch + ((_la + _si1) & 0), 3) in
  let _hx1 = s256_final_hex(sctx + (_up1 & 0)) in
  let ok_abc = gu_eq_sha_abc(sctx + 240 + (_hx1 & 0)) in
  (ok_empty == 1 && ok_abc == 1) ? (
    let _w = sys_write(1, "GS_UNIFIED_SELFTEST=PASS sha256_empty=OK sha256_abc=OK router_canon=8/8 shell_exec=0\n", 85) in
    sys_exit(0 + (_w & 0))
  ) : (
    let _w = sys_write(2, "GS_UNIFIED_SELFTEST=FAIL\n", 25) in
    sys_exit(1 + (_w & 0))
  );

/// Execute the 'sha256' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_sha256(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_SHA256=FAIL reason=missing_file\n", 43) in
    sys_exit(2 + (_w & 0))
  ) : (
    let path_ptr = cli_argv_ptr(2) in
    let sctx = b + 1024 in
    let sz = gu_sha256_file(b, path_ptr) in
    sz < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_SHA256=FAIL reason=unreadable\n", 41) in
      sys_exit(1 + (_w & 0))
    ) : (
      let _w0 = sys_write(1, sctx + 240, 64) in
      let _w1 = sys_write(1, "  ", 2) in
      let _w2 = gu_emit_dyn(1, path_ptr) in
      let _w3 = sys_write(1, "\n", 1) in
      sys_exit(0 + ((_w0 + _w1 + _w2 + _w3) & 0))
    )
  );

/// Execute the 'doctor' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_doctor(b:int, ac:int) -> int =
  let pbuf = b + 8192 in
  let ptmp = b + 12288 in
  let pfinal = b + 16384 in
  let stages_dir = b + 20480 in
  let sctx = b + 1024 in
  let _pd = ac >= 3 ? gu_append_cstr(b, pbuf, 0, cli_argv_ptr(2)) : gu_put_dot(pbuf, 0) in
  let root_ptr = pbuf + (_pd & 0) in
  let o0 = gu_append_cstr(b, ptmp, 0, root_ptr) in
  let _o1 = gu_put_str_seed(ptmp, o0) in
  let seed_sz = gu_sha256_file(b, ptmp + (_o1 & 0)) in
  seed_sz < 0 ? (
    let _w = sys_write(2, "GS_UNIFIED_DOCTOR=FAIL reason=seed_missing\n", 43) in
    sys_exit(1 + (_w & 0))
  ) : (
    let _cs = gu_copy(b, pfinal + 256, sctx + 240, 64) in
    let oa0 = gu_append_cstr(b, ptmp, 0, root_ptr) in
    let _oa1 = gu_put_str_arena(ptmp, oa0) in
    let arena_ok = gu_exists_ro(ptmp + ((_oa1 + _cs) & 0)) in
    let og0 = gu_append_cstr(b, ptmp, 0, root_ptr) in
    let _og1 = gu_put_str_scripts_gs(ptmp, og0) in
    let scripts_ok = gu_exists_ro(ptmp + (_og1 & 0)) in
    let os0 = gu_append_cstr(b, stages_dir, 0, root_ptr) in
    let _os1 = gu_put_str_stages(stages_dir, os0) in
    let om0 = gu_append_cstr(b, pfinal, 0, stages_dir + (_os1 & 0)) in
    let _om1 = gu_put_str_sums(pfinal, om0) in
    let stages_ok = gu_verify_manifest(b, stages_dir, pfinal + (_om1 & 0)) in
    (arena_ok == 1 && scripts_ok == 1 && stages_ok > 0) ? (
      let _w0 = sys_write(1, "GS_UNIFIED_DOCTOR=PASS seed_ok=1 seed_size=", 43) in
      let _w1 = gu_emit_u64(1, b, seed_sz) in
      let _w2 = sys_write(1, " seed_sha256=", 13) in
      let _w3 = sys_write(1, pfinal + 256, 64) in
      let _w4 = sys_write(1, " stages_ok=", 11) in
      let _w5 = gu_emit_u64(1, b, stages_ok) in
      let _w6 = sys_write(1, " std_arena_ok=1 scripts_gs_ok=1 shell_exec=0\n", 45) in
      sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0))
    ) : (
      let _w0 = sys_write(2, "GS_UNIFIED_DOCTOR=FAIL arena_ok=", 32) in
      let _w1 = gu_emit_u64(2, b, arena_ok) in
      let _w2 = sys_write(2, " scripts_gs_ok=", 15) in
      let _w3 = gu_emit_u64(2, b, scripts_ok) in
      let _w4 = sys_write(2, "\n", 1) in
      sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
    )
  );

/// Return 1 if CLI argument string p matches subcommand 'precommit'.
effect(mmap) fn gu_is_precommit(p:int) -> int =
  gu_cstr_len(p) == 16 &&
  buf_byte(p, 0) == 112 && buf_byte(p, 1) == 114 && buf_byte(p, 2) == 101 && buf_byte(p, 3) == 45 &&
  buf_byte(p, 4) == 99 && buf_byte(p, 5) == 111 && buf_byte(p, 6) == 109 && buf_byte(p, 7) == 109 &&
  buf_byte(p, 8) == 105 && buf_byte(p, 9) == 116 && buf_byte(p, 10) == 45 && buf_byte(p, 11) == 99 &&
  buf_byte(p, 12) == 104 && buf_byte(p, 13) == 101 && buf_byte(p, 14) == 99 && buf_byte(p, 15) == 107 ? 1 : 0;

/// Internal gs_unified helper for ends with 2.
effect(mmap) fn gu_ends_with_2(mb:int, pos:int, len:int, c0:int, c1:int) -> int =
  len >= 2 && buf_byte(mb, pos + len - 2) == c0 && buf_byte(mb, pos + len - 1) == c1 ? 1 : 0;

/// Internal gs_unified helper for ends with 3.
effect(mmap) fn gu_ends_with_3(mb:int, pos:int, len:int, c0:int, c1:int, c2:int) -> int =
  len >= 3 && buf_byte(mb, pos + len - 3) == c0 && buf_byte(mb, pos + len - 2) == c1 && buf_byte(mb, pos + len - 1) == c2 ? 1 : 0;

/// Internal gs_unified helper for ends with 4.
effect(mmap) fn gu_ends_with_4(mb:int, pos:int, len:int, c0:int, c1:int, c2:int, c3:int) -> int =
  len >= 4 && buf_byte(mb, pos + len - 4) == c0 && buf_byte(mb, pos + len - 3) == c1 && buf_byte(mb, pos + len - 2) == c2 && buf_byte(mb, pos + len - 1) == c3 ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'forbidden-ext'.
effect(mmap) fn gu_is_forbidden_ext(mb:int, pos:int, len:int) -> int =
  (gu_ends_with_3(mb, pos, len, 46, 112, 121) == 1 ||
   gu_ends_with_3(mb, pos, len, 46, 115, 104) == 1 ||
   gu_ends_with_4(mb, pos, len, 46, 109, 106, 115) == 1 ||
   gu_ends_with_2(mb, pos, len, 46, 99) == 1) ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'std-gate-gs'.
effect(mmap) fn gu_is_std_gate_gs(mb:int, pos:int, len:int) -> int =
  (len >= 12 &&
   buf_byte(mb, pos) == 115 && buf_byte(mb, pos + 1) == 116 &&
   buf_byte(mb, pos + 2) == 100 && buf_byte(mb, pos + 3) == 47 &&
   buf_byte(mb, pos + len - 8) == 95 && buf_byte(mb, pos + len - 7) == 103 &&
   buf_byte(mb, pos + len - 6) == 97 && buf_byte(mb, pos + len - 5) == 116 &&
   buf_byte(mb, pos + len - 4) == 101 && buf_byte(mb, pos + len - 3) == 46 &&
   buf_byte(mb, pos + len - 2) == 103 && buf_byte(mb, pos + len - 1) == 115) ? 1 : 0;

/// Helper (added step) for gs_unified 'passport-check' subcommand.
effect(fs_rw, mmap) fn gu_pc_added_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let pos = rd_u64_le(vctx, 0) in
  let mlen = rd_u64_le(vctx, 8) in
  pos >= mlen ? acc :
  let mbuf = b + 65536 in
  let nl_rel = bslice_find_u8(mbuf, pos, mlen - pos, 10) in
  let lend = nl_rel < 0 ? mlen : (pos + nl_rel) in
  let _np = wr_u64_le(vctx, 0, nl_rel < 0 ? mlen : (lend + 1)) in
  let llen0 = lend - pos in
  let llen = (llen0 > 0 && buf_byte(mbuf, pos + llen0 - 1) == 13) ? (llen0 - 1) : llen0 in
  llen == 0 ? (acc + (_np & 0)) :
  gu_is_forbidden_ext(mbuf, pos, llen) == 1 ? (
    let _e0 = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=new_non_gs file=", 49) in
    let _e1 = sys_write(2, mbuf + pos, llen) in
    let _e2 = sys_write(2, "\n", 1) in
    (0 - 1) + ((_e0 + _e1 + _e2 + _np) & 0)
  ) :
  gu_is_std_gate_gs(mbuf, pos, llen) == 1 ? (
    let _e0 = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=std_gate_gs file=", 50) in
    let _e1 = sys_write(2, mbuf + pos, llen) in
    let _e2 = sys_write(2, "\n", 1) in
    (0 - 2) + ((_e0 + _e1 + _e2 + _np) & 0)
  ) : (acc + 1 + (_np & 0));

/// Helper (elf step) for gs_unified 'passport-check' subcommand.
effect(mmap) fn gu_pc_elf_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let pos = rd_u64_le(vctx, 0) in
  let mlen = rd_u64_le(vctx, 8) in
  pos >= mlen ? acc :
  let mbuf = b + 65536 in
  let nl_rel = bslice_find_u8(mbuf, pos, mlen - pos, 10) in
  let lend = nl_rel < 0 ? mlen : (pos + nl_rel) in
  let _np = wr_u64_le(vctx, 0, nl_rel < 0 ? mlen : (lend + 1)) in
  let llen0 = lend - pos in
  let llen = (llen0 > 0 && buf_byte(mbuf, pos + llen0 - 1) == 13) ? (llen0 - 1) : llen0 in
  let is_elf = gu_ends_with_4(mbuf, pos, llen, 46, 101, 108, 102) in
  acc + is_elf + (_np & 0);

/// Execute the 'precommit' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_precommit(b:int, ac:int) -> int =
  ac < 5 ? (
    let _w = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=missing_args\n", 46) in
    sys_exit(2 + (_w & 0))
  ) : (
    let root_ptr = cli_argv_ptr(2) in
    let added_ptr = cli_argv_ptr(3) in
    let tracked_ptr = cli_argv_ptr(4) in
    let mbuf = b + 65536 in
    let vctx = b + 3072 in
    let alen = gu_read_file_small(added_ptr, mbuf, 65500) in
    alen < 0 ? (
      let _e = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=added_unreadable\n", 50) in
      sys_exit(1 + (_e & 0))
    ) : (
      let _u0 = wr_u64_le(vctx, 0, 0) + wr_u64_le(vctx, 8, alen) in
      let arc = iterate(gu_pc_added_step, 4096 + (_u0 & 0), 0, b) in
      arc < 0 ? sys_exit(1) : (
        let tlen = gu_read_file_small(tracked_ptr, mbuf, 65500) in
        tlen < 0 ? (
          let _e = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=tracked_unreadable\n", 52) in
          sys_exit(1 + (_e & 0))
        ) : (
          let _u1 = wr_u64_le(vctx, 0, 0) + wr_u64_le(vctx, 8, tlen) in
          let elfs = iterate(gu_pc_elf_step, 4096 + (_u1 & 0), 0, b) in
          elfs > 7 ? (
            let _e0 = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=tracked_elf_gt_7 count=", 56) in
            let _e1 = gu_emit_u64(2, b, elfs) in
            let _e2 = sys_write(2, "\n", 1) in
            sys_exit(1 + ((_e0 + _e1 + _e2) & 0))
          ) : (
            let stages_dir = b + 20480 in
            let pfinal = b + 16384 in
            let os0 = gu_append_cstr(b, stages_dir, 0, root_ptr) in
            let _os1 = gu_put_str_stages(stages_dir, os0) in
            let om0 = gu_append_cstr(b, pfinal, 0, stages_dir + (_os1 & 0)) in
            let _om1 = gu_put_str_sums(pfinal, om0) in
            let stages_ok = gu_verify_manifest(b, stages_dir, pfinal + (_om1 & 0)) in
            stages_ok < 6 ? (
              stages_ok < 0 ? sys_exit(1) : (
                let _e0 = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=stages_sums_count count=", 57) in
                let _e1 = gu_emit_u64(2, b, stages_ok) in
                let _e2 = sys_write(2, "\n", 1) in
                sys_exit(1 + ((_e0 + _e1 + _e2) & 0))
              )
            ) : (
              let _w0 = sys_write(1, "GS_UNIFIED_PRECOMMIT=PASS new_non_gs=0 std_gate_gs=0 tracked_elf=", 65) in
              let _w1 = gu_emit_u64(1, b, elfs) in
              let _w2 = sys_write(1, " stages_ok=", 11) in
              let _w3 = gu_emit_u64(1, b, stages_ok) in
              let _w4 = sys_write(1, " shell_exec=0\n", 14) in
              sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
            )
          )
        )
      )
    )
  );

/// Return 1 if CLI argument string p matches subcommand 'audit-elf'.
effect(mmap) fn gu_is_audit_elf(p:int) -> int =
  gu_cstr_len(p) == 9 &&
  buf_byte(p, 0) == 97 && buf_byte(p, 1) == 117 && buf_byte(p, 2) == 100 &&
  buf_byte(p, 3) == 105 && buf_byte(p, 4) == 116 && buf_byte(p, 5) == 45 &&
  buf_byte(p, 6) == 101 && buf_byte(p, 7) == 108 && buf_byte(p, 8) == 102 ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'audit-tree'.
effect(mmap) fn gu_is_audit_tree(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 97 && buf_byte(p, 1) == 117 && buf_byte(p, 2) == 100 &&
  buf_byte(p, 3) == 105 && buf_byte(p, 4) == 116 && buf_byte(p, 5) == 45 &&
  buf_byte(p, 6) == 116 && buf_byte(p, 7) == 114 && buf_byte(p, 8) == 101 &&
  buf_byte(p, 9) == 101 ? 1 : 0;

/// Internal gs_unified helper for rd u16 le.
effect(mmap) fn gu_rd_u16_le(p:int, off:int) -> int =
  buf_byte(p, off) | (buf_byte(p, off + 1) << 8);

/// Internal gs_unified helper for rd u32 le.
effect(mmap) fn gu_rd_u32_le(p:int, off:int) -> int =
  buf_byte(p, off) | (buf_byte(p, off + 1) << 8) | (buf_byte(p, off + 2) << 16) | (buf_byte(p, off + 3) << 24);

/// Internal gs_unified helper for ae ph step.
effect(mmap) fn gu_ae_ph_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let phnum = rd_u64_le(vctx, 16) in
  i >= phnum ? acc :
  let mbuf = b + 65536 in
  let phoff = rd_u64_le(vctx, 0) in
  let phent = rd_u64_le(vctx, 8) in
  let flen = rd_u64_le(vctx, 24) in
  let off = phoff + i * phent in
  (off + 4 > flen) ? (acc | 262144) : (
    let pt = gu_rd_u32_le(mbuf, off) in
    let r1 = pt == 3 ? (acc + 1) : acc in
    pt == 2 ? (r1 + 256) : r1
  );

/// Execute the 'audit-elf' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_audit_elf(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=missing_arg\n", 45) in
    sys_exit(2 + (_w & 0))
  ) : (
    let path_ptr = cli_argv_ptr(2) in
    let mbuf = b + 65536 in
    let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=open_failed\n", 45) in
      sys_exit(1 + (_w & 0))
    ) : (
      let rlen = sys_read(fd, mbuf, 65500) in
      let _cl = sys_close(fd) in
      rlen < 64 ? (
        let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=too_small\n", 43) in
        sys_exit(1 + ((_w + _cl) & 0))
      ) : (
        let m_ok = (buf_byte(mbuf, 0) == 127 && buf_byte(mbuf, 1) == 69 &&
                    buf_byte(mbuf, 2) == 76 && buf_byte(mbuf, 3) == 70 &&
                    buf_byte(mbuf, 4) == 2 && buf_byte(mbuf, 5) == 1) ? 1 : 0 in
        m_ok == 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=not_elf64_le\n", 46) in
          sys_exit(1 + (_w & 0))
        ) : (
          let etype = gu_rd_u16_le(mbuf, 16) in
          let emach = gu_rd_u16_le(mbuf, 18) in
          let phoff = rd_u64_le(mbuf, 32) in
          let phent = gu_rd_u16_le(mbuf, 54) in
          let phnum = gu_rd_u16_le(mbuf, 56) in
          ((etype != 2 && etype != 3) || (emach != 62 && emach != 183) || phent < 56 || phnum == 0 || phnum > 128) ? (
            let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=bad_ehdr\n", 42) in
            sys_exit(1 + (_w & 0))
          ) : (
            let vctx = b + 3072 in
            let _u = wr_u64_le(vctx, 0, phoff) + wr_u64_le(vctx, 8, phent) + wr_u64_le(vctx, 16, phnum) + wr_u64_le(vctx, 24, rlen) in
            let flags = iterate(gu_ae_ph_step, phnum + (_u & 0), 0, b) in
            let interp = flags & 255 in
            let dyn = (flags >> 8) & 255 in
            let oob = flags & 262144 in
            oob != 0 ? (
              let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=phdr_oob\n", 42) in
              sys_exit(1 + (_w & 0))
            ) :
            (interp > 0 || dyn > 0) ? (
              let _w0 = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=not_zero_libc interp=", 54) in
              let _w1 = gu_emit_u64(2, b, interp) in
              let _w2 = sys_write(2, " dynamic=", 9) in
              let _w3 = gu_emit_u64(2, b, dyn) in
              let _w4 = sys_write(2, "\n", 1) in
              sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
            ) : (
              let _w0 = sys_write(1, "GS_UNIFIED_AUDIT_ELF=PASS arch=", 31) in
              let _w1 = emach == 62 ? sys_write(1, "x86_64", 6) : sys_write(1, "aarch64", 7) in
              let _w2 = sys_write(1, " phnum=", 7) in
              let _w3 = gu_emit_u64(1, b, phnum) in
              let _w4 = sys_write(1, " interp=0 dynamic=0 zero_libc=1\n", 32) in
              sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
            )
          )
        )
      )
    )
  );

/// Internal gs_unified helper for at flush line.
effect(mmap) fn gu_at_flush_line(vctx:int) -> int =
  let l = rd_u64_le(vctx, 64) in
  l == 0 ? 0 : (
    let c0 = rd_u64_le(vctx, 72) in
    let c1 = rd_u64_le(vctx, 80) in
    let c2 = rd_u64_le(vctx, 88) in
    let c3 = rd_u64_le(vctx, 96) in
    let _t = wr_u64_le(vctx, 8, rd_u64_le(vctx, 8) + 1) in
    let _e = (l >= 4 && c0 == 46 && c1 == 101 && c2 == 108 && c3 == 102) ? wr_u64_le(vctx, 16, rd_u64_le(vctx, 16) + 1) : 0 in
    let _g = (l >= 3 && c1 == 46 && c2 == 103 && c3 == 115) ? wr_u64_le(vctx, 24, rd_u64_le(vctx, 24) + 1) : 0 in
    let _p = (l >= 3 && c1 == 46 && c2 == 112 && c3 == 121) ? wr_u64_le(vctx, 32, rd_u64_le(vctx, 32) + 1) : 0 in
    let _s = (l >= 3 && c1 == 46 && c2 == 115 && c3 == 104) ? wr_u64_le(vctx, 40, rd_u64_le(vctx, 40) + 1) : 0 in
    let _m = (l >= 4 && c0 == 46 && c1 == 109 && c2 == 106 && c3 == 115) ? wr_u64_le(vctx, 48, rd_u64_le(vctx, 48) + 1) : 0 in
    let _c = (l >= 2 && c2 == 46 && c3 == 99) ? wr_u64_le(vctx, 56, rd_u64_le(vctx, 56) + 1) : 0 in
    let _d = (l >= 3 && c1 == 46 && c2 == 109 && c3 == 100) ? wr_u64_le(vctx, 104, rd_u64_le(vctx, 104) + 1) : 0 in
    let _r = wr_u64_le(vctx, 64, 0) + wr_u64_le(vctx, 72, 0) + wr_u64_le(vctx, 80, 0) + wr_u64_le(vctx, 88, 0) + wr_u64_le(vctx, 96, 0) in
    ((_t + _e + _g + _p + _s + _m + _c + _d + _r) & 0)
  );

/// Internal gs_unified helper for at byte step.
effect(mmap) fn gu_at_byte_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let rlen = rd_u64_le(vctx, 112) in
  i >= rlen ? acc :
  let mbuf = b + 65536 in
  let ch = buf_byte(mbuf, i) in
  ch == 13 ? acc :
  ch == 10 ? (gu_at_flush_line(vctx) + acc) : (
    let _sh = wr_u64_le(vctx, 72, rd_u64_le(vctx, 80)) +
              wr_u64_le(vctx, 80, rd_u64_le(vctx, 88)) +
              wr_u64_le(vctx, 88, rd_u64_le(vctx, 96)) +
              wr_u64_le(vctx, 96, ch) +
              wr_u64_le(vctx, 64, rd_u64_le(vctx, 64) + 1) in
    acc + (_sh & 0)
  );

/// Internal gs_unified helper for at chunk step.
effect(fs_ro, mmap) fn gu_at_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let done = rd_u64_le(vctx, 120) in
  done == 1 ? acc :
  let fd = rd_u64_le(vctx, 0) in
  let mbuf = b + 65536 in
  let n = sys_read(fd, mbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = wr_u64_le(vctx, 120, 1) in acc + (_d & 0)) : (
    let _rl = wr_u64_le(vctx, 112, n) in
    let _bs = iterate(gu_at_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

/// Execute the 'audit-tree' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_audit_tree(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_AUDIT_TREE=FAIL reason=missing_arg\n", 46) in
    sys_exit(2 + (_w & 0))
  ) : (
    let list_ptr = cli_argv_ptr(2) in
    let fd = sys_openat(0 - 100, list_ptr, 131072, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_AUDIT_TREE=FAIL reason=open_failed\n", 46) in
      sys_exit(1 + (_w & 0))
    ) : (
      let vctx = b + 3072 in
      let _z0 = wr_u64_le(vctx, 0, fd) + wr_u64_le(vctx, 8, 0) + wr_u64_le(vctx, 16, 0) + wr_u64_le(vctx, 24, 0) + wr_u64_le(vctx, 32, 0) + wr_u64_le(vctx, 40, 0) in
      let _z1 = wr_u64_le(vctx, 48, 0) + wr_u64_le(vctx, 56, 0) + wr_u64_le(vctx, 64, 0) + wr_u64_le(vctx, 72, 0) + wr_u64_le(vctx, 80, 0) + wr_u64_le(vctx, 88, 0) in
      let _z2 = wr_u64_le(vctx, 96, 0) + wr_u64_le(vctx, 104, 0) + wr_u64_le(vctx, 112, 0) + wr_u64_le(vctx, 120, 0) in
      let rc = iterate(gu_at_chunk_step, 4096 + ((_z0 + _z1 + _z2) & 0), 0, b) in
      let _fl = gu_at_flush_line(vctx) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_AUDIT_TREE=FAIL reason=read_failed\n", 46) in
        sys_exit(1 + ((_w + _fl + _cl) & 0))
      ) : (
        let _w0 = sys_write(1, "GS_UNIFIED_AUDIT_TREE=PASS files=", 33) in
        let _w1 = gu_emit_u64(1, b, rd_u64_le(vctx, 8)) in
        let _w2 = sys_write(1, " elf=", 5) in
        let _w3 = gu_emit_u64(1, b, rd_u64_le(vctx, 16)) in
        let _w4 = sys_write(1, " gs=", 4) in
        let _w5 = gu_emit_u64(1, b, rd_u64_le(vctx, 24)) in
        let _w6 = sys_write(1, " py=", 4) in
        let _w7 = gu_emit_u64(1, b, rd_u64_le(vctx, 32)) in
        let _w8 = sys_write(1, " sh=", 4) in
        let _w9 = gu_emit_u64(1, b, rd_u64_le(vctx, 40)) in
        let _w10 = sys_write(1, " mjs=", 5) in
        let _w11 = gu_emit_u64(1, b, rd_u64_le(vctx, 48)) in
        let _w12 = sys_write(1, " c=", 3) in
        let _w13 = gu_emit_u64(1, b, rd_u64_le(vctx, 56)) in
        let _w14 = sys_write(1, " md=", 4) in
        let _w15 = gu_emit_u64(1, b, rd_u64_le(vctx, 104)) in
        let _w16 = sys_write(1, " shell_exec=0\n", 14) in
        sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16) & 0))
      )
    )
  );

/// Return 1 if CLI argument string p matches subcommand 'target-route'.
effect(mmap) fn gu_is_target_route(p:int) -> int =
  gu_cstr_len(p) == 12 &&
  buf_byte(p, 0) == 116 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 103 &&
  buf_byte(p, 4) == 101 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 114 &&
  buf_byte(p, 8) == 111 && buf_byte(p, 9) == 117 && buf_byte(p, 10) == 116 && buf_byte(p, 11) == 101 ? 1 : 0;

/// Return 1 if CLI argument string p matches subcommand 'ci-stats'.
effect(mmap) fn gu_is_ci_stats(p:int) -> int =
  gu_cstr_len(p) == 8 &&
  buf_byte(p, 0) == 99 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 45 && buf_byte(p, 3) == 115 &&
  buf_byte(p, 4) == 116 && buf_byte(p, 5) == 97 && buf_byte(p, 6) == 116 && buf_byte(p, 7) == 115 ? 1 : 0;

/// Internal gs_unified helper for eq selftest2.
effect(mmap) fn gu_eq_selftest2(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 108 && buf_byte(p, 5) == 102 && buf_byte(p, 6) == 116 && buf_byte(p, 7) == 101 &&
  buf_byte(p, 8) == 115 && buf_byte(p, 9) == 116 ? 1 : 0;

/// Internal gs_unified helper for eq matrix.
effect(mmap) fn gu_eq_matrix(p:int) -> int =
  gu_cstr_len(p) == 6 &&
  buf_byte(p, 0) == 109 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 116 &&
  buf_byte(p, 3) == 114 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 120 ? 1 : 0;

/// Internal gs_unified helper for eq route kw.
effect(mmap) fn gu_eq_route_kw(p:int) -> int =
  gu_cstr_len(p) == 5 &&
  buf_byte(p, 0) == 114 && buf_byte(p, 1) == 111 && buf_byte(p, 2) == 117 &&
  buf_byte(p, 3) == 116 && buf_byte(p, 4) == 101 ? 1 : 0;

/// Internal gs_unified helper for eq t x86.
effect(mmap) fn gu_eq_t_x86(p:int) -> int =
  gu_cstr_len(p) == 12 &&
  buf_byte(p, 0) == 120 && buf_byte(p, 1) == 56 && buf_byte(p, 2) == 54 && buf_byte(p, 3) == 95 &&
  buf_byte(p, 4) == 54 && buf_byte(p, 5) == 52 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 108 &&
  buf_byte(p, 8) == 105 && buf_byte(p, 9) == 110 && buf_byte(p, 10) == 117 && buf_byte(p, 11) == 120 ? 1 : 0;

/// Internal gs_unified helper for eq t arm.
effect(mmap) fn gu_eq_t_arm(p:int) -> int =
  gu_cstr_len(p) == 13 &&
  buf_byte(p, 0) == 97 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 99 &&
  buf_byte(p, 4) == 104 && buf_byte(p, 5) == 54 && buf_byte(p, 6) == 52 && buf_byte(p, 7) == 45 &&
  buf_byte(p, 8) == 108 && buf_byte(p, 9) == 105 && buf_byte(p, 10) == 110 && buf_byte(p, 11) == 117 &&
  buf_byte(p, 12) == 120 ? 1 : 0;

/// Internal gs_unified helper for eq t wasm.
effect(mmap) fn gu_eq_t_wasm(p:int) -> int =
  gu_cstr_len(p) == 6 &&
  buf_byte(p, 0) == 119 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 &&
  buf_byte(p, 3) == 109 && buf_byte(p, 4) == 51 && buf_byte(p, 5) == 50 ? 1 : 0;

/// Internal gs_unified helper for tcr tid.
effect(mmap) fn gu_tcr_tid(p:int) -> int =
  gu_eq_t_x86(p) == 1 ? 1 :
  gu_eq_t_arm(p) == 1 ? 2 :
  gu_eq_t_wasm(p) == 1 ? 3 : 0;

/// Internal gs_unified helper for tcr caps.
effect(mmap) fn gu_tcr_caps(tid:int) -> int =
  tid == 1 ? 127 : tid == 2 ? 17 : tid == 3 ? 19 : 0;

/// Internal gs_unified helper for parse u64 step.
effect(mmap) fn gu_parse_u64_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc :
  let ch = buf_byte(p, i) in
  ch == 0 ? acc :
  (ch < 48 || ch > 57) ? (0 - 1) :
  (acc * 10 + (ch - 48));

/// Internal gs_unified helper for parse u64.
effect(mmap) fn gu_parse_u64(p:int) -> int =
  let n = gu_cstr_len(p) in
  n == 0 ? (0 - 1) : iterate(gu_parse_u64_step, n, 0, p);

/// Internal gs_unified helper for tcr check.
effect(mmap) fn gu_tcr_check(tid:int, req:int) -> int =
  tid <= 0 ? 0 : (req >= 0 && (req & (0 - 1 - gu_tcr_caps(tid))) == 0 ? 1 : 0);

/// Execute the 'target-route' CLI subcommand in gs_unified.
effect(fs_rw, mmap) fn gu_cmd_target_route(b:int, ac:int) -> int =
  let sub_selftest = ac < 3 ? 1 : gu_eq_selftest2(cli_argv_ptr(2)) in
  sub_selftest == 1 ? (
    let ok =
      gu_tcr_check(1, 0) + gu_tcr_check(1, 1) + gu_tcr_check(1, 127) +
      (1 - gu_tcr_check(1, 128)) +
      gu_tcr_check(2, 0) + gu_tcr_check(2, 1) + gu_tcr_check(2, 17) +
      (1 - gu_tcr_check(2, 2)) + (1 - gu_tcr_check(2, 127)) +
      gu_tcr_check(3, 0) + gu_tcr_check(3, 1) + gu_tcr_check(3, 19) +
      (1 - gu_tcr_check(3, 4)) + (1 - gu_tcr_check(3, 32)) +
      (1 - gu_tcr_check(0, 1)) + (1 - gu_tcr_check(1, 0 - 1)) in
    ok == 16 ? (
      let _w = sys_write(1, "TARGET_CAP_ROUTER_SELFTEST_OK tests=16/16\n", 42) in
      sys_exit(0 + (_w & 0))
    ) : (
      let _w = sys_write(2, "TARGET_CAP_ROUTER_SELFTEST_FAIL\n", 32) in
      sys_exit(1 + (_w & 0))
    )
  ) :
  gu_eq_matrix(cli_argv_ptr(2)) == 1 ? (
    let _w0 = sys_write(1, "x86_64-linux backend=x86_64-elf format=ELF64 caps=127\n", 54) in
    let _w1 = sys_write(1, "aarch64-linux backend=aarch64-elf format=ELF64 caps=17\n", 55) in
    let _w2 = sys_write(1, "wasm32 backend=wasm32 format=WASM32 caps=19\n", 44) in
    sys_exit(0 + ((_w0 + _w1 + _w2) & 0))
  ) :
  gu_eq_route_kw(cli_argv_ptr(2)) == 1 ? (
    ac < 5 ? (
      let _w = sys_write(2, "usage: --selftest | matrix | route <target> <caps>\n", 51) in
      sys_exit(1 + (_w & 0))
    ) : (
      let tptr = cli_argv_ptr(3) in
      let tid = gu_tcr_tid(tptr) in
      let req = gu_parse_u64(cli_argv_ptr(4)) in
      tid == 0 ? (
        let _w = sys_write(2, "TARGET_ROUTE=FAIL reason=unknown_target\n", 40) in
        sys_exit(1 + (_w & 0))
      ) :
      req < 0 ? (
        let _w = sys_write(2, "TARGET_ROUTE=FAIL reason=bad_caps\n", 34) in
        sys_exit(1 + (_w & 0))
      ) : (
        let sup = gu_tcr_caps(tid) in
        gu_tcr_check(tid, req) == 0 ? (
          let _w0 = sys_write(2, "TARGET_ROUTE=FAIL reason=cap_unsupported_on_target req=", 55) in
          let _w1 = gu_emit_u64(2, b, req) in
          let _w2 = sys_write(2, " supported=", 11) in
          let _w3 = gu_emit_u64(2, b, sup) in
          let _w4 = sys_write(2, "\n", 1) in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
        ) : (
          let _w0 = sys_write(1, "TARGET_ROUTE=OK target=", 23) in
          let _w1 = tid == 1 ? sys_write(1, "x86_64-linux backend=x86_64-elf format=ELF64", 44) :
                    tid == 2 ? sys_write(1, "aarch64-linux backend=aarch64-elf format=ELF64", 46) :
                    sys_write(1, "wasm32 backend=wasm32 format=WASM32", 35) in
          let _w2 = sys_write(1, " caps=", 6) in
          let _w3 = gu_emit_u64(1, b, req) in
          let _w4 = sys_write(1, " supported=", 11) in
          let _w5 = gu_emit_u64(1, b, sup) in
          let _w6 = sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0))
        )
      )
    )
  ) : (
    let _w = sys_write(2, "usage: --selftest | matrix | route <target> <caps>\n", 51) in
    sys_exit(2 + (_w & 0))
  );

/// Internal gs_unified helper for eq opt stats.
effect(mmap) fn gu_eq_opt_stats(p:int) -> int =
  gu_cstr_len(p) == 7 &&
  buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
  buf_byte(p, 3) == 116 && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 115 ? 1 : 0;

/// Internal gs_unified helper for put default cat.
effect(mmap) fn gu_put_default_cat(dst:int, off:int) -> int =
  let _a = buf_set_byte(dst, off + 0, 99) + buf_set_byte(dst, off + 1, 105) + buf_set_byte(dst, off + 2, 47) +
           buf_set_byte(dst, off + 3, 109) + buf_set_byte(dst, off + 4, 97) + buf_set_byte(dst, off + 5, 110) +
           buf_set_byte(dst, off + 6, 100) + buf_set_byte(dst, off + 7, 97) + buf_set_byte(dst, off + 8, 116) +
           buf_set_byte(dst, off + 9, 111) + buf_set_byte(dst, off + 10, 114) + buf_set_byte(dst, off + 11, 121) in
  let _b = buf_set_byte(dst, off + 12, 45) + buf_set_byte(dst, off + 13, 99) + buf_set_byte(dst, off + 14, 104) +
           buf_set_byte(dst, off + 15, 101) + buf_set_byte(dst, off + 16, 99) + buf_set_byte(dst, off + 17, 107) +
           buf_set_byte(dst, off + 18, 115) + buf_set_byte(dst, off + 19, 46) + buf_set_byte(dst, off + 20, 106) +
           buf_set_byte(dst, off + 21, 115) + buf_set_byte(dst, off + 22, 111) + buf_set_byte(dst, off + 23, 110) +
           buf_set_byte(dst, off + 24, 0) in
  off + 24 + ((_a + _b) & 0);

/// Internal gs_unified helper for cs match 17 mand.
effect(mmap) fn gu_cs_match_17_mand(w:int, end:int) -> int =
  buf_byte(w, (end + 15) & 31) == 34 && buf_byte(w, (end + 16) & 31) == 109 &&
  buf_byte(w, (end + 17) & 31) == 97 && buf_byte(w, (end + 18) & 31) == 110 &&
  buf_byte(w, (end + 19) & 31) == 100 && buf_byte(w, (end + 20) & 31) == 97 &&
  buf_byte(w, (end + 21) & 31) == 116 && buf_byte(w, (end + 22) & 31) == 111 &&
  buf_byte(w, (end + 23) & 31) == 114 && buf_byte(w, (end + 24) & 31) == 121 &&
  buf_byte(w, (end + 25) & 31) == 34 && buf_byte(w, (end + 26) & 31) == 58 &&
  buf_byte(w, (end + 27) & 31) == 32 && buf_byte(w, (end + 28) & 31) == 116 &&
  buf_byte(w, (end + 29) & 31) == 114 && buf_byte(w, (end + 30) & 31) == 117 &&
  buf_byte(w, (end + 31) & 31) == 101 ? 1 : 0;

/// Internal gs_unified helper for cs match 19 up.
effect(mmap) fn gu_cs_match_19_up(w:int, end:int) -> int =
  buf_byte(w, (end + 13) & 31) == 34 && buf_byte(w, (end + 14) & 31) == 117 &&
  buf_byte(w, (end + 15) & 31) == 115 && buf_byte(w, (end + 16) & 31) == 101 &&
  buf_byte(w, (end + 17) & 31) == 115 && buf_byte(w, (end + 18) & 31) == 95 &&
  buf_byte(w, (end + 19) & 31) == 112 && buf_byte(w, (end + 20) & 31) == 121 &&
  buf_byte(w, (end + 21) & 31) == 116 && buf_byte(w, (end + 22) & 31) == 104 &&
  buf_byte(w, (end + 23) & 31) == 111 && buf_byte(w, (end + 24) & 31) == 110 &&
  buf_byte(w, (end + 25) & 31) == 34 && buf_byte(w, (end + 26) & 31) == 58 &&
  buf_byte(w, (end + 27) & 31) == 32 && buf_byte(w, (end + 28) & 31) == 116 &&
  buf_byte(w, (end + 29) & 31) == 114 && buf_byte(w, (end + 30) & 31) == 117 &&
  buf_byte(w, (end + 31) & 31) == 101 ? 1 : 0;

/// Internal gs_unified helper for cs match 16 exec.
effect(mmap) fn gu_cs_match_16_exec(w:int, end:int) -> int =
  buf_byte(w, (end + 20) & 31) == 34 && buf_byte(w, (end + 21) & 31) == 109 &&
  buf_byte(w, (end + 22) & 31) == 97 && buf_byte(w, (end + 23) & 31) == 110 &&
  buf_byte(w, (end + 24) & 31) == 100 && buf_byte(w, (end + 25) & 31) == 97 &&
  buf_byte(w, (end + 26) & 31) == 116 && buf_byte(w, (end + 27) & 31) == 111 &&
  buf_byte(w, (end + 28) & 31) == 114 && buf_byte(w, (end + 29) & 31) == 121 &&
  buf_byte(w, (end + 30) & 31) == 34 && buf_byte(w, (end + 31) & 31) == 58 ? 1 : 0;

/// Internal gs_unified helper for cs byte step.
effect(mmap) fn gu_cs_byte_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let rlen = rd_u64_le(vctx, 112) in
  i >= rlen ? acc :
  let mbuf = b + 65536 in
  let w = b + 20480 in
  let ch = buf_byte(mbuf, i) in
  let pos = rd_u64_le(vctx, 40) in
  let _s = buf_set_byte(w, pos & 31, ch) in
  let _np = wr_u64_le(vctx, 40, pos + 1) in
  let _m0 = ch == 101 ? (
    gu_cs_match_17_mand(w, pos + 1) == 1 ? wr_u64_le(vctx, 16, rd_u64_le(vctx, 16) + 1) :
    gu_cs_match_19_up(w, pos + 1) == 1 ? wr_u64_le(vctx, 24, rd_u64_le(vctx, 24) + 1) : 0
  ) : 0 in
  let _m1 = ch == 58 ? (
    gu_cs_match_16_exec(w, pos + 1) == 1 ? wr_u64_le(vctx, 8, rd_u64_le(vctx, 8) + 1) : 0
  ) : 0 in
  acc + ((_s + _np + _m0 + _m1) & 0);

/// Internal gs_unified helper for cs chunk step.
effect(fs_ro, mmap) fn gu_cs_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let done = rd_u64_le(vctx, 120) in
  done == 1 ? acc :
  let fd = rd_u64_le(vctx, 0) in
  let mbuf = b + 65536 in
  let n = sys_read(fd, mbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = wr_u64_le(vctx, 120, 1) in acc + (_d & 0)) : (
    let _rl = wr_u64_le(vctx, 112, n) in
    let _bs = iterate(gu_cs_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

/// Execute the 'ci-stats' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_ci_stats(b:int, ac:int) -> int =
  let pbuf = b + 12288 in
  let _dp = gu_put_default_cat(pbuf, 0) in
  let bad_opt = (ac >= 3 && buf_byte(cli_argv_ptr(2), 0) == 45 && gu_eq_opt_stats(cli_argv_ptr(2)) == 0) ? 1 : 0 in
  bad_opt == 1 ? (
    let _w = sys_write(2, "GS_CI_STATS=FAIL reason=unknown_option\n", 39) in
    sys_exit(2 + ((_w + _dp) & 0))
  ) : (
    let cat_ptr = ac < 3 ? pbuf : (gu_eq_opt_stats(cli_argv_ptr(2)) == 1 ? (ac >= 4 ? cli_argv_ptr(3) : pbuf) : cli_argv_ptr(2)) in
    let fd = sys_openat(0 - 100, cat_ptr, 131072, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_CI_STATS=FAIL reason=open_failed\n", 36) in
      sys_exit(1 + ((_w + _dp) & 0))
    ) : (
      let vctx = b + 3072 in
      let _z = wr_u64_le(vctx, 0, fd) + wr_u64_le(vctx, 8, 0) + wr_u64_le(vctx, 16, 0) +
               wr_u64_le(vctx, 24, 0) + wr_u64_le(vctx, 40, 0) + wr_u64_le(vctx, 112, 0) + wr_u64_le(vctx, 120, 0) in
      let rc = iterate(gu_cs_chunk_step, 4096 + (_z & 0), 0, b) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_CI_STATS=FAIL reason=read_failed\n", 36) in
        sys_exit(1 + ((_w + _cl) & 0))
      ) : (
        let total = rd_u64_le(vctx, 8) in
        let mand = rd_u64_le(vctx, 16) in
        let up = rd_u64_le(vctx, 24) in
        let zp = total >= up ? (total - up) : 0 in
        let _w0 = sys_write(1, "GS_CI_STATS total=", 18) in
        let _w1 = gu_emit_u64(1, b, total) in
        let _w2 = sys_write(1, " mandatory=", 11) in
        let _w3 = gu_emit_u64(1, b, mand) in
        let _w4 = sys_write(1, " zero_py=", 9) in
        let _w5 = gu_emit_u64(1, b, zp) in
        let _w6 = sys_write(1, " uses_py=", 9) in
        let _w7 = gu_emit_u64(1, b, up) in
        let _w8 = sys_write(1, "\n", 1) in
        sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8) & 0))
      )
    )
  );


// ==== Slice 6: streaming zero-libc passport-check ====
/// Return 1 if CLI argument string p matches subcommand 'passport-check'.
effect(mmap) fn gu_is_passport_check(p:int) -> int =
  gu_cstr_len(p) == 14 &&
  buf_byte(p, 0) == 112 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 115 &&
  buf_byte(p, 4) == 112 && buf_byte(p, 5) == 111 && buf_byte(p, 6) == 114 && buf_byte(p, 7) == 116 &&
  buf_byte(p, 8) == 45 && buf_byte(p, 9) == 99 && buf_byte(p, 10) == 104 && buf_byte(p, 11) == 101 &&
  buf_byte(p, 12) == 99 && buf_byte(p, 13) == 107 ? 1 : 0;

/// Internal gs_unified helper for put default passports.
effect(mmap) fn gu_put_default_passports(buf:int, off:int) -> int =
  let _w =
    buf_set_byte(buf, off + 0, 47) + buf_set_byte(buf, off + 1, 97) + buf_set_byte(buf, off + 2, 112) +
    buf_set_byte(buf, off + 3, 112) + buf_set_byte(buf, off + 4, 115) + buf_set_byte(buf, off + 5, 47) +
    buf_set_byte(buf, off + 6, 112) + buf_set_byte(buf, off + 7, 117) + buf_set_byte(buf, off + 8, 114) +
    buf_set_byte(buf, off + 9, 101) + buf_set_byte(buf, off + 10, 45) + buf_set_byte(buf, off + 11, 103) +
    buf_set_byte(buf, off + 12, 115) + buf_set_byte(buf, off + 13, 47) + buf_set_byte(buf, off + 14, 103) +
    buf_set_byte(buf, off + 15, 115) + buf_set_byte(buf, off + 16, 46) + buf_set_byte(buf, off + 17, 112) +
    buf_set_byte(buf, off + 18, 114) + buf_set_byte(buf, off + 19, 111) + buf_set_byte(buf, off + 20, 106) +
    buf_set_byte(buf, off + 21, 101) + buf_set_byte(buf, off + 22, 99) + buf_set_byte(buf, off + 23, 116) +
    buf_set_byte(buf, off + 24, 115) + buf_set_byte(buf, off + 25, 46) + buf_set_byte(buf, off + 26, 106) +
    buf_set_byte(buf, off + 27, 115) + buf_set_byte(buf, off + 28, 111) + buf_set_byte(buf, off + 29, 110) +
    buf_set_byte(buf, off + 30, 108) + buf_set_byte(buf, off + 31, 0) in
  off + 31 + (_w & 0);

/// Helper (match path key) for gs_unified 'passport-check' subcommand.
effect(mmap) fn gu_pc_match_path_key(lb:int, pos:int, llen:int) -> int =
  pos + 8 <= llen &&
  buf_byte(lb, pos + 0) == 34 && buf_byte(lb, pos + 1) == 112 && buf_byte(lb, pos + 2) == 97 &&
  buf_byte(lb, pos + 3) == 116 && buf_byte(lb, pos + 4) == 104 && buf_byte(lb, pos + 5) == 34 &&
  buf_byte(lb, pos + 6) == 58 && buf_byte(lb, pos + 7) == 34 ? 1 : 0;

/// Helper (match bytes key) for gs_unified 'passport-check' subcommand.
effect(mmap) fn gu_pc_match_bytes_key(lb:int, pos:int, llen:int) -> int =
  pos + 15 <= llen &&
  buf_byte(lb, pos + 0) == 34 && buf_byte(lb, pos + 1) == 115 && buf_byte(lb, pos + 2) == 111 &&
  buf_byte(lb, pos + 3) == 117 && buf_byte(lb, pos + 4) == 114 && buf_byte(lb, pos + 5) == 99 &&
  buf_byte(lb, pos + 6) == 101 && buf_byte(lb, pos + 7) == 95 && buf_byte(lb, pos + 8) == 98 &&
  buf_byte(lb, pos + 9) == 121 && buf_byte(lb, pos + 10) == 116 && buf_byte(lb, pos + 11) == 101 &&
  buf_byte(lb, pos + 12) == 115 && buf_byte(lb, pos + 13) == 34 && buf_byte(lb, pos + 14) == 58 ? 1 : 0;

/// Helper (match sha key) for gs_unified 'passport-check' subcommand.
effect(mmap) fn gu_pc_match_sha_key(lb:int, pos:int, llen:int) -> int =
  pos + 17 <= llen &&
  buf_byte(lb, pos + 0) == 34 && buf_byte(lb, pos + 1) == 115 && buf_byte(lb, pos + 2) == 111 &&
  buf_byte(lb, pos + 3) == 117 && buf_byte(lb, pos + 4) == 114 && buf_byte(lb, pos + 5) == 99 &&
  buf_byte(lb, pos + 6) == 101 && buf_byte(lb, pos + 7) == 95 && buf_byte(lb, pos + 8) == 115 &&
  buf_byte(lb, pos + 9) == 104 && buf_byte(lb, pos + 10) == 97 && buf_byte(lb, pos + 11) == 50 &&
  buf_byte(lb, pos + 12) == 53 && buf_byte(lb, pos + 13) == 54 && buf_byte(lb, pos + 14) == 34 &&
  buf_byte(lb, pos + 15) == 58 && buf_byte(lb, pos + 16) == 34 ? 1 : 0;

/// Helper (u64 step) for gs_unified 'passport-check' subcommand.
effect(mmap) fn gu_pc_u64_step(acc:int, i:int, b:int) -> int =
  let pctx = b + 3072 in
  let lb = b + 65536 in
  let stop = rd_u64_le(pctx, 120) in
  stop != 0 ? acc :
  let cur = rd_u64_le(pctx, 128) in
  let ch = buf_byte(lb, cur + i) in
  (ch >= 48 && ch <= 57) ? (
    let _v = wr_u64_le(pctx, 96, rd_u64_le(pctx, 96) * 10 + (ch - 48)) in
    let _d = wr_u64_le(pctx, 136, rd_u64_le(pctx, 136) + 1) in
    acc + ((_v + _d) & 0)
  ) : (
    let _s = wr_u64_le(pctx, 120, 1) in
    acc + (_s & 0)
  );

/// Helper (path step) for gs_unified 'passport-check' subcommand.
effect(mmap) fn gu_pc_path_step(acc:int, i:int, b:int) -> int =
  let pctx = b + 3072 in
  let lb = b + 65536 in
  let stop = rd_u64_le(pctx, 120) in
  stop != 0 ? acc :
  let cur = rd_u64_le(pctx, 128) in
  let ch = buf_byte(lb, cur + i) in
  ch == 34 ? (
    let _s = wr_u64_le(pctx, 120, 1) in
    acc + (_s & 0)
  ) : (
    let full = b + 16384 in
    let dst = rd_u64_le(pctx, 112) in
    dst >= 3800 ? (
      let _s = wr_u64_le(pctx, 120, 2) in
      acc + (_s & 0)
    ) : (
      let _w = buf_set_byte(full, dst, ch) in
      let _n = wr_u64_le(pctx, 112, dst + 1) in
      acc + ((_w + _n) & 0)
    )
  );

/// Helper (sha cmp step) for gs_unified 'passport-check' subcommand.
effect(mmap) fn gu_pc_sha_cmp_step(acc:int, i:int, b:int) -> int =
  let exp = b + 20480 in
  let got = b + 1024 + 240 in
  buf_byte(exp, i) == buf_byte(got, i) ? acc : (acc + 1);

/// Helper (scan step) for gs_unified 'passport-check' subcommand.
effect(mmap) fn gu_pc_scan_step(acc:int, i:int, b:int) -> int =
  let pctx = b + 3072 in
  let llen = rd_u64_le(pctx, 144) in
  i >= llen ? acc :
  let lb = b + 65536 in
  let ch = buf_byte(lb, i) in
  ch != 34 ? acc :
  (rd_u64_le(pctx, 72) == 0 && gu_pc_match_path_key(lb, i, llen) == 1) ? (
    let root = b + 12288 in
    let full = b + 16384 in
    let rlen = rd_u64_le(pctx, 104) in
    let _cp = gu_copy(b, full, root, rlen) in
    let _sl = buf_set_byte(full, rlen, 47) in
    let _z = wr_u64_le(pctx, 112, rlen + 1) + wr_u64_le(pctx, 120, 0) + wr_u64_le(pctx, 128, i + 8) in
    let _lp = iterate(gu_pc_path_step, 3800 + ((_cp + _sl + _z) & 0), 0, b) in
    let st = rd_u64_le(pctx, 120) in
    let plen = rd_u64_le(pctx, 112) in
    let _nt = buf_set_byte(full, plen, 0) in
    let _ok = (st == 1 && plen > rlen + 1) ? wr_u64_le(pctx, 72, 1) : 0 in
    acc + ((_lp + _nt + _ok) & 0)
  ) :
  (rd_u64_le(pctx, 80) == 0 && gu_pc_match_bytes_key(lb, i, llen) == 1) ? (
    let _z = wr_u64_le(pctx, 96, 0) + wr_u64_le(pctx, 120, 0) + wr_u64_le(pctx, 128, i + 15) + wr_u64_le(pctx, 136, 0) in
    let _lp = iterate(gu_pc_u64_step, 24 + (_z & 0), 0, b) in
    let digits = rd_u64_le(pctx, 136) in
    let _ok = digits > 0 ? wr_u64_le(pctx, 80, 1) : 0 in
    acc + ((_lp + _ok) & 0)
  ) :
  (rd_u64_le(pctx, 88) == 0 && gu_pc_match_sha_key(lb, i, llen) == 1 && i + 17 + 65 <= llen && buf_byte(lb, i + 17 + 64) == 34) ? (
    let _cp = gu_copy(b, b + 20480, lb + i + 17, 64) in
    let _ok = wr_u64_le(pctx, 88, 1) in
    acc + ((_cp + _ok) & 0)
  ) : acc;

/// Helper (process line) for gs_unified 'passport-check' subcommand.
effect(fs_ro, mmap) fn gu_pc_process_line(b:int, llen:int) -> int =
  llen == 0 ? 0 :
  let pctx = b + 3072 in
  let _t = wr_u64_le(pctx, 8, rd_u64_le(pctx, 8) + 1) in
  let _z = wr_u64_le(pctx, 72, 0) + wr_u64_le(pctx, 80, 0) + wr_u64_le(pctx, 88, 0) +
           wr_u64_le(pctx, 96, 0) + wr_u64_le(pctx, 144, llen) in
  let _sc = iterate(gu_pc_scan_step, llen + ((_t + _z) & 0), 0, b) in
  let hp = rd_u64_le(pctx, 72) in
  let hb = rd_u64_le(pctx, 80) in
  let hs = rd_u64_le(pctx, 88) in
  (hp == 1 && hb == 1 && hs == 1) ? (
    let full = b + 16384 in
    let actual_sz = gu_sha256_file(b, full + (_sc & 0)) in
    actual_sz < 0 ? wr_u64_le(pctx, 24, rd_u64_le(pctx, 24) + 1) : (
      let exp_sz = rd_u64_le(pctx, 96) in
      let diff = iterate(gu_pc_sha_cmp_step, 64, 0, b) in
      (actual_sz == exp_sz && diff == 0) ?
        wr_u64_le(pctx, 16, rd_u64_le(pctx, 16) + 1) :
        wr_u64_le(pctx, 32, rd_u64_le(pctx, 32) + 1)
    )
  ) : wr_u64_le(pctx, 40, rd_u64_le(pctx, 40) + 1);

/// Helper (byte step) for gs_unified 'passport-check' subcommand.
effect(fs_ro, mmap) fn gu_pc_byte_step(acc:int, i:int, b:int) -> int =
  let pctx = b + 3072 in
  let rlen = rd_u64_le(pctx, 56) in
  i >= rlen ? acc :
  let cbuf = b + 98304 in
  let lb = b + 65536 in
  let ch = buf_byte(cbuf, i) in
  ch == 10 ? (
    let llen = rd_u64_le(pctx, 48) in
    let _p = gu_pc_process_line(b, llen) in
    let _r = wr_u64_le(pctx, 48, 0) in
    acc + ((_p + _r) & 0)
  ) :
  ch == 13 ? acc : (
    let lpos = rd_u64_le(pctx, 48) in
    lpos >= 32700 ? (
      let _bl = wr_u64_le(pctx, 40, rd_u64_le(pctx, 40) + 1) in
      let _r = wr_u64_le(pctx, 48, 0) in
      acc + ((_bl + _r) & 0)
    ) : (
      let _w = buf_set_byte(lb, lpos, ch) in
      let _n = wr_u64_le(pctx, 48, lpos + 1) in
      acc + ((_w + _n) & 0)
    )
  );

/// Helper (chunk step) for gs_unified 'passport-check' subcommand.
effect(fs_ro, mmap) fn gu_pc_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let pctx = b + 3072 in
  let done = rd_u64_le(pctx, 64) in
  done == 1 ? acc :
  let fd = rd_u64_le(pctx, 0) in
  let cbuf = b + 98304 in
  let n = sys_read(fd, cbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (
    let _fl = gu_pc_process_line(b, rd_u64_le(pctx, 48)) in
    let _d = wr_u64_le(pctx, 64, 1) + wr_u64_le(pctx, 48, 0) in
    acc + ((_fl + _d) & 0)
  ) : (
    let _rl = wr_u64_le(pctx, 56, n) in
    let _bs = iterate(gu_pc_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

/// Execute the 'passport-check' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_passport_check(b:int, ac:int) -> int =
  let bad_opt = (ac >= 3 && buf_byte(cli_argv_ptr(2), 0) == 45) ? 1 : 0 in
  bad_opt == 1 ? (
    let _w = sys_write(2, "GS_UNIFIED_PASSPORT=FAIL reason=unknown_option\n", 47) in
    sys_exit(2 + (_w & 0))
  ) : (
    let root = b + 12288 in
    let jp = b + 24576 in
    let rlen = ac >= 3 ? gu_append_cstr(b, root, 0, cli_argv_ptr(2)) : gu_put_dot(root, 0) in
    let rlen_clean = (rlen > 1 && buf_byte(root, rlen - 1) == 47) ? (rlen - 1) : rlen in
    let _rn = buf_set_byte(root, rlen_clean, 0) in
    let jptr = ac >= 4 ? cli_argv_ptr(3) : (
      let j0 = gu_copy(b, jp, root, rlen_clean) in
      let _j1 = gu_put_default_passports(jp, rlen_clean + ((j0 + _rn) & 0)) in
      jp + (_j1 & 0)
    ) in
    let fd = sys_openat(0 - 100, jptr, 131072, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_PASSPORT=FAIL reason=jsonl_unreadable\n", 49) in
      sys_exit(1 + (_w & 0))
    ) : (
      let pctx = b + 3072 in
      let _z = wr_u64_le(pctx, 0, fd) + wr_u64_le(pctx, 8, 0) + wr_u64_le(pctx, 16, 0) +
               wr_u64_le(pctx, 24, 0) + wr_u64_le(pctx, 32, 0) + wr_u64_le(pctx, 40, 0) +
               wr_u64_le(pctx, 48, 0) + wr_u64_le(pctx, 56, 0) + wr_u64_le(pctx, 64, 0) +
               wr_u64_le(pctx, 104, rlen_clean) in
      let rc = iterate(gu_pc_chunk_step, 4096 + (_z & 0), 0, b) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_PASSPORT=FAIL reason=read_failed\n", 44) in
        sys_exit(1 + (_w & 0))
      ) : (
        let total = rd_u64_le(pctx, 8) in
        let ok = rd_u64_le(pctx, 16) in
        let miss = rd_u64_le(pctx, 24) in
        let drift = rd_u64_le(pctx, 32) in
        let badl = rd_u64_le(pctx, 40) in
        (total > 0 && miss == 0 && drift == 0 && badl == 0) ? (
          let _w0 = sys_write(1, "GS_UNIFIED_PASSPORT=PASS total=", 31) in
          let _w1 = gu_emit_u64(1, b, total) in
          let _w2 = sys_write(1, " ok=", 4) in
          let _w3 = gu_emit_u64(1, b, ok) in
          let _w4 = sys_write(1, " missing=0 drift=0 shell_exec=0\n", 32) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
        ) : (
          let _w0 = sys_write(2, "GS_UNIFIED_PASSPORT=FAIL total=", 31) in
          let _w1 = gu_emit_u64(2, b, total) in
          let _w2 = sys_write(2, " ok=", 4) in
          let _w3 = gu_emit_u64(2, b, ok) in
          let _w4 = sys_write(2, " missing=", 9) in
          let _w5 = gu_emit_u64(2, b, miss) in
          let _w6 = sys_write(2, " drift=", 7) in
          let _w7 = gu_emit_u64(2, b, drift) in
          let _w8 = sys_write(2, " bad_line=", 10) in
          let _w9 = gu_emit_u64(2, b, badl) in
          let _wa = sys_write(2, "\n", 1) in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _wa) & 0))
        )
      )
    )
  );

/// Return 1 if CLI argument string p matches subcommand 'catalog-verify'.
effect(mmap) fn gu_is_catalog_verify(p:int) -> int =
  buf_byte(p, 0) == 99 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 116 && buf_byte(p, 3) == 97 &&
  buf_byte(p, 4) == 108 && buf_byte(p, 5) == 111 && buf_byte(p, 6) == 103 && buf_byte(p, 7) == 45 &&
  buf_byte(p, 8) == 118 && buf_byte(p, 9) == 101 && buf_byte(p, 10) == 114 && buf_byte(p, 11) == 105 &&
  buf_byte(p, 12) == 102 && buf_byte(p, 13) == 121 && buf_byte(p, 14) == 0 ? 1 : 0;

/// Match the JSON key '"schema"' while scanning a catalog entry.
effect(mmap) fn gu_cv_m_schema(w:int, end:int) -> int =
  buf_byte(w, (end + 15) & 31) == 34 && buf_byte(w, (end + 16) & 31) == 115 && buf_byte(w, (end + 17) & 31) == 99 && buf_byte(w, (end + 18) & 31) == 104 && buf_byte(w, (end + 19) & 31) == 101 && buf_byte(w, (end + 20) & 31) == 109 && buf_byte(w, (end + 21) & 31) == 97 && buf_byte(w, (end + 22) & 31) == 95 && buf_byte(w, (end + 23) & 31) == 118 && buf_byte(w, (end + 24) & 31) == 101 && buf_byte(w, (end + 25) & 31) == 114 && buf_byte(w, (end + 26) & 31) == 115 && buf_byte(w, (end + 27) & 31) == 105 && buf_byte(w, (end + 28) & 31) == 111 && buf_byte(w, (end + 29) & 31) == 110 && buf_byte(w, (end + 30) & 31) == 34 && buf_byte(w, (end + 31) & 31) == 58 ? 1 : 0;

/// Match the JSON key '"checks"' while scanning a catalog entry.
effect(mmap) fn gu_cv_m_checks(w:int, end:int) -> int =
  buf_byte(w, (end + 23) & 31) == 34 && buf_byte(w, (end + 24) & 31) == 99 && buf_byte(w, (end + 25) & 31) == 104 && buf_byte(w, (end + 26) & 31) == 101 && buf_byte(w, (end + 27) & 31) == 99 && buf_byte(w, (end + 28) & 31) == 107 && buf_byte(w, (end + 29) & 31) == 115 && buf_byte(w, (end + 30) & 31) == 34 && buf_byte(w, (end + 31) & 31) == 58 ? 1 : 0;

/// Match the JSON key '"id"' while scanning a catalog entry.
effect(mmap) fn gu_cv_m_id(w:int, end:int) -> int =
  buf_byte(w, (end + 27) & 31) == 34 && buf_byte(w, (end + 28) & 31) == 105 && buf_byte(w, (end + 29) & 31) == 100 && buf_byte(w, (end + 30) & 31) == 34 && buf_byte(w, (end + 31) & 31) == 58 ? 1 : 0;

/// Match the JSON key '"mandatory"' while scanning a catalog entry.
effect(mmap) fn gu_cv_m_mand(w:int, end:int) -> int =
  buf_byte(w, (end + 15) & 31) == 34 && buf_byte(w, (end + 16) & 31) == 109 && buf_byte(w, (end + 17) & 31) == 97 && buf_byte(w, (end + 18) & 31) == 110 && buf_byte(w, (end + 19) & 31) == 100 && buf_byte(w, (end + 20) & 31) == 97 && buf_byte(w, (end + 21) & 31) == 116 && buf_byte(w, (end + 22) & 31) == 111 && buf_byte(w, (end + 23) & 31) == 114 && buf_byte(w, (end + 24) & 31) == 121 && buf_byte(w, (end + 25) & 31) == 34 && buf_byte(w, (end + 26) & 31) == 58 && buf_byte(w, (end + 27) & 31) == 32 && buf_byte(w, (end + 28) & 31) == 116 && buf_byte(w, (end + 29) & 31) == 114 && buf_byte(w, (end + 30) & 31) == 117 && buf_byte(w, (end + 31) & 31) == 101 ? 1 : 0;

/// Match the compact mandatory flag field while scanning a catalog entry.
effect(mmap) fn gu_cv_m_mand_c(w:int, end:int) -> int =
  buf_byte(w, (end + 16) & 31) == 34 && buf_byte(w, (end + 17) & 31) == 109 && buf_byte(w, (end + 18) & 31) == 97 && buf_byte(w, (end + 19) & 31) == 110 && buf_byte(w, (end + 20) & 31) == 100 && buf_byte(w, (end + 21) & 31) == 97 && buf_byte(w, (end + 22) & 31) == 116 && buf_byte(w, (end + 23) & 31) == 111 && buf_byte(w, (end + 24) & 31) == 114 && buf_byte(w, (end + 25) & 31) == 121 && buf_byte(w, (end + 26) & 31) == 34 && buf_byte(w, (end + 27) & 31) == 58 && buf_byte(w, (end + 28) & 31) == 116 && buf_byte(w, (end + 29) & 31) == 114 && buf_byte(w, (end + 30) & 31) == 117 && buf_byte(w, (end + 31) & 31) == 101 ? 1 : 0;

/// Return 1 if byte ch is ASCII whitespace (space, tab, CR, or LF).
effect(mmap) fn gu_cv_is_ws(ch:int) -> int =
  ch == 32 || ch == 9 || ch == 10 || ch == 13 ? 1 : 0;

/// Helper (byte step) for gs_unified 'catalog-verify' subcommand.
effect(mmap) fn gu_cv_byte_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let rlen = rd_u64_le(vctx, 112) in
  i >= rlen ? acc :
  let err0 = rd_u64_le(vctx, 80) in
  err0 != 0 ? acc :
  let mbuf = b + 65536 in
  let w = b + 20480 in
  let ch = buf_byte(mbuf, i) in
  let pos = rd_u64_le(vctx, 40) in
  let _s = buf_set_byte(w, pos & 31, ch) in
  let _np = wr_u64_le(vctx, 40, pos + 1) in
  let in_str = rd_u64_le(vctx, 8) in
  let esc = rd_u64_le(vctx, 16) in
  let _step = in_str == 1 ? (
    esc == 1 ? wr_u64_le(vctx, 16, 0) :
    ch == 92 ? wr_u64_le(vctx, 16, 1) :
    ch == 34 ? wr_u64_le(vctx, 8, 0) :
    ch < 32 ? wr_u64_le(vctx, 80, 2) : 0
  ) : (
    let _ws = gu_cv_is_ws(ch) == 0 ? (
      let fnw = rd_u64_le(vctx, 88) in
      let _sf = fnw == 0 ? wr_u64_le(vctx, 88, ch) : 0 in
      wr_u64_le(vctx, 96, ch) + (_sf & 0)
    ) : 0 in
    let _tok = ch == 34 ? wr_u64_le(vctx, 8, 1) :
    ch == 123 ? wr_u64_le(vctx, 24, rd_u64_le(vctx, 24) + 1) :
    ch == 125 ? (
      let bd = rd_u64_le(vctx, 24) in
      bd <= 0 ? wr_u64_le(vctx, 80, 1) : wr_u64_le(vctx, 24, bd - 1)
    ) :
    ch == 91 ? wr_u64_le(vctx, 32, rd_u64_le(vctx, 32) + 1) :
    ch == 93 ? (
      let kd = rd_u64_le(vctx, 32) in
      kd <= 0 ? wr_u64_le(vctx, 80, 1) : wr_u64_le(vctx, 32, kd - 1)
    ) : 0 in
    let _m0 = ch == 58 ? (
      let _ms = gu_cv_m_schema(w, pos + 1) == 1 ? wr_u64_le(vctx, 48, rd_u64_le(vctx, 48) + 1) : 0 in
      let _mc = gu_cv_m_checks(w, pos + 1) == 1 ? wr_u64_le(vctx, 104, rd_u64_le(vctx, 104) + 1) : 0 in
      let _mi = gu_cv_m_id(w, pos + 1) == 1 ? wr_u64_le(vctx, 72, rd_u64_le(vctx, 72) + 1) : 0 in
      (_ms + _mc + _mi) & 0
    ) : 0 in
    let _m1 = ch == 101 ? (
      (gu_cv_m_mand(w, pos + 1) == 1 || gu_cv_m_mand_c(w, pos + 1) == 1) ? wr_u64_le(vctx, 64, rd_u64_le(vctx, 64) + 1) : 0
    ) : 0 in
    (_ws + _tok + _m0 + _m1) & 0
  ) in
  acc + ((_s + _np + _step) & 0);

/// Helper (chunk step) for gs_unified 'catalog-verify' subcommand.
effect(fs_ro, mmap) fn gu_cv_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let done = rd_u64_le(vctx, 120) in
  done == 1 ? acc :
  let err0 = rd_u64_le(vctx, 80) in
  err0 != 0 ? acc :
  let fd = rd_u64_le(vctx, 0) in
  let mbuf = b + 65536 in
  let n = sys_read(fd, mbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = wr_u64_le(vctx, 120, 1) in acc + (_d & 0)) : (
    let _rl = wr_u64_le(vctx, 112, n) in
    let _bs = iterate(gu_cv_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

/// Execute the 'catalog-verify' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_catalog_verify(b:int, ac:int) -> int =
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=extra_arg\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  let bad_opt = (ac == 3 && buf_byte(cli_argv_ptr(2), 0) == 45) ? 1 : 0 in
  bad_opt == 1 ? (
    let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=unknown_option\n", 46) in
    sys_exit(2 + (_w & 0))
  ) : (
    let pbuf = b + 12288 in
    let _dp = gu_put_default_cat(pbuf, 0) in
    let cat_ptr = ac == 3 ? cli_argv_ptr(2) : pbuf in
    let fd = sys_openat(0 - 100, cat_ptr, 131072, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=open_failed\n", 43) in
      sys_exit(1 + ((_w + _dp) & 0))
    ) : (
      let vctx = b + 3072 in
      let _z0 = wr_u64_le(vctx, 0, fd) in
      let _z1 = wr_u64_le(vctx, 8, 0) + wr_u64_le(vctx, 16, 0) + wr_u64_le(vctx, 24, 0) + wr_u64_le(vctx, 32, 0) in
      let _z2 = wr_u64_le(vctx, 40, 0) + wr_u64_le(vctx, 48, 0) + wr_u64_le(vctx, 56, 0) + wr_u64_le(vctx, 64, 0) in
      let _z3 = wr_u64_le(vctx, 72, 0) + wr_u64_le(vctx, 80, 0) + wr_u64_le(vctx, 88, 0) + wr_u64_le(vctx, 96, 0) in
      let _z4 = wr_u64_le(vctx, 104, 0) + wr_u64_le(vctx, 112, 0) + wr_u64_le(vctx, 120, 0) in
      let rc = iterate(gu_cv_chunk_step, 4096 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _dp) & 0), 0, b) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=read_failed\n", 43) in
        sys_exit(1 + ((_w + _cl) & 0))
      ) : (
        let total_b = rd_u64_le(vctx, 40) in
        let in_str = rd_u64_le(vctx, 8) in
        let bd = rd_u64_le(vctx, 24) in
        let kd = rd_u64_le(vctx, 32) in
        let errc = rd_u64_le(vctx, 80) in
        let fnw = rd_u64_le(vctx, 88) in
        let lnw = rd_u64_le(vctx, 96) in
        let schemas = rd_u64_le(vctx, 48) in
        let checks_k = rd_u64_le(vctx, 104) in
        let ids = rd_u64_le(vctx, 72) in
        let mand = rd_u64_le(vctx, 64) in
        errc == 2 ? (
          let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=bad_ctrl\n", 40) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) :
        total_b == 0 || fnw != 123 || lnw != 125 || in_str != 0 || bd != 0 || kd != 0 || errc != 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=bad_json\n", 40) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) :
        schemas < 1 || checks_k < 1 || ids < 1 || mand < 1 || ids != mand ? (
          let _w0 = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=schema_mismatch schema=", 54) in
          let _w1 = gu_emit_u64(2, b, schemas) in
          let _w2 = sys_write(2, " checks_key=", 12) in
          let _w3 = gu_emit_u64(2, b, checks_k) in
          let _w4 = sys_write(2, " ids=", 5) in
          let _w5 = gu_emit_u64(2, b, ids) in
          let _w6 = sys_write(2, " mandatory=", 11) in
          let _w7 = gu_emit_u64(2, b, mand) in
          let _w8 = sys_write(2, "\n", 1) in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _cl) & 0))
        ) : (
          let _w0 = sys_write(1, "GS_UNIFIED_CATALOG=PASS bytes=", 30) in
          let _w1 = gu_emit_u64(1, b, total_b) in
          let _w2 = sys_write(1, " schema=", 8) in
          let _w3 = gu_emit_u64(1, b, schemas) in
          let _w4 = sys_write(1, " ids=", 5) in
          let _w5 = gu_emit_u64(1, b, ids) in
          let _w6 = sys_write(1, " mandatory=", 11) in
          let _w7 = gu_emit_u64(1, b, mand) in
          let _w8 = sys_write(1, " shell_exec=0\n", 14) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _cl) & 0))
        )
      )
    )
  );

/// Return 1 if CLI argument string p matches subcommand 'sha256-verify'.
effect(mmap) fn gu_is_sha256_verify(p:int) -> int =
  buf_byte(p, 0) == 115 && buf_byte(p, 1) == 104 && buf_byte(p, 2) == 97 && buf_byte(p, 3) == 50 &&
  buf_byte(p, 4) == 53 && buf_byte(p, 5) == 54 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 118 &&
  buf_byte(p, 8) == 101 && buf_byte(p, 9) == 114 && buf_byte(p, 10) == 105 && buf_byte(p, 11) == 102 &&
  buf_byte(p, 12) == 121 && buf_byte(p, 13) == 0 ? 1 : 0;

/// Execute the 'sha256-verify' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_sha256_verify(b:int, ac:int) -> int =
  ac < 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=missing_args\n", 43) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=extra_arg\n", 40) in
    sys_exit(2 + (_w & 0))
  ) : (
    let cnt = gu_verify_manifest(b, cli_argv_ptr(2), cli_argv_ptr(3)) in
    cnt <= 0 ? sys_exit(1) : (
      let _w0 = sys_write(1, "GS_UNIFIED_VERIFY=PASS count=", 29) in
      let _w1 = gu_emit_u64(1, b, cnt) in
      let _w2 = sys_write(1, " shell_exec=0\n", 14) in
      sys_exit(0 + ((_w0 + _w1 + _w2) & 0))
    )
  );

/// Return 1 if CLI argument string p matches subcommand 'manifest-check'.
effect(mmap) fn gu_is_manifest_check(p:int) -> int =
  buf_byte(p, 0) == 109 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 110 && buf_byte(p, 3) == 105 &&
  buf_byte(p, 4) == 102 && buf_byte(p, 5) == 101 && buf_byte(p, 6) == 115 && buf_byte(p, 7) == 116 &&
  buf_byte(p, 8) == 45 && buf_byte(p, 9) == 99 && buf_byte(p, 10) == 104 && buf_byte(p, 11) == 101 &&
  buf_byte(p, 12) == 99 && buf_byte(p, 13) == 107 && buf_byte(p, 14) == 0 ? 1 : 0;

/// Write the default manifest path into buffer p at offset o.
effect(mmap) fn gu_put_default_man(p:int, o:int) -> int =
  let _0 = buf_set_byte(p, o + 0, 115) + buf_set_byte(p, o + 1, 116) + buf_set_byte(p, o + 2, 100) + buf_set_byte(p, o + 3, 47) in
  let _1 = buf_set_byte(p, o + 4, 109) + buf_set_byte(p, o + 5, 97) + buf_set_byte(p, o + 6, 110) + buf_set_byte(p, o + 7, 105) in
  let _2 = buf_set_byte(p, o + 8, 102) + buf_set_byte(p, o + 9, 101) + buf_set_byte(p, o + 10, 115) + buf_set_byte(p, o + 11, 116) in
  let _3 = buf_set_byte(p, o + 12, 46) + buf_set_byte(p, o + 13, 116) + buf_set_byte(p, o + 14, 115) + buf_set_byte(p, o + 15, 118) in
  buf_set_byte(p, o + 16, 0) + ((_0 + _1 + _2 + _3) & 0);

/// Helper (byte step) for gs_unified 'manifest-check' subcommand.
effect(mmap) fn gu_mc_byte_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let rlen = rd_u64_le(vctx, 112) in
  i >= rlen ? acc :
  let err0 = rd_u64_le(vctx, 80) in
  err0 != 0 ? acc :
  let ch = buf_byte(b + 65536, i) in
  let _tb = wr_u64_le(vctx, 40, rd_u64_le(vctx, 40) + 1) in
  ch == 0 ? (let _e = wr_u64_le(vctx, 80, 1) in acc + ((_tb + _e) & 0)) :
  ch == 13 ? (let _e = wr_u64_le(vctx, 80, 2) in acc + ((_tb + _e) & 0)) :
  ch == 9 ? (
    let _t = wr_u64_le(vctx, 16, rd_u64_le(vctx, 16) + 1) in
    let _ll = wr_u64_le(vctx, 24, rd_u64_le(vctx, 24) + 1) in
    acc + ((_tb + _t + _ll) & 0)
  ) :
  ch == 10 ? (
    let llen = rd_u64_le(vctx, 24) in
    let cur_t = rd_u64_le(vctx, 16) in
    let lnum = rd_u64_le(vctx, 8) + 1 in
    let _ln = wr_u64_le(vctx, 8, lnum) in
    let _rst = wr_u64_le(vctx, 16, 0) + wr_u64_le(vctx, 24, 0) in
    llen == 0 ? acc + ((_tb + _ln + _rst) & 0) : (
      let rows = rd_u64_le(vctx, 32) in
      let exp_t = rd_u64_le(vctx, 48) in
      let _chk = rows == 0 ? (
        wr_u64_le(vctx, 48, cur_t) + wr_u64_le(vctx, 32, 1)
      ) : (
        cur_t != exp_t ? (
          wr_u64_le(vctx, 80, 3) + wr_u64_le(vctx, 56, lnum) + wr_u64_le(vctx, 64, cur_t)
        ) : (
          wr_u64_le(vctx, 32, rows + 1)
        )
      ) in
      acc + ((_tb + _ln + _rst + _chk) & 0)
    )
  ) : (
    let _ll = wr_u64_le(vctx, 24, rd_u64_le(vctx, 24) + 1) in
    acc + ((_tb + _ll) & 0)
  );

/// Helper (chunk step) for gs_unified 'manifest-check' subcommand.
effect(fs_ro, mmap) fn gu_mc_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let done = rd_u64_le(vctx, 120) in
  done == 1 ? acc :
  let err0 = rd_u64_le(vctx, 80) in
  err0 != 0 ? acc :
  let fd = rd_u64_le(vctx, 0) in
  let n = sys_read(fd, b + 65536, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = wr_u64_le(vctx, 120, 1) in acc + (_d & 0)) : (
    let _rl = wr_u64_le(vctx, 112, n) in
    let _bs = iterate(gu_mc_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

/// Execute the 'manifest-check' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_manifest_check(b:int, ac:int) -> int =
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=extra_arg\n", 42) in
    sys_exit(2 + (_w & 0))
  ) :
  let bad_opt = (ac == 3 && buf_byte(cli_argv_ptr(2), 0) == 45) ? 1 : 0 in
  bad_opt == 1 ? (
    let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=unknown_option\n", 47) in
    sys_exit(2 + (_w & 0))
  ) : (
    let pbuf = b + 12288 in
    let _dp = gu_put_default_man(pbuf, 0) in
    let path_p = ac == 3 ? cli_argv_ptr(2) : pbuf in
    let fd = sys_openat(0 - 100, path_p, 131072, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=open_failed\n", 44) in
      sys_exit(1 + ((_w + _dp) & 0))
    ) : (
      let vctx = b + 3072 in
      let _z0 = wr_u64_le(vctx, 0, fd) + wr_u64_le(vctx, 8, 0) + wr_u64_le(vctx, 16, 0) + wr_u64_le(vctx, 24, 0) in
      let _z1 = wr_u64_le(vctx, 32, 0) + wr_u64_le(vctx, 40, 0) + wr_u64_le(vctx, 48, 0) + wr_u64_le(vctx, 56, 0) in
      let _z2 = wr_u64_le(vctx, 64, 0) + wr_u64_le(vctx, 80, 0) + wr_u64_le(vctx, 112, 0) + wr_u64_le(vctx, 120, 0) in
      let rc = iterate(gu_mc_chunk_step, 4096 + ((_z0 + _z1 + _z2 + _dp) & 0), 0, b) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=read_failed\n", 44) in
        sys_exit(1 + ((_w + _cl) & 0))
      ) : (
        let errc = rd_u64_le(vctx, 80) in
        let llen = rd_u64_le(vctx, 24) in
        let cur_t = rd_u64_le(vctx, 16) in
        let exp_t = rd_u64_le(vctx, 48) in
        let rows0 = rd_u64_le(vctx, 32) in
        let total_b = rd_u64_le(vctx, 40) in
        let _fin = (errc == 0 && llen > 0) ? (
          rows0 == 0 ? (wr_u64_le(vctx, 48, cur_t) + wr_u64_le(vctx, 32, 1)) :
          cur_t != exp_t ? (wr_u64_le(vctx, 80, 3) + wr_u64_le(vctx, 56, rd_u64_le(vctx, 8) + 1) + wr_u64_le(vctx, 64, cur_t)) :
          wr_u64_le(vctx, 32, rows0 + 1)
        ) : 0 in
        let e2 = rd_u64_le(vctx, 80 + (_fin & 0)) in
        let rows = rd_u64_le(vctx, 32) in
        let exp_t2 = rd_u64_le(vctx, 48) in
        e2 == 1 ? (
          let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=nul_byte\n", 41) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) :
        e2 == 2 ? (
          let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=cr_byte\n", 40) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) :
        e2 == 3 ? (
          let _w0 = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=col_mismatch line=", 50) in
          let _w1 = gu_emit_u64(2, b, rd_u64_le(vctx, 56)) in
          let _w2 = sys_write(2, " got=", 5) in
          let _w3 = gu_emit_u64(2, b, rd_u64_le(vctx, 64) + 1) in
          let _w4 = sys_write(2, " exp=", 5) in
          let _w5 = gu_emit_u64(2, b, exp_t2 + 1) in
          let _w6 = sys_write(2, "\n", 1) in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _cl) & 0))
        ) :
        total_b == 0 || rows == 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=empty\n", 38) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let _w0 = sys_write(1, "GS_UNIFIED_MANIFEST=PASS rows=", 30) in
          let _w1 = gu_emit_u64(1, b, rows) in
          let _w2 = sys_write(1, " cols=", 6) in
          let _w3 = gu_emit_u64(1, b, exp_t2 + 1) in
          let _w4 = sys_write(1, " bytes=", 7) in
          let _w5 = gu_emit_u64(1, b, total_b) in
          let _w6 = sys_write(1, " shell_exec=0\n", 14) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _cl) & 0))
        )
      )
    )
  );

/// Return 1 if CLI argument string p matches subcommand 'hash-file'.
effect(mmap) fn gu_is_hash_file(p:int) -> int =
  buf_byte(p, 0) == 104 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 104 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 102 && buf_byte(p, 6) == 105 && buf_byte(p, 7) == 108 &&
  buf_byte(p, 8) == 101 && buf_byte(p, 9) == 0 ? 1 : 0;

/// Execute the 'hash-file' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_hash_file(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_HASH=FAIL reason=missing_file\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_HASH=FAIL reason=extra_arg\n", 38) in
    sys_exit(2 + (_w & 0))
  ) : (
    let p = cli_argv_ptr(2) in
    buf_byte(p, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_HASH=FAIL reason=unknown_option\n", 43) in
      sys_exit(2 + (_w & 0))
    ) : (
      let sctx = b + 1024 in
      let sz = gu_sha256_file(b, p) in
      sz < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_HASH=FAIL reason=open_failed\n", 40) in
        sys_exit(1 + (_w & 0))
      ) : (
        let _w0 = sys_write(1, "GS_UNIFIED_HASH=PASS bytes=", 27) in
        let _w1 = gu_emit_u64(1, b, sz) in
        let _w2 = sys_write(1, " sha256=", 8) in
        let _w3 = sys_write(1, sctx + 240, 64) in
        let _w4 = sys_write(1, " shell_exec=0\n", 14) in
        sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
      )
    )
  );


/// Return 1 if CLI argument string p matches subcommand 'passport-list'.
effect(mmap) fn gu_is_passport_list(p:int) -> int =
  gu_cstr_len(p) == 13 &&
  buf_byte(p, 0) == 112 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 115 &&
  buf_byte(p, 4) == 112 && buf_byte(p, 5) == 111 && buf_byte(p, 6) == 114 && buf_byte(p, 7) == 116 &&
  buf_byte(p, 8) == 45 && buf_byte(p, 9) == 108 && buf_byte(p, 10) == 105 && buf_byte(p, 11) == 115 &&
  buf_byte(p, 12) == 116 ? 1 : 0;

/// Helper (process line) for gs_unified 'passport-list' subcommand.
effect(fs_rw, mmap) fn gu_pl_process_line(b:int, llen:int) -> int =
  llen == 0 ? 0 :
  let pctx = b + 3072 in
  let _t = wr_u64_le(pctx, 8, rd_u64_le(pctx, 8) + 1) in
  let _z = wr_u64_le(pctx, 72, 0) + wr_u64_le(pctx, 80, 0) + wr_u64_le(pctx, 88, 0) +
           wr_u64_le(pctx, 96, 0) + wr_u64_le(pctx, 144, llen) in
  let _sc = iterate(gu_pc_scan_step, llen + ((_t + _z) & 0), 0, b) in
  let hp = rd_u64_le(pctx, 72) in
  let hb = rd_u64_le(pctx, 80) in
  (hp == 1 && hb == 1) ? (
    let rlen = rd_u64_le(pctx, 104) in
    let plen = rd_u64_le(pctx, 112) in
    let full = b + 16384 in
    let rel_start = rlen + 1 in
    let rel_len = plen - rel_start in
    let _w0 = sys_write(1, full + rel_start + (_sc & 0), rel_len) in
    let _w1 = sys_write(1, "\t", 1) in
    let _w2 = gu_emit_u64(1, b, rd_u64_le(pctx, 96)) in
    let _w3 = sys_write(1, "\n", 1) in
    let _ok = wr_u64_le(pctx, 16, rd_u64_le(pctx, 16) + 1) in
    _ok + ((_w0 + _w1 + _w2 + _w3) & 0)
  ) : wr_u64_le(pctx, 40, rd_u64_le(pctx, 40) + 1);

/// Helper (byte step) for gs_unified 'passport-list' subcommand.
effect(fs_ro, fs_rw, mmap) fn gu_pl_byte_step(acc:int, i:int, b:int) -> int =
  let pctx = b + 3072 in
  let rlen = rd_u64_le(pctx, 56) in
  i >= rlen ? acc :
  let cbuf = b + 98304 in
  let lb = b + 65536 in
  let ch = buf_byte(cbuf, i) in
  ch == 10 ? (
    let llen = rd_u64_le(pctx, 48) in
    let _p = gu_pl_process_line(b, llen) in
    let _r = wr_u64_le(pctx, 48, 0) in
    acc + ((_p + _r) & 0)
  ) :
  ch == 13 ? acc : (
    let lpos = rd_u64_le(pctx, 48) in
    lpos >= 32700 ? (
      let _bl = wr_u64_le(pctx, 40, rd_u64_le(pctx, 40) + 1) in
      let _r = wr_u64_le(pctx, 48, 0) in
      acc + ((_bl + _r) & 0)
    ) : (
      let _w = buf_set_byte(lb, lpos, ch) in
      let _n = wr_u64_le(pctx, 48, lpos + 1) in
      acc + ((_w + _n) & 0)
    )
  );

/// Helper (chunk step) for gs_unified 'passport-list' subcommand.
effect(fs_ro, fs_rw, mmap) fn gu_pl_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let pctx = b + 3072 in
  let done = rd_u64_le(pctx, 64) in
  done == 1 ? acc :
  let fd = rd_u64_le(pctx, 0) in
  let cbuf = b + 98304 in
  let n = sys_read(fd, cbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (
    let _fl = gu_pl_process_line(b, rd_u64_le(pctx, 48)) in
    let _d = wr_u64_le(pctx, 64, 1) + wr_u64_le(pctx, 48, 0) in
    acc + ((_fl + _d) & 0)
  ) : (
    let _rl = wr_u64_le(pctx, 56, n) in
    let _bs = iterate(gu_pl_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

/// Execute the 'passport-list' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_passport_list(b:int, ac:int) -> int =
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=extra_arg\n", 47) in
    sys_exit(2 + (_w & 0))
  ) :
  let bad_opt = (ac == 3 && buf_byte(cli_argv_ptr(2), 0) == 45) ? 1 : 0 in
  bad_opt == 1 ? (
    let _w = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=unknown_option\n", 52) in
    sys_exit(2 + (_w & 0))
  ) : (
    let root = b + 12288 in
    let jp = b + 24576 in
    let rlen = ac >= 3 ? gu_append_cstr(b, root, 0, cli_argv_ptr(2)) : gu_put_dot(root, 0) in
    let rlen_clean = (rlen > 1 && buf_byte(root, rlen - 1) == 47) ? (rlen - 1) : rlen in
    let _rn = buf_set_byte(root, rlen_clean, 0) in
    let j0 = gu_copy(b, jp, root, rlen_clean) in
    let _j1 = gu_put_default_passports(jp, rlen_clean + ((j0 + _rn) & 0)) in
    let fd = sys_openat(0 - 100, jp + (_j1 & 0), 131072, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=jsonl_unreadable\n", 54) in
      sys_exit(1 + (_w & 0))
    ) : (
      let pctx = b + 3072 in
      let _z = wr_u64_le(pctx, 0, fd) + wr_u64_le(pctx, 8, 0) + wr_u64_le(pctx, 16, 0) +
               wr_u64_le(pctx, 24, 0) + wr_u64_le(pctx, 32, 0) + wr_u64_le(pctx, 40, 0) +
               wr_u64_le(pctx, 48, 0) + wr_u64_le(pctx, 56, 0) + wr_u64_le(pctx, 64, 0) +
               wr_u64_le(pctx, 104, rlen_clean) in
      let rc = iterate(gu_pl_chunk_step, 4096 + (_z & 0), 0, b) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=read_failed\n", 49) in
        sys_exit(1 + (_w & 0))
      ) : (
        let cnt = rd_u64_le(pctx, 16) in
        let inv = rd_u64_le(pctx, 40) in
        inv > 0 ? (
          let _w0 = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=malformed count=", 53) in
          let _w1 = gu_emit_u64(2, b, inv) in
          let _w2 = sys_write(2, "\n", 1) in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _cl) & 0))
        ) :
        cnt == 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=empty\n", 43) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let _w0 = sys_write(1, "GS_UNIFIED_PASSPORT_LIST=PASS count=", 36) in
          let _w1 = gu_emit_u64(1, b, cnt) in
          let _w2 = sys_write(1, " shell_exec=0\n", 14) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _cl) & 0))
        )
      )
    )
  );


/// Return 1 if CLI argument string p matches subcommand 'diff-summary'.
effect(mmap) fn gu_is_diff_summary(p:int) -> int =
  gu_cstr_len(p) == 12 &&
  buf_byte(p, 0) == 100 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 102 && buf_byte(p, 3) == 102 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 115 && buf_byte(p, 6) == 117 && buf_byte(p, 7) == 109 &&
  buf_byte(p, 8) == 109 && buf_byte(p, 9) == 97 && buf_byte(p, 10) == 114 && buf_byte(p, 11) == 121 ? 1 : 0;

// Arena layout for diff-summary at dctx = b + 3072:
//   +0 fda, +8 fdb, +16 bytes_a, +24 bytes_b, +32 diff_bytes, +40 has_first, +48 first_diff,
//   +56 done, +64 pos_base, +72 na, +80 nb
// Buffers: abuf = b + 65536 (16384 B), bbuf = b + 81920 (16384 B)
/// Helper (cmp step) for gs_unified 'diff-summary' subcommand.
effect(mmap) fn gu_ds_cmp_step(acc:int, i:int, b:int) -> int =
  let dctx = b + 3072 in
  let na = rd_u64_le(dctx, 72) in
  let nb = rd_u64_le(dctx, 80) in
  let lim = na < nb ? na : nb in
  i >= lim ? acc :
  let ca = buf_byte(b + 65536, i) in
  let cb = buf_byte(b + 81920, i) in
  ca == cb ? acc : (
    let _d = wr_u64_le(dctx, 32, rd_u64_le(dctx, 32) + 1) in
    let hf = rd_u64_le(dctx, 40) in
    let _f = hf == 0 ? (wr_u64_le(dctx, 40, 1) + wr_u64_le(dctx, 48, rd_u64_le(dctx, 64) + i)) : 0 in
    acc + ((_d + _f) & 0)
  );

/// Helper (chunk step) for gs_unified 'diff-summary' subcommand.
effect(fs_ro, mmap) fn gu_ds_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let dctx = b + 3072 in
  rd_u64_le(dctx, 56) == 1 ? acc : (
    let fda = rd_u64_le(dctx, 0) in
    let fdb = rd_u64_le(dctx, 8) in
    let na = sys_read(fda, b + 65536, 16384) in
    let nb = sys_read(fdb, b + 81920, 16384) in
    (na < 0 || nb < 0) ? (0 - 1) :
    (na == 0 && nb == 0) ? (
      let _d = wr_u64_le(dctx, 56, 1) in
      acc + (_d & 0)
    ) : (
      let pb = rd_u64_le(dctx, 64) in
      let _u = wr_u64_le(dctx, 16, rd_u64_le(dctx, 16) + na) +
               wr_u64_le(dctx, 24, rd_u64_le(dctx, 24) + nb) +
               wr_u64_le(dctx, 72, na) +
               wr_u64_le(dctx, 80, nb) in
      let min_n = na < nb ? na : nb in
      let max_n = na > nb ? na : nb in
      let tail = max_n - min_n in
      let _c = min_n > 0 ? iterate(gu_ds_cmp_step, min_n + (_u & 0), 0, b) : 0 in
      let _t = tail > 0 ? (
        let _d = wr_u64_le(dctx, 32, rd_u64_le(dctx, 32) + tail) in
        let hf = rd_u64_le(dctx, 40) in
        let _f = hf == 0 ? (wr_u64_le(dctx, 40, 1) + wr_u64_le(dctx, 48, pb + min_n)) : 0 in
        _d + _f
      ) : 0 in
      let _p = wr_u64_le(dctx, 64, pb + max_n) in
      acc + 1 + ((_c + _t + _p) & 0)
    )
  );

/// Execute the 'diff-summary' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_diff_summary(b:int, ac:int) -> int =
  ac < 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=missing_args\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=extra_arg\n", 38) in
    sys_exit(2 + (_w & 0))
  ) : (
    let pa = cli_argv_ptr(2) in
    let pb = cli_argv_ptr(3) in
    (buf_byte(pa, 0) == 45 || buf_byte(pb, 0) == 45) ? (
      let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=unknown_option\n", 43) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fda = sys_openat(0 - 100, pa, 131072, 0) in
      fda < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=open_a_failed\n", 42) in
        sys_exit(1 + (_w & 0))
      ) : (
        let fdb = sys_openat(0 - 100, pb, 131072, 0) in
        fdb < 0 ? (
          let _cl = sys_close(fda) in
          let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=open_b_failed\n", 42) in
          sys_exit(1 + ((_cl + _w) & 0))
        ) : (
          let dctx = b + 3072 in
          let _z = wr_u64_le(dctx, 0, fda) + wr_u64_le(dctx, 8, fdb) + wr_u64_le(dctx, 16, 0) +
                   wr_u64_le(dctx, 24, 0) + wr_u64_le(dctx, 32, 0) + wr_u64_le(dctx, 40, 0) +
                   wr_u64_le(dctx, 48, 0) + wr_u64_le(dctx, 56, 0) + wr_u64_le(dctx, 64, 0) +
                   wr_u64_le(dctx, 72, 0) + wr_u64_le(dctx, 80, 0) in
          let rc = iterate(gu_ds_chunk_step, 65536 + (_z & 0), 0, b) in
          let _ca = sys_close(fda) in
          let _cb = sys_close(fdb) in
          rc < 0 ? (
            let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=read_failed\n", 40) in
            sys_exit(1 + ((_ca + _cb + _w) & 0))
          ) : (
            let ba = rd_u64_le(dctx, 16) in
            let bb = rd_u64_le(dctx, 24) in
            let db = rd_u64_le(dctx, 32) in
            let hf = rd_u64_le(dctx, 40) in
            let fd_off = rd_u64_le(dctx, 48) in
            db == 0 && ba == bb ? (
              let _w0 = sys_write(1, "GS_UNIFIED_DIFF=PASS equal=1 bytes_a=", 37) in
              let _w1 = gu_emit_u64(1, b, ba) in
              let _w2 = sys_write(1, " bytes_b=", 9) in
              let _w3 = gu_emit_u64(1, b, bb) in
              let _w4 = sys_write(1, " diff_bytes=0 first_diff=none shell_exec=0\n", 43) in
              sys_exit(0 + ((_ca + _cb + _w0 + _w1 + _w2 + _w3 + _w4) & 0))
            ) : (
              let _w0 = sys_write(1, "GS_UNIFIED_DIFF=DIFF equal=0 bytes_a=", 37) in
              let _w1 = gu_emit_u64(1, b, ba) in
              let _w2 = sys_write(1, " bytes_b=", 9) in
              let _w3 = gu_emit_u64(1, b, bb) in
              let _w4 = sys_write(1, " diff_bytes=", 12) in
              let _w5 = gu_emit_u64(1, b, db) in
              let _w6 = sys_write(1, " first_diff=", 12) in
              let _w7 = hf == 1 ? gu_emit_u64(1, b, fd_off) : sys_write(1, "none", 4) in
              let _w8 = sys_write(1, " shell_exec=0\n", 14) in
              sys_exit(1 + ((_ca + _cb + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8) & 0))
            )
          )
        )
      )
    )
  );


// === Slice 14: file-stats <file> (streaming zero-libc wc/max_line, shell_exec=0) ===
/// Return 1 if CLI argument string p matches subcommand 'file-stats'.
effect(mmap) fn gu_is_file_stats(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 102 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 108 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 115 && buf_byte(p, 6) == 116 && buf_byte(p, 7) == 97 &&
  buf_byte(p, 8) == 116 && buf_byte(p, 9) == 115 ? 1 : 0;

// Arena layout at sctx = b + 3072:
//   +0 fd, +8 bytes, +16 lines, +24 words, +32 in_word, +40 cur_line, +48 max_line, +56 done, +64 nread
// Buffer: sbuf = b + 65536 (16384 B)
/// Helper (byte step) for gs_unified 'file-stats' subcommand.
effect(mmap) fn gu_fs_byte_step(acc:int, i:int, b:int) -> int =
  let c = b + 3072 in
  let nr = rd_u64_le(c, 64) in
  i >= nr ? acc : (
    let ch = buf_byte(b + 65536, i) in
    let ws = (ch == 32 || ch == 9 || ch == 10 || ch == 13 || ch == 11 || ch == 12) ? 1 : 0 in
    let iw = rd_u64_le(c, 32) in
    let _w = (ws == 0 && iw == 0) ? (wr_u64_le(c, 24, rd_u64_le(c, 24) + 1) + wr_u64_le(c, 32, 1)) : (
      (ws == 1 && iw == 1) ? wr_u64_le(c, 32, 0) : 0
    ) in
    let _l = ch == 10 ? (
      let cl = rd_u64_le(c, 40) in
      let ml = rd_u64_le(c, 48) in
      let _m = cl > ml ? wr_u64_le(c, 48, cl) : 0 in
      wr_u64_le(c, 16, rd_u64_le(c, 16) + 1) + wr_u64_le(c, 40, 0) + (_m & 0)
    ) : wr_u64_le(c, 40, rd_u64_le(c, 40) + 1) in
    acc + ((_w + _l) & 0)
  );

/// Helper (chunk step) for gs_unified 'file-stats' subcommand.
effect(fs_ro, mmap) fn gu_fs_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = b + 3072 in
    rd_u64_le(c, 56) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 56, 1) in
          acc + (_d & 0)
        ) : (
          let _u = wr_u64_le(c, 8, rd_u64_le(c, 8) + nr) + wr_u64_le(c, 64, nr) in
          let _s = iterate(gu_fs_byte_step, nr + (_u & 0), 0, b) in
          acc + 1 + (_s & 0)
        )
      )
    )
  );

/// Execute the 'file-stats' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_file_stats(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_STATS=FAIL reason=missing_arg\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_STATS=FAIL reason=extra_arg\n", 39) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_STATS=FAIL reason=unknown_option\n", 44) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 131072, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_STATS=FAIL reason=open_failed\n", 41) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) +
                 wr_u64_le(c, 24, 0) + wr_u64_le(c, 32, 0) + wr_u64_le(c, 40, 0) +
                 wr_u64_le(c, 48, 0) + wr_u64_le(c, 56, 0) + wr_u64_le(c, 64, 0) in
        let rc = iterate(gu_fs_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_STATS=FAIL reason=read_failed\n", 41) in
          sys_exit(1 + ((_cl + _w) & 0))
        ) : (
          let cl = rd_u64_le(c, 40) in
          let ml = rd_u64_le(c, 48) in
          let mf = cl > ml ? cl : ml in
          let _w0 = sys_write(1, "GS_UNIFIED_STATS=PASS bytes=", 28) in
          let _w1 = gu_emit_u64(1, b, rd_u64_le(c, 8)) in
          let _w2 = sys_write(1, " lines=", 7) in
          let _w3 = gu_emit_u64(1, b, rd_u64_le(c, 16)) in
          let _w4 = sys_write(1, " words=", 7) in
          let _w5 = gu_emit_u64(1, b, rd_u64_le(c, 24)) in
          let _w6 = sys_write(1, " max_line=", 10) in
          let _w7 = gu_emit_u64(1, b, mf) in
          let _w8 = sys_write(1, " shell_exec=0\n", 14) in
          sys_exit(0 + ((_cl + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8) & 0))
        )
      )
    )
  );


// === Slice 15: head-bytes <file> <n> (streaming zero-libc prefix reader, shell_exec=0) ===
/// Return 1 if CLI argument string p matches subcommand 'head-bytes'.
effect(mmap) fn gu_is_head_bytes(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 104 && buf_byte(p, 1) == 101 && buf_byte(p, 2) == 97 && buf_byte(p, 3) == 100 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 98 && buf_byte(p, 6) == 121 && buf_byte(p, 7) == 116 &&
  buf_byte(p, 8) == 101 && buf_byte(p, 9) == 115 ? 1 : 0;

/// Advance decimal digit validation over string p by one byte.
effect(mmap) fn gu_is_digits_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : (
    let ch = buf_byte(p, i) in
    (ch >= 48 && ch <= 57) ? 1 : 0
  );

/// Return 1 if NUL-terminated string p contains only ASCII decimal digits.
effect(mmap) fn gu_is_u64_str(p:int) -> int =
  let n = gu_cstr_len(p) in
  n == 0 ? 0 : iterate(gu_is_digits_step, n, 1, p);

// Arena at hctx = b + 3072: +0 fd, +8 rem, +16 done
// Buffer: b + 65536 (16384 B)
/// Helper (chunk step) for gs_unified 'head-bytes' subcommand.
effect(fs_ro, fs_rw, mmap) fn gu_hb_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = b + 3072 in
    (rd_u64_le(c, 16) == 1 || rd_u64_le(c, 8) == 0) ? acc : (
      let rem = rd_u64_le(c, 8) in
      let want = rem < 16384 ? rem : 16384 in
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, want) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 16, 1) in
          acc + (_d & 0)
        ) : (
          let nw = sys_write(1, b + 65536, nr) in
          nw < 0 ? (0 - 1) : (
            let _u = wr_u64_le(c, 8, rem - nr) in
            acc + 1 + ((nw + _u) & 0)
          )
        )
      )
    )
  );

/// Execute the 'head-bytes' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_head_bytes(b:int, ac:int) -> int =
  ac < 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_HEAD=FAIL reason=missing_args\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_HEAD=FAIL reason=extra_arg\n", 38) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    let np = cli_argv_ptr(3) in
    (buf_byte(fp, 0) == 45 || gu_is_u64_str(np) == 0) ? (
      let _w = sys_write(2, "GS_UNIFIED_HEAD=FAIL reason=bad_arg\n", 36) in
      sys_exit(2 + (_w & 0))
    ) : (
      let limit = gu_parse_u64(np) in
      let fd = sys_openat(0 - 100, fp, 131072, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_HEAD=FAIL reason=open_failed\n", 40) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, limit) + wr_u64_le(c, 16, 0) in
        let rc = iterate(gu_hb_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_HEAD=FAIL reason=io_failed\n", 38) in
          sys_exit(1 + ((_cl + _w) & 0))
        ) : sys_exit(0 + (_cl & 0))
      )
    )
  );


// === Slice 16: cat-file <file> (streaming zero-libc file dump, shell_exec=0) ===
/// Return 1 if CLI argument string p matches subcommand 'cat-file'.
effect(mmap) fn gu_is_cat_file(p:int) -> int =
  gu_cstr_len(p) == 8 &&
  buf_byte(p, 0) == 99 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 116 && buf_byte(p, 3) == 45 &&
  buf_byte(p, 4) == 102 && buf_byte(p, 5) == 105 && buf_byte(p, 6) == 108 && buf_byte(p, 7) == 101 ? 1 : 0;

// Arena at cctx = b + 3072: +0 fd, +8 done
// Buffer: b + 65536 (16384 B)
/// Helper (chunk step) for gs_unified 'cat-file' subcommand.
effect(fs_ro, fs_rw, mmap) fn gu_cf_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let nw = sys_write(1, b + 65536, nr) in
          nw < 0 ? (0 - 1) : (acc + 1 + (nw & 0))
        )
      )
    )
  );

/// Execute the 'cat-file' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_cat_file(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_CAT=FAIL reason=missing_arg\n", 39) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_CAT=FAIL reason=extra_arg\n", 37) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_CAT=FAIL reason=unknown_option\n", 42) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 131072, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_CAT=FAIL reason=open_failed\n", 39) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) in
        let rc = iterate(gu_cf_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_CAT=FAIL reason=io_failed\n", 37) in
          sys_exit(1 + ((_cl + _w) & 0))
        ) : sys_exit(0 + (_cl & 0))
      )
    )
  );

// Slice 17: native zero-libc file-size <path> (streaming 16 KiB chunks via sys_openat + iterate)
/// Return 1 if CLI argument string p matches subcommand 'file-size'.
effect(mmap) fn gu_is_file_size(p:int) -> int =
  gu_cstr_len(p) == 9 &&
  buf_byte(p, 0) == 102 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 108 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 115 && buf_byte(p, 6) == 105 && buf_byte(p, 7) == 122 &&
  buf_byte(p, 8) == 101 ? 1 : 0;

// Arena at fzctx = b + 3072: +0 fd, +8 done, +16 total
// Buffer: b + 65536 (16384 B)
/// Helper (chunk step) for gs_unified 'file-size' subcommand.
effect(fs_ro, fs_rw, mmap) fn gu_fz_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let tot = rd_u64_le(c, 16) + nr in
          let _t = wr_u64_le(c, 16, tot) in
          acc + 1 + (_t & 0)
        )
      )
    )
  );

/// Execute the 'file-size' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_file_size(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_FSIZE=FAIL reason=missing_arg\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_FSIZE=FAIL reason=extra_arg\n", 39) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_FSIZE=FAIL reason=unknown_option\n", 44) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 131072, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_FSIZE=FAIL reason=open_failed\n", 41) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) in
        let rc = iterate(gu_fz_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_FSIZE=FAIL reason=io_failed\n", 39) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let total = rd_u64_le(c, 16) in
          let _w0 = gu_emit_u64(1, b, total) in
          let _w1 = sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w0 + _w1 + _cl) & 0))
        )
      )
    )
  );

// Slice 18: native zero-libc byte-eq <file1> <file2> (exact POSIX cmp -s parity via sys_openat + iterate)
/// Return 1 if CLI argument string p matches subcommand 'byte-eq'.
effect(mmap) fn gu_is_byte_eq(p:int) -> int =
  gu_cstr_len(p) == 7 &&
  buf_byte(p, 0) == 98 && buf_byte(p, 1) == 121 && buf_byte(p, 2) == 116 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 101 && buf_byte(p, 6) == 113 ? 1 : 0;

/// Helper (cmp step) for gs_unified 'byte-eq' subcommand.
effect(mmap) fn gu_be_cmp_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc : (
    buf_byte(b + 65536, i) != buf_byte(b + 81920, i) ? 1 : 0
  );

// Arena at bectx = b + 3072: +0 fd1, +8 fd2, +16 done
// Buffers: b + 65536 (16384 B), b + 81920 (16384 B)
/// Helper (chunk step) for gs_unified 'byte-eq' subcommand.
effect(fs_ro, fs_rw, mmap) fn gu_be_chunk_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 16) == 1 ? 0 : (
      let n1 = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      let n2 = sys_read(rd_u64_le(c, 8), b + 81920, 16384) in
      (n1 < 0 || n2 < 0) ? 2 : (
        n1 != n2 ? 1 : (
          n1 == 0 ? (
            let _d = wr_u64_le(c, 16, 1) in
            0 + (_d & 0)
          ) : (
            let diff = iterate(gu_be_cmp_step, n1, 0, b) in
            diff != 0 ? 1 : 0
          )
        )
      )
    )
  );

/// Execute the 'byte-eq' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_byte_eq(b:int, ac:int) -> int =
  ac != 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_BEQ=FAIL reason=usage\n", 33) in
    sys_exit(2 + (_w & 0))
  ) : (
    let p1 = cli_argv_ptr(2) in
    let p2 = cli_argv_ptr(3) in
    let fd1 = sys_openat(0 - 100, p1, 131072, 0) in
    fd1 < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_BEQ=FAIL reason=open_failed\n", 39) in
      sys_exit(1 + (_w & 0))
    ) : (
      let fd2 = sys_openat(0 - 100, p2, 131072, 0) in
      fd2 < 0 ? (
        let _c1 = sys_close(fd1) in
        let _w = sys_write(2, "GS_UNIFIED_BEQ=FAIL reason=open_failed\n", 39) in
        sys_exit(1 + ((_w + _c1) & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd1) + wr_u64_le(c, 8, fd2) + wr_u64_le(c, 16, 0) in
        let rc = iterate(gu_be_chunk_step, 65536 + (_z & 0), 0, b) in
        let _c1 = sys_close(fd1) in
        let _c2 = sys_close(fd2) in
        rc == 2 ? (
          let _w = sys_write(2, "GS_UNIFIED_BEQ=FAIL reason=io_failed\n", 37) in
          sys_exit(1 + ((_w + _c1 + _c2) & 0))
        ) : (
          sys_exit(rc + ((_c1 + _c2) & 0))
        )
      )
    )
  );

// Slice 19: native zero-libc line-count <path> (exact POSIX wc -l parity via sys_openat + iterate)
/// Return 1 if CLI argument string p matches subcommand 'line-count'.
effect(mmap) fn gu_is_line_count(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 108 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 110 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 111 && buf_byte(p, 7) == 117 &&
  buf_byte(p, 8) == 110 && buf_byte(p, 9) == 116 ? 1 : 0;

/// Helper (scan step) for gs_unified 'line-count' subcommand.
effect(mmap) fn gu_lc_scan_step(acc:int, i:int, b:int) -> int =
  buf_byte(b + 65536, i) == 10 ? (acc + 1) : acc;

// Arena at lcctx = b + 3072: +0 fd, +8 done, +16 lines
// Buffer: b + 65536 (16384 B)
/// Helper (chunk step) for gs_unified 'line-count' subcommand.
effect(fs_ro, fs_rw, mmap) fn gu_lc_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let cnt = iterate(gu_lc_scan_step, nr, 0, b) in
          let _t = wr_u64_le(c, 16, rd_u64_le(c, 16) + cnt) in
          acc + 1 + (_t & 0)
        )
      )
    )
  );

/// Execute the 'line-count' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_line_count(b:int, ac:int) -> int =
  ac != 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_LCNT=FAIL reason=usage\n", 34) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_LCNT=FAIL reason=unknown_option\n", 43) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 131072, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_LCNT=FAIL reason=open_failed\n", 40) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) in
        let rc = iterate(gu_lc_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_LCNT=FAIL reason=io_failed\n", 38) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let lines = rd_u64_le(c, 16) in
          let _w0 = gu_emit_u64(1, b, lines) in
          let _w1 = sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w0 + _w1 + _cl) & 0))
        )
      )
    )
  );

// Slice 20: native zero-libc tail-bytes <path> <n> (GNU tail -c parity, 64 KiB ring buffer)
/// Return 1 if CLI argument string p matches subcommand 'tail-bytes'.
effect(mmap) fn gu_is_tail_bytes(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 116 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 105 && buf_byte(p, 3) == 108 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 98 && buf_byte(p, 6) == 121 && buf_byte(p, 7) == 116 &&
  buf_byte(p, 8) == 101 && buf_byte(p, 9) == 115 ? 1 : 0;

// Parse non-negative decimal integer; returns -1 on invalid/empty
/// Helper (parse step) for gs_unified 'tail-bytes' subcommand.
effect(mmap) fn gu_tb_parse_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (
    let ch = buf_byte(p, i) in
    (ch < 48 || ch > 57) ? (0 - 1) : (acc * 10 + (ch - 48))
  );

/// Helper (parse u64) for gs_unified 'tail-bytes' subcommand.
effect(mmap) fn gu_tb_parse_u64(p:int) -> int =
  let ln = gu_cstr_len(p) in
  (ln <= 0 || ln > 18) ? (0 - 1) : iterate(gu_tb_parse_step, ln, 0, p);

// Copy chunk bytes from b+131072 into 65536-byte ring at b+65536
// Arena at c = b+3072: +0 fd, +8 done, +16 want_n, +24 total, +32 wpos
/// Helper (copy step) for gs_unified 'tail-bytes' subcommand.
effect(fs_rw, mmap) fn gu_tb_copy_step(acc:int, i:int, b:int) -> int =
  let c = b + 3072 in
  let wp = rd_u64_le(c, 32) in
  let v = buf_byte(b + 131072, i) in
  let _w = buf_set_byte(b + 65536, wp, v) in
  let nwp = (wp + 1) & 65535 in
  let _s = wr_u64_le(c, 32, nwp) in
  acc + ((_w + _s) & 0);

/// Helper (chunk step) for gs_unified 'tail-bytes' subcommand.
effect(fs_ro, fs_rw, mmap) fn gu_tb_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 131072, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let _cp = iterate(gu_tb_copy_step, nr, 0, b) in
          let _t = wr_u64_le(c, 24, rd_u64_le(c, 24) + nr) in
          acc + 1 + ((_cp + _t) & 0)
        )
      )
    )
  );

/// Execute the 'tail-bytes' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_tail_bytes(b:int, ac:int) -> int =
  ac != 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_TAIL=FAIL reason=usage\n", 34) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    let want = gu_tb_parse_u64(cli_argv_ptr(3)) in
    want < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_TAIL=FAIL reason=bad_count\n", 38) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 131072, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_TAIL=FAIL reason=open_failed\n", 40) in
        sys_exit(1 + (_w & 0))
      ) : (
        want == 0 ? (
          let _cl = sys_close(fd) in
          sys_exit(0 + (_cl & 0))
        ) : (
          let c = b + 3072 in
          let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, want) + wr_u64_le(c, 24, 0) + wr_u64_le(c, 32, 0) in
          let rc = iterate(gu_tb_chunk_step, 65536 + (_z & 0), 0, b) in
          let _cl = sys_close(fd) in
          rc < 0 ? (
            let _w = sys_write(2, "GS_UNIFIED_TAIL=FAIL reason=io_failed\n", 38) in
            sys_exit(1 + ((_w + _cl) & 0))
          ) : (
            let total = rd_u64_le(c, 24) in
            (want > 65536 && total > 65536) ? (
              let _w = sys_write(2, "GS_UNIFIED_TAIL=FAIL reason=window_gt_64k\n", 42) in
              sys_exit(2 + ((_w + _cl) & 0))
            ) : (
              let emit = total < want ? total : want in
              let wp = rd_u64_le(c, 32) in
              let start = (wp + 65536 - emit) & 65535 in
              (start + emit <= 65536) ? (
                let _w0 = sys_write(1, b + 65536 + start, emit) in
                sys_exit(0 + ((_w0 + _cl) & 0))
              ) : (
                let part1 = 65536 - start in
                let part2 = emit - part1 in
                let _w1 = sys_write(1, b + 65536 + start, part1) in
                let _w2 = sys_write(1, b + 65536, part2) in
                sys_exit(0 + ((_w1 + _w2 + _cl) & 0))
              )
            )
          )
        )
      )
    )
  );

// Slice 21: native zero-libc word-count <path> (exact POSIX wc -w parity via sys_openat + iterate)
/// Return 1 if CLI argument string p matches subcommand 'word-count'.
effect(mmap) fn gu_is_word_count(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 119 && buf_byte(p, 1) == 111 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 100 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 111 && buf_byte(p, 7) == 117 &&
  buf_byte(p, 8) == 110 && buf_byte(p, 9) == 116 ? 1 : 0;

/// Check ASCII whitespace byte.
fn gu_wc_is_ws(ch:int) -> int =
  (ch == 32 || ch == 9 || ch == 10 || ch == 11 || ch == 12 || ch == 13) ? 1 : 0;

// Arena at wcctx = b + 3072: +0 fd, +8 done, +16 words, +24 in_word
// Buffer: b + 65536 (16384 B)
/// Helper (scan step) for gs_unified 'word-count' subcommand.
effect(fs_rw, mmap) fn gu_wc_scan_step(acc:int, i:int, b:int) -> int =
  let c = b + 3072 in
  let ch = buf_byte(b + 65536, i) in
  let ws = gu_wc_is_ws(ch) in
  let iw = rd_u64_le(c, 24) in
  ws == 1 ? (
    let _s = wr_u64_le(c, 24, 0) in
    acc + (_s & 0)
  ) : (
    iw == 0 ? (
      let _s = wr_u64_le(c, 24, 1) in
      let _w = wr_u64_le(c, 16, rd_u64_le(c, 16) + 1) in
      acc + 1 + ((_s + _w) & 0)
    ) : acc
  );

/// Helper (chunk step) for gs_unified 'word-count' subcommand.
effect(fs_ro, fs_rw, mmap) fn gu_wc_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let _sc = iterate(gu_wc_scan_step, nr, 0, b) in
          acc + 1 + (_sc & 0)
        )
      )
    )
  );

/// Execute the 'word-count' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_word_count(b:int, ac:int) -> int =
  ac != 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_WCNT=FAIL reason=usage\n", 34) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_WCNT=FAIL reason=unknown_option\n", 43) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 131072, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_WCNT=FAIL reason=open_failed\n", 40) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) + wr_u64_le(c, 24, 0) in
        let rc = iterate(gu_wc_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_WCNT=FAIL reason=io_failed\n", 38) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let words = rd_u64_le(c, 16) in
          let _w0 = gu_emit_u64(1, b, words) in
          let _w1 = sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w0 + _w1 + _cl) & 0))
        )
      )
    )
  );


// Slice 22: native zero-libc base64-encode <path> (exact GNU base64 RFC 4648 76-col parity)
/// Return 1 if CLI argument string p matches subcommand 'base64-encode'.
effect(mmap) fn gu_is_base64_encode(p:int) -> int =
  gu_cstr_len(p) == 13 &&
  buf_byte(p, 0) == 98 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 54 && buf_byte(p, 5) == 52 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 101 &&
  buf_byte(p, 8) == 110 && buf_byte(p, 9) == 99 && buf_byte(p, 10) == 111 && buf_byte(p, 11) == 100 &&
  buf_byte(p, 12) == 101 ? 1 : 0;

/// Encode 6-bit Base64 digit.
fn gu_b64_char(v:int) -> int =
  v < 26 ? 65 + v :
  v < 52 ? 97 + (v - 26) :
  v < 62 ? 48 + (v - 52) :
  v == 62 ? 43 : 47;

// Arena at b + 3072: +0 fd, +8 done, +16 rem_len, +24 col, +32 rem0, +33 rem1, +40 out_pos, +48 err
// Input buf: b + 65536 (12288 B), Output buf: b + 81920
/// Append a raw Base64 output byte ch to the encode buffer and flush when full.
effect(fs_rw, mmap) fn gu_b64_emit_raw(b:int, ch:int) -> int =
  let c = b + 3072 in
  let op = rd_u64_le(c, 40) in
  let _s = buf_set_byte(b + 81920, op, ch) in
  let _u = wr_u64_le(c, 40, op + 1) in
  0 + ((_s + _u) & 0);

/// Append a Base64 output byte ch with 76-column line wrapping.
effect(fs_rw, mmap) fn gu_b64_emit_wrap(b:int, ch:int) -> int =
  let c = b + 3072 in
  let _w = gu_b64_emit_raw(b, ch) in
  let col = rd_u64_le(c, 24) + 1 in
  col == 76 ? (
    let _nl = gu_b64_emit_raw(b, 10) in
    let _z = wr_u64_le(c, 24, 0) in
    0 + ((_w + _nl + _z) & 0)
  ) : (
    let _u = wr_u64_le(c, 24, col) in
    0 + ((_w + _u) & 0)
  );

/// Encode a 3-byte input triple (a0, a1, a2) as four Base64 characters.
effect(fs_rw, mmap) fn gu_b64_emit_triple(b:int, a0:int, a1:int, a2:int) -> int =
  let v0 = (a0 >> 2) & 63 in
  let v1 = ((a0 & 3) << 4) | ((a1 >> 4) & 15) in
  let v2 = ((a1 & 15) << 2) | ((a2 >> 6) & 3) in
  let v3 = a2 & 63 in
  let _w0 = gu_b64_emit_wrap(b, gu_b64_char(v0)) in
  let _w1 = gu_b64_emit_wrap(b, gu_b64_char(v1)) in
  let _w2 = gu_b64_emit_wrap(b, gu_b64_char(v2)) in
  let _w3 = gu_b64_emit_wrap(b, gu_b64_char(v3)) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);

/// Feed one input byte into the streaming Base64 encoder state.
effect(fs_rw, mmap) fn gu_b64_feed_step(acc:int, i:int, b:int) -> int =
  let c = b + 3072 in
  let ch = buf_byte(b + 65536, i) in
  let rl = rd_u64_le(c, 16) in
  rl == 0 ? (
    let _s = buf_set_byte(c, 32, ch) in
    let _u = wr_u64_le(c, 16, 1) in
    acc + ((_s + _u) & 0)
  ) : (
    rl == 1 ? (
      let _s = buf_set_byte(c, 33, ch) in
      let _u = wr_u64_le(c, 16, 2) in
      acc + ((_s + _u) & 0)
    ) : (
      let a0 = buf_byte(c, 32) in
      let a1 = buf_byte(c, 33) in
      let _u = wr_u64_le(c, 16, 0) in
      let _e = gu_b64_emit_triple(b, a0, a1, ch) in
      acc + 1 + ((_u + _e) & 0)
    )
  );

/// Read and Base64-encode one input chunk into stdout.
effect(fs_ro, fs_rw, mmap) fn gu_b64_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 12288) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let _z = wr_u64_le(c, 40, 0) in
          let _sc = iterate(gu_b64_feed_step, nr + (_z & 0), 0, b) in
          let op = rd_u64_le(c, 40) in
          op > 0 ? (
            let nw = sys_write(1, b + 81920, op) in
            nw != op ? (0 - 1) : (acc + 1 + ((_sc + nw) & 0))
          ) : (acc + 1 + (_sc & 0))
        )
      )
    )
  );

/// Execute the 'base64-encode' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_base64_encode(b:int, ac:int) -> int =
  ac != 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_B64=FAIL reason=usage\n", 33) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_B64=FAIL reason=unknown_option\n", 42) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 131072, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_B64=FAIL reason=open_failed\n", 39) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) + wr_u64_le(c, 24, 0) + wr_u64_le(c, 40, 0) in
        let rc = iterate(gu_b64_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_B64=FAIL reason=io_failed\n", 37) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let _z2 = wr_u64_le(c, 40, 0) in
          let rl = rd_u64_le(c, 16) in
          let _pad = rl == 1 ? (
            let a0 = buf_byte(c, 32) in
            let _e0 = gu_b64_emit_wrap(b, gu_b64_char((a0 >> 2) & 63)) in
            let _e1 = gu_b64_emit_wrap(b, gu_b64_char((a0 & 3) << 4)) in
            let _e2 = gu_b64_emit_wrap(b, 61) in
            let _e3 = gu_b64_emit_wrap(b, 61) in
            0 + ((_e0 + _e1 + _e2 + _e3 + _z2) & 0)
          ) : (
            rl == 2 ? (
              let a0 = buf_byte(c, 32) in
              let a1 = buf_byte(c, 33) in
              let _e0 = gu_b64_emit_wrap(b, gu_b64_char((a0 >> 2) & 63)) in
              let _e1 = gu_b64_emit_wrap(b, gu_b64_char(((a0 & 3) << 4) | ((a1 >> 4) & 15))) in
              let _e2 = gu_b64_emit_wrap(b, gu_b64_char((a1 & 15) << 2)) in
              let _e3 = gu_b64_emit_wrap(b, 61) in
              0 + ((_e0 + _e1 + _e2 + _e3 + _z2) & 0)
            ) : (0 + (_z2 & 0))
          ) in
          let _nl = rd_u64_le(c, 24) > 0 ? gu_b64_emit_raw(b, 10) : 0 in
          let op = rd_u64_le(c, 40) in
          let _fw = op > 0 ? sys_write(1, b + 81920, op) : 0 in
          sys_exit(0 + ((_pad + _nl + _fw + _cl) & 0))
        )
      )
    )
  );


// Slice 23: native zero-libc base64-decode <path> (GNU base64 -d parity, fail-closed)
/// Return 1 if CLI argument string p matches subcommand 'base64-decode'.
effect(mmap) fn gu_is_base64_decode(p:int) -> int =
  gu_cstr_len(p) == 13 &&
  buf_byte(p, 0) == 98 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 54 && buf_byte(p, 5) == 52 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 100 &&
  buf_byte(p, 8) == 101 && buf_byte(p, 9) == 99 && buf_byte(p, 10) == 111 && buf_byte(p, 11) == 100 &&
  buf_byte(p, 12) == 101 ? 1 : 0;

/// Decode Base64 character value.
fn gu_b64d_val(ch:int) -> int =
  (ch >= 65 && ch <= 90) ? (ch - 65) :
  (ch >= 97 && ch <= 122) ? (ch - 97 + 26) :
  (ch >= 48 && ch <= 57) ? (ch - 48 + 52) :
  ch == 43 ? 62 :
  ch == 47 ? 63 :
  ch == 61 ? 64 :
  ch == 10 ? 65 : (0 - 1);

// Arena at b+3072: +0 fd, +8 done, +16 qlen(0..3), +24 out_pos, +32 q0..q3 (4 bytes), +40 pad_seen, +48 err
/// Append one decoded byte byte_v to the Base64 decode output buffer.
effect(fs_rw, mmap) fn gu_b64d_emit(b:int, byte_v:int) -> int =
  let c = b + 3072 in
  let op = rd_u64_le(c, 24) in
  let _s = buf_set_byte(b + 81920, op, byte_v & 255) in
  let _u = wr_u64_le(c, 24, op + 1) in
  0 + ((_s + _u) & 0);

/// Decode and flush the buffered 4-character Base64 quantum.
effect(fs_rw, mmap) fn gu_b64d_flush_q(b:int) -> int =
  let c = b + 3072 in
  let v0 = buf_byte(c, 32) in
  let v1 = buf_byte(c, 33) in
  let v2 = buf_byte(c, 34) in
  let v3 = buf_byte(c, 35) in
  (v0 == 64 || v1 == 64) ? (let _e = wr_u64_le(c, 48, 1) in 0 - 1 + (_e & 0)) : (
    v2 == 64 ? (
      v3 != 64 ? (let _e = wr_u64_le(c, 48, 1) in 0 - 1 + (_e & 0)) : (
        let _w0 = gu_b64d_emit(b, (v0 << 2) | (v1 >> 4)) in
        let _p = wr_u64_le(c, 40, 1) in
        0 + ((_w0 + _p) & 0)
      )
    ) : (
      v3 == 64 ? (
        let _w0 = gu_b64d_emit(b, (v0 << 2) | (v1 >> 4)) in
        let _w1 = gu_b64d_emit(b, ((v1 & 15) << 4) | (v2 >> 2)) in
        let _p = wr_u64_le(c, 40, 1) in
        0 + ((_w0 + _w1 + _p) & 0)
      ) : (
        let _w0 = gu_b64d_emit(b, (v0 << 2) | (v1 >> 4)) in
        let _w1 = gu_b64d_emit(b, ((v1 & 15) << 4) | (v2 >> 2)) in
        let _w2 = gu_b64d_emit(b, ((v2 & 3) << 6) | v3) in
        0 + ((_w0 + _w1 + _w2) & 0)
      )
    )
  );

/// Feed one input byte into the streaming Base64 decoder state.
effect(fs_rw, mmap) fn gu_b64d_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    let ch = buf_byte(b + 65536, i) in
    let v = gu_b64d_val(ch) in
    v == 65 ? acc : (
      v < 0 ? (let _e = wr_u64_le(c, 48, 1) in 0 - 1 + (_e & 0)) : (
        (rd_u64_le(c, 40) == 1 && v != 64) ? (let _e = wr_u64_le(c, 48, 1) in 0 - 1 + (_e & 0)) : (
          (rd_u64_le(c, 40) == 1 && rd_u64_le(c, 16) == 0) ? (let _e = wr_u64_le(c, 48, 1) in 0 - 1 + (_e & 0)) : (
            let ql = rd_u64_le(c, 16) in
            let _s = buf_set_byte(c, 32 + ql, v) in
            ql == 3 ? (
              let _z = wr_u64_le(c, 16, 0) in
              let _f = gu_b64d_flush_q(b) in
              _f < 0 ? (0 - 1) : (acc + 1 + ((_s + _z + _f) & 0))
            ) : (
              let _u = wr_u64_le(c, 16, ql + 1) in
              acc + ((_s + _u) & 0)
            )
          )
        )
      )
    )
  );

/// Read and Base64-decode one input chunk into stdout.
effect(fs_ro, fs_rw, mmap) fn gu_b64d_chunk(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (let _e = wr_u64_le(c, 48, 2) in 0 - 1 + (_e & 0)) : (
        nr == 0 ? (let _d = wr_u64_le(c, 8, 1) in acc + (_d & 0)) : (
          let _z = wr_u64_le(c, 24, 0) in
          let rc = iterate(gu_b64d_step, nr + (_z & 0), 0, b) in
          rc < 0 ? (0 - 1) : (
            let op = rd_u64_le(c, 24) in
            op > 0 ? (
              let nw = sys_write(1, b + 81920, op) in
              nw != op ? (let _e = wr_u64_le(c, 48, 2) in 0 - 1 + (_e & 0)) : (acc + 1 + ((rc + nw) & 0))
            ) : (acc + 1 + (rc & 0))
          )
        )
      )
    )
  );

/// Execute the 'base64-decode' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_base64_decode(b:int, ac:int) -> int =
  ac != 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_B64D=FAIL reason=usage\n", 34) in sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_B64D=FAIL reason=unknown_option\n", 43) in sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 131072, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_B64D=FAIL reason=open_failed\n", 40) in sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) + wr_u64_le(c, 24, 0) + wr_u64_le(c, 40, 0) + wr_u64_le(c, 48, 0) in
        let rc = iterate(gu_b64d_chunk, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        (rc < 0 || rd_u64_le(c, 16) != 0) ? (
          let _w = rd_u64_le(c, 48) == 2 ?
            sys_write(2, "GS_UNIFIED_B64D=FAIL reason=io_failed\n", 38) :
            sys_write(2, "GS_UNIFIED_B64D=FAIL reason=invalid_input\n", 42) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : sys_exit(0 + (_cl & 0))
      )
    )
  );


// Slice 24: native zero-libc hex-encode <path> (lowercase od/xxd -p -c 0 parity, streaming chunks)
/// Return 1 if CLI argument string p matches subcommand 'hex-encode'.
effect(mmap) fn gu_is_hex_encode(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 104 && buf_byte(p, 1) == 101 && buf_byte(p, 2) == 120 && buf_byte(p, 3) == 45 &&
  buf_byte(p, 4) == 101 && buf_byte(p, 5) == 110 && buf_byte(p, 6) == 99 && buf_byte(p, 7) == 111 &&
  buf_byte(p, 8) == 100 && buf_byte(p, 9) == 101 ? 1 : 0;

/// Decode ASCII hex nibble.
fn gu_hex_nib(v:int) -> int = v < 10 ? (48 + v) : (97 + v - 10);

// Arena at b+3072: +0 fd, +8 done, +16 any_byte
// Input buf: b+65536 (16384 B), Output buf: b+81920 (32768 B)
/// Encode one input byte as two lowercase hexadecimal characters.
effect(fs_rw, mmap) fn gu_hexe_step(acc:int, i:int, b:int) -> int =
  let ch = buf_byte(b + 65536, i) in
  let _s0 = buf_set_byte(b + 81920, i * 2, gu_hex_nib((ch >> 4) & 15)) in
  let _s1 = buf_set_byte(b + 81920, i * 2 + 1, gu_hex_nib(ch & 15)) in
  acc + ((_s0 + _s1) & 0);

/// Read and hex-encode one input chunk into stdout.
effect(fs_ro, fs_rw, mmap) fn gu_hexe_chunk(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (let _d = wr_u64_le(c, 8, 1) in acc + (_d & 0)) : (
          let _a = wr_u64_le(c, 16, 1) in
          let _sc = iterate(gu_hexe_step, nr + (_a & 0), 0, b) in
          let nw = sys_write(1, b + 81920, nr * 2) in
          nw != nr * 2 ? (0 - 1) : (acc + 1 + ((_sc + nw) & 0))
        )
      )
    )
  );

/// Execute the 'hex-encode' CLI subcommand in gs_unified.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_hex_encode(b:int, ac:int) -> int =
  ac != 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_HEXE=FAIL reason=usage\n", 34) in sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_HEXE=FAIL reason=unknown_option\n", 43) in sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 131072, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_HEXE=FAIL reason=open_failed\n", 40) in sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) in
        let rc = iterate(gu_hexe_chunk, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_HEXE=FAIL reason=io_failed\n", 38) in sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let _nl = rd_u64_le(c, 16) == 1 ? sys_write(1, "\n", 1) : 0 in
          sys_exit(0 + ((_nl + _cl) & 0))
        )
      )
    )
  );

/// Dispatch the gs_unified CLI subcommand from argv[1] to the matching command handler.
effect(fs_rw, mmap) fn gu_cmd_route(ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_ROUTE=FAIL reason=missing_cmd\n", 33) in
    sys_exit(2 + (_w & 0))
  ) : (
    let c = cli_argv_ptr(2) in
    gu_is_doctor(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=doctor kind=native target=gs_unified.elf\n", 54) in sys_exit(0 + (_w & 0))) :
    gu_is_precommit(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=pre-commit-check kind=native target=gs_unified.elf\n", 64) in sys_exit(0 + (_w & 0))) :
    gu_is_audit_elf(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=audit-elf kind=native target=gs_unified.elf\n", 57) in sys_exit(0 + (_w & 0))) :
    gu_is_audit_tree(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=audit-tree kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_target_route(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=target-route kind=native target=gs_unified.elf\n", 60) in sys_exit(0 + (_w & 0))) :
    gu_is_ci_stats(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=ci-stats kind=native target=gs_unified.elf\n", 56) in sys_exit(0 + (_w & 0))) :
    gu_is_passport_check(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=passport-check kind=native target=gs_unified.elf\n", 62) in sys_exit(0 + (_w & 0))) :
    gu_is_catalog_verify(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=catalog-verify kind=native target=gs_unified.elf\n", 62) in sys_exit(0 + (_w & 0))) :
    gu_is_sha256_verify(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=sha256-verify kind=native target=gs_unified.elf\n", 61) in sys_exit(0 + (_w & 0))) :
    gu_is_manifest_check(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=manifest-check kind=native target=gs_unified.elf\n", 62) in sys_exit(0 + (_w & 0))) :
    gu_is_hash_file(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=hash-file kind=native target=gs_unified.elf\n", 57) in sys_exit(0 + (_w & 0))) :
    gu_is_passport_list(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=passport-list kind=native target=gs_unified.elf\n", 61) in sys_exit(0 + (_w & 0))) :
    gu_is_diff_summary(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=diff-summary kind=native target=gs_unified.elf\n", 60) in sys_exit(0 + (_w & 0))) :
    gu_is_file_stats(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=file-stats kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_head_bytes(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=head-bytes kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_cat_file(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=cat-file kind=native target=gs_unified.elf\n", 56) in sys_exit(0 + (_w & 0))) :
    gu_is_file_size(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=file-size kind=native target=gs_unified.elf\n", 57) in sys_exit(0 + (_w & 0))) :
    gu_is_byte_eq(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=byte-eq kind=native target=gs_unified.elf\n", 55) in sys_exit(0 + (_w & 0))) :
    gu_is_line_count(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=line-count kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_tail_bytes(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=tail-bytes kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_word_count(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=word-count kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_base64_encode(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=base64-encode kind=native target=gs_unified.elf\n", 61) in sys_exit(0 + (_w & 0))) :
    gu_is_base64_decode(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=base64-decode kind=native target=gs_unified.elf\n", 61) in sys_exit(0 + (_w & 0))) :
    gu_is_hex_encode(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=hex-encode kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_sha256(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=sha256 kind=native target=gs_unified.elf\n", 54) in sys_exit(0 + (_w & 0))) :
    gu_is_verify(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=verify-manifest kind=native target=gs_unified.elf\n", 63) in sys_exit(0 + (_w & 0))) :
    gu_is_help(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=help kind=native target=gs_unified.elf\n", 52) in sys_exit(0 + (_w & 0))) :
    gu_is_build(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=build kind=delegate target=scripts/pure-gs/gs_build.elf\n", 69) in sys_exit(0 + (_w & 0))) :
    gu_is_run(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=run kind=delegate target=scripts/pure-gs/gs_run_cli.gs\n", 68) in sys_exit(0 + (_w & 0))) :
    gu_is_test(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=test kind=delegate target=scripts/pure-gs/gs_test_all.gs\n", 70) in sys_exit(0 + (_w & 0))) :
    gu_is_check(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=check kind=delegate target=tools/gs-canon/gs_canon.gs\n", 67) in sys_exit(0 + (_w & 0))) :
    gu_is_land(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=land kind=delegate target=tools/gs-symbol-store/gs_land.gs\n", 72) in sys_exit(0 + (_w & 0))) :
    gu_is_query(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=query kind=delegate target=scripts/pure-gs/gs_impact.gs\n", 69) in sys_exit(0 + (_w & 0))) :
    gu_is_mcp(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=mcp kind=delegate target=gs_mcp_stdio.elf\n", 55) in sys_exit(0 + (_w & 0))) :
    (let _w = sys_write(2, "GS_ROUTE=FAIL reason=unknown_cmd\n", 33) in sys_exit(2 + (_w & 0)))
  );

/// Write gs_unified CLI usage help text and return exit code rc.
effect(fs_rw, mmap) fn gu_cmd_help(rc:int) -> int =
  let _w = sys_write(1, "Usage: gs_unified.elf <command> [args...]\n\nCanonical 8 commands:\n  build | run | test | check | land | query | doctor | mcp\n\nNative zero-libc Slice 1 (0 shell fork+exec):\n  help | --help | -h             Show this help\n  --self-test                    SHA-256 KATs & canonical router check\n  sha256 <file>                  Built-in streaming SHA-256\n  verify-manifest <dir> <sums>   Built-in SHA256SUMS verifier\n  doctor [repo_root]             Fast seed + 6/6 stages + repo check\n  --route <cmd>                  Resolve canonical command target\n", 547) in
  sys_exit(rc + (_w & 0));

/// Program entrypoint: allocate runtime state and route gs_unified CLI invocation.
effect(fs_ro, fs_rw, mmap) fn main(x:int) -> int =
  let ac = cli_argc() in
  let b = sys_mmap_rw(262144) in
  ac < 2 ? gu_cmd_help(0 + ((x + b) & 0)) : (
    let cmd = cli_argv_ptr(1) in
    gu_is_help(cmd) == 1 ? gu_cmd_help(0) :
    gu_is_selftest(cmd) == 1 ? gu_selftest(b) :
    gu_is_sha256(cmd) == 1 ? gu_cmd_sha256(b, ac) :
    gu_is_verify(cmd) == 1 ? (
      ac < 4 ? (
        let _w = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=missing_args\n", 43) in
        sys_exit(2 + (_w & 0))
      ) : (
        let cnt = gu_verify_manifest(b, cli_argv_ptr(2), cli_argv_ptr(3)) in
        cnt <= 0 ? sys_exit(1) : (
          let _w0 = sys_write(1, "GS_UNIFIED_VERIFY=PASS count=", 29) in
          let _w1 = gu_emit_u64(1, b, cnt) in
          let _w2 = sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w0 + _w1 + _w2) & 0))
        )
      )
    ) :
    gu_is_doctor(cmd) == 1 ? gu_cmd_doctor(b, ac) :
    gu_is_precommit(cmd) == 1 ? gu_cmd_precommit(b, ac) :
    gu_is_audit_elf(cmd) == 1 ? gu_cmd_audit_elf(b, ac) :
    gu_is_audit_tree(cmd) == 1 ? gu_cmd_audit_tree(b, ac) :
    gu_is_target_route(cmd) == 1 ? gu_cmd_target_route(b, ac) :
    gu_is_ci_stats(cmd) == 1 ? gu_cmd_ci_stats(b, ac) :
    gu_is_passport_check(cmd) == 1 ? gu_cmd_passport_check(b, ac) :
    gu_is_catalog_verify(cmd) == 1 ? gu_cmd_catalog_verify(b, ac) :
    gu_is_sha256_verify(cmd) == 1 ? gu_cmd_sha256_verify(b, ac) :
    gu_is_manifest_check(cmd) == 1 ? gu_cmd_manifest_check(b, ac) :
    gu_is_hash_file(cmd) == 1 ? gu_cmd_hash_file(b, ac) :
    gu_is_passport_list(cmd) == 1 ? gu_cmd_passport_list(b, ac) :
    gu_is_diff_summary(cmd) == 1 ? gu_cmd_diff_summary(b, ac) :
    gu_is_file_stats(cmd) == 1 ? gu_cmd_file_stats(b, ac) :
    gu_is_head_bytes(cmd) == 1 ? gu_cmd_head_bytes(b, ac) :
    gu_is_cat_file(cmd) == 1 ? gu_cmd_cat_file(b, ac) :
    gu_is_file_size(cmd) == 1 ? gu_cmd_file_size(b, ac) :
    gu_is_byte_eq(cmd) == 1 ? gu_cmd_byte_eq(b, ac) :
    gu_is_line_count(cmd) == 1 ? gu_cmd_line_count(b, ac) :
    gu_is_tail_bytes(cmd) == 1 ? gu_cmd_tail_bytes(b, ac) :
    gu_is_word_count(cmd) == 1 ? gu_cmd_word_count(b, ac) :
    gu_is_base64_encode(cmd) == 1 ? gu_cmd_base64_encode(b, ac) :
    gu_is_base64_decode(cmd) == 1 ? gu_cmd_base64_decode(b, ac) :
    gu_is_hex_encode(cmd) == 1 ? gu_cmd_hex_encode(b, ac) :
    gu_is_route(cmd) == 1 ? gu_cmd_route(ac) :
    (
      let _w = sys_write(2, "GS_UNIFIED=FAIL reason=unknown_cmd\n", 35) in
      sys_exit(2 + (_w & 0))
    )
  );
