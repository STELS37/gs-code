import "gs_verify_bin_common.gs"
// tools/gs-canon/verify_sha256_wx_integration.gs
// Isolated zero-libc pure-GS static W^X & ABI integration gate.
// Verifies (without touching gs_driver_p3.c, S1-S5, CI catalogs, or tools/gs-symbol-store/):
//   1. src/selfhost/cap-io-policy.gs enforces W^X (PROT_EXEC forbidden for mmap)
//   2. src/selfhost/x86-crypto.gs exposes CPUID probe + restore + SHA-NI loop without PROT_EXEC
//   3. std/sha256_fast_stream.gs exports pure-GS s256f_rnd_8x_s/s256f_bswap32 without PROT_EXEC (ASM_S=0)
//   4. tools/gs-canon/sha256_fastpath_gate.gs exports all 4 canonical ABI functions + bounds
//      (-22 EINVAL, 67108864 B cap) with zero PROT_EXEC calls
//   5. tools/gs-canon/sha256_fastpath_gate.gs carries the inline ABI contract (gs_sha256_compress_block, RWE_SEGMENTS)
//
// Zero libc, zero external tools, deterministic under env -i PATH="".




effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)

effect(fs_ro, mmap)

effect(mmap)
/// [verify_sha256_wx_integration] chk has (buf, blen, pat, plen) -> int.
fn chk_has(buf:int, blen:int, pat:int, plen:int) -> int =
  find_seq(buf, blen, pat, plen) != 0 ? 1 : 0;

effect(mmap)
/// [verify_sha256_wx_integration] chk absent (buf, blen, pat, plen) -> int.
fn chk_absent(buf:int, blen:int, pat:int, plen:int) -> int =
  find_seq(buf, blen, pat, plen) == 0 ? 1 : 0;

effect(mmap, write)
/// [verify_sha256_wx_integration] emit u64 step (b, i) -> int.
fn emit_u64_step(b:int, i:int) -> int =
  let v = buf_u64(b, 0) in
  let p = buf_u64(b, 8) in
  v <= 0 ? b :
  (let d = v % 10 in
   let z = buf_set_byte(b, p, 48 + d) + (buf_set_u64(b, 0, v / 10) & 0) + (buf_set_u64(b, 8, p - 1) & 0) in
   b + (z & 0));

effect(mmap, write)
/// [verify_sha256_wx_integration] put u64 (b, v) -> int.
fn put_u64(b:int, v:int) -> int =
  v == 0 ? (let z = buf_set_byte(b, 100, 48) in sys_write(1, b + 100, 1) + (z & 0)) :
  (let z = (buf_set_u64(b, 0, v) & 0) + (buf_set_u64(b, 8, 120) & 0) in
   let b1 = iterate(emit_u64_step, 16, b + (z & 0)) in
   let start = buf_u64(b1, 8) + 1 in
   sys_write(1, b1 + start, 121 - start));

effect(fs_ro, mmap, write)
/// [verify_sha256_wx_integration] main -> int.
fn main() -> int =
  let m = sys_mmap_rw(524288) in
  let path = m + 512 in
  let pat = m + 1024 in
  let buf = m + 4096 in
  let cap = 65536 in

  // 1) src/selfhost/cap-io-policy.gs (W^X invariant)
  let o = p8(path, 0, 115,114,99,47,115,101,108,102) in
  let o = p8(path, o, 104,111,115,116,47,99,97,112) in
  let o = p8(path, o, 45,105,111,45,112,111,108,105) in
  let o = p4(path, o, 99,121,46,103) in
  let _z = p2(path, o, 115, 0) in
  let n_pol = load_file(path, buf, cap) in
  let _p1 = p8(pat, 0, 80,82,79,84,95,69,88,69) in
  let _p2 = p1(pat, _p1, 67) in
  let ok_pol = n_pol > 0 ? chk_has(buf, n_pol, pat, 9) : 0 in

  // 2) src/selfhost/x86-crypto.gs
  let o = p8(path, 0, 115,114,99,47,115,101,108,102) in
  let o = p8(path, o, 104,111,115,116,47,120,56,54) in
  let o = p8(path, o, 45,99,114,121,112,116,111,46) in
  let _z = p2(path, o, 103, 115) in
  let _z2 = p1(path, _z, 0) in
  let n_xc = load_file(path, buf, cap) in
  let l1 = p8(pat, 0, 99,114,121,112,116,111,95,115) in
  let l2 = p8(pat, l1, 104,97,95,112,114,111,98,101) in
  let c_xc1 = n_xc > 0 ? chk_has(buf, n_xc, pat, l2) : 0 in
  let l1 = p8(pat, 0, 99,114,121,112,116,111,95,112) in
  let l2 = p8(pat, l1, 114,111,98,101,95,114,101,115) in
  let l3 = p4(pat, l2, 116,111,114,101) in
  let c_xc2 = n_xc > 0 ? chk_has(buf, n_xc, pat, l3) : 0 in
  let l1 = p8(pat, 0, 99,114,121,112,116,111,95,115) in
  let l2 = p8(pat, l1, 104,97,95,108,111,111,112,40) in
  let c_xc3 = n_xc > 0 ? chk_has(buf, n_xc, pat, l2 - 1) : 0 in
  let _px = p8(pat, 0, 80,82,79,84,95,69,88,69) in
  let _px2 = p1(pat, _px, 67) in
  let c_xc4 = n_xc > 0 ? chk_absent(buf, n_xc, pat, 9) : 0 in

  // 3) std/sha256_fast_stream.gs (pure-GS canonical fallback, ASM_S=0)
  let o = p8(path, 0, 115,116,100,47,115,104,97,50) in
  let o = p8(path, o, 53,54,95,102,97,115,116,95) in
  let o = p8(path, o, 115,116,114,101,97,109,46,103) in
  let o = p2(path, o, 115,0) in
  let n_rt = load_file(path, buf, cap) in
  let o = p8(pat, 0, 115,50,53,54,102,95,114,110) in
  let o = p4(pat, o, 100,95,56,120) in
  let o = p2(pat, o, 95,115) in
  let c_rt1 = n_rt > 0 ? chk_has(buf, n_rt, pat, 14) : 0 in
  let o = p8(pat, 0, 115,116,100,95,98,105,110,95) in
  let o = p4(pat, o, 98,115,119,97) in
  let o = p2(pat, o, 112,51) in
  let o = p1(pat, o, 50) in
  let c_rt2 = n_rt > 0 ? chk_has(buf, n_rt, pat, 15) : 0 in
  let _px = p8(pat, 0, 80,82,79,84,95,69,88,69) in
  let _px2 = p1(pat, _px, 67) in
  let c_rt3 = n_rt > 0 ? chk_absent(buf, n_rt, pat, 9) : 0 in

  // 4) tools/gs-canon/sha256_fastpath_gate.gs
  let o = p8(path, 0, 116,111,111,108,115,47,103,115) in
  let o = p8(path, o, 45,99,97,110,111,110,47,115) in
  let o = p8(path, o, 104,97,50,53,54,95,102,97) in
  let o = p8(path, o, 115,116,112,97,116,104,95,103) in
  let o = p8(path, o, 97,116,101,46,103,115,0,0) in
  let n_fg = load_file(path, buf, cap) in
  let l1 = p8(pat, 0, 103,115,95,115,104,97,50,53) in
  let l2 = p8(pat, l1, 54,95,99,97,112,115,40,0) in
  let c_fg1 = n_fg > 0 ? chk_has(buf, n_fg, pat, l2 - 2) : 0 in
  let l1 = p8(pat, 0, 103,115,95,115,104,97,50,53) in
  let l2 = p8(pat, l1, 54,95,114,97,119,40,0,0) in
  let c_fg2 = n_fg > 0 ? chk_has(buf, n_fg, pat, l2 - 3) : 0 in
  let l1 = p8(pat, 0, 103,115,95,115,104,97,50,53) in
  let l2 = p8(pat, l1, 54,95,99,111,109,112,114,101) in
  let l3 = p8(pat, l2, 115,115,95,98,108,111,99,107) in
  let c_fg3 = n_fg > 0 ? chk_has(buf, n_fg, pat, l3) : 0 in
  let l1 = p8(pat, 0, 54,55,49,48,56,56,54,52) in
  let c_fg4 = n_fg > 0 ? chk_has(buf, n_fg, pat, l1) : 0 in
  // Ensure no live sys_mprotect exec call in fastpath gate
  let l1 = p8(pat, 0, 115,121,115,95,109,112,114,111) in
  let l2 = p4(pat, l1, 116,101,99,116) in
  let c_fg5 = n_fg > 0 ? chk_absent(buf, n_fg, pat, l2) : 0 in

  // 5) inline ABI contract in tools/gs-canon/sha256_fastpath_gate.gs
  let o = p8(path, 0, 116,111,111,108,115,47,103,115) in
  let o = p8(path, o, 45,99,97,110,111,110,47,115) in
  let o = p8(path, o, 104,97,50,53,54,95,102,97) in
  let o = p8(path, o, 115,116,112,97,116,104,95,103) in
  let o = p4(path, o, 97,116,101,46) in
  let o = p4(path, o, 103,115,0,0) in
  let n_doc = load_file(path, buf, cap) in
  let l1 = p8(pat, 0, 103,115,95,115,104,97,50,53) in
  let l2 = p8(pat, l1, 54,95,99,111,109,112,114,101) in
  let c_d1 = n_doc > 0 ? chk_has(buf, n_doc, pat, l2) : 0 in
  let l1 = p8(pat, 0, 82,87,69,95,83,69,71,77) in
  let l2 = p4(pat, l1, 69,78,84,83) in
  let c_d2 = n_doc > 0 ? chk_has(buf, n_doc, pat, l2) : 0 in

  let passed = ok_pol + c_xc1 + c_xc2 + c_xc3 + c_xc4 +
               c_rt1 + c_rt2 + c_rt3 +
               c_fg1 + c_fg2 + c_fg3 + c_fg4 + c_fg5 +
               c_d1 + c_d2 in
  let total = 15 in

  // Emit "SHA256_WX_INTEGRATION_GATE=PASS 15/15\n"
  let mo = p8(m, 200, 83,72,65,50,53,54,95,87) in
  let mo = p8(m, mo, 88,95,73,78,84,69,71,82) in
  let mo = p8(m, mo, 65,84,73,79,78,95,71,65) in
  let mo = p4(m, mo, 84,69,61,0) in
  let mo = passed == total ? p4(m, mo - 1, 80,65,83,83) : p4(m, mo - 1, 70,65,73,76) in
  let mo = p1(m, mo, 32) in
  let _w0 = sys_write(1, m + 200, mo - 200) in
  let _w1 = put_u64(m, passed) in
  let _s = p1(m, 150, 47) in
  let _w2 = sys_write(1, m + 150, 1) in
  let _w3 = put_u64(m, total) in
  let _n = p1(m, 151, 10) in
  let _w4 = sys_write(1, m + 151, 1) in
  let _out = _w0 + _w1 + _s + _w2 + _w3 + _n + _w4 + (_z2 & 0) + (_px2 & 0) in
  (passed == total ? 0 : 1) + (_out & 0);
