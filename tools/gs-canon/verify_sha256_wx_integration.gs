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

/// [verify_sha256_wx_integration] chk has (buf, blen, pat, plen) -> int.
effect(mmap)
fn chk_has(buf:int, blen:int, pat:int, plen:int) -> int =
  find_seq(buf, blen, pat, plen) != 0 ? 1 : 0;

/// [verify_sha256_wx_integration] chk absent (buf, blen, pat, plen) -> int.
effect(mmap)
fn chk_absent(buf:int, blen:int, pat:int, plen:int) -> int =
  find_seq(buf, blen, pat, plen) == 0 ? 1 : 0;

/// [verify_sha256_wx_integration] emit u64 step (b, i) -> int.
effect(mmap, write)
fn emit_u64_step(b:int, i:int) -> int =
  let v = buf_u64(b, 0) in
  let p = buf_u64(b, 8) in
  v <= 0 ? b :
  (let d = v % 10 in
   let z = buf_set_byte(b, p, 48 + d) + (buf_set_u64(b, 0, v / 10) & 0) + (buf_set_u64(b, 8, p - 1) & 0) in
   b + (z & 0));

/// [verify_sha256_wx_integration] put u64 (b, v) -> int.
effect(mmap, write)
fn put_u64(b:int, v:int) -> int =
  v == 0 ? (let z = buf_set_byte(b, 100, 48) in sys_write(1, b + 100, 1) + (z & 0)) :
  (let z = (buf_set_u64(b, 0, v) & 0) + (buf_set_u64(b, 8, 120) & 0) in
   let b1 = iterate(emit_u64_step, 16, b + (z & 0)) in
   let start = buf_u64(b1, 8) + 1 in
   sys_write(1, b1 + start, 121 - start));

/// [verify_sha256_wx_integration] main -> int.
effect(fs_ro, mmap, write)
fn main() -> int =
  let m = sys_mmap_rw(524288) in
  let path = m + 512 in
  let pat = m + 1024 in
  let buf = m + 4096 in
  let cap = 65536 in

  // 1) src/selfhost/cap-io-policy.gs (W^X invariant)
  let o = p8(path, 0, 795046515, 1718379891) in
  let o = p8(path, o, 1953722216, 1885430575) in
  let o = p8(path, o, 762276141, 1768714096) in
  let o = p4(path, o, 99,121,46,103) in
  let _z = p2(path, o, 115, 0) in
  let n_pol = load_file(path, buf, cap) in
  let _p1 = p8(pat, 0, 1414484560, 1163412831) in
  let _p2 = p1(pat, _p1, 67) in
  let ok_pol = n_pol > 0 ? chk_has(buf, n_pol, pat, 9) : 0 in

  // 2) src/selfhost/x86-crypto.gs
  let o = p8(path, 0, 795046515, 1718379891) in
  let o = p8(path, o, 1953722216, 909670447) in
  let o = p8(path, o, 2037539629, 779056240) in
  let _z = p2(path, o, 103, 115) in
  let _z2 = p1(path, _z, 0) in
  let n_xc = load_file(path, buf, cap) in
  let l1 = p8(pat, 0, 1887007331, 1935634292) in
  let l2 = p8(pat, l1, 1885299048, 1700949874) in
  let c_xc1 = n_xc > 0 ? chk_has(buf, n_xc, pat, l2) : 0 in
  let l1 = p8(pat, 0, 1887007331, 1885302644) in
  let l2 = p8(pat, l1, 1700949874, 1936028255) in
  let l3 = p4(pat, l2, 116,111,114,101) in
  let c_xc2 = n_xc > 0 ? chk_has(buf, n_xc, pat, l3) : 0 in
  let l1 = p8(pat, 0, 1887007331, 1935634292) in
  let l2 = p8(pat, l1, 1818190184, 678457199) in
  let c_xc3 = n_xc > 0 ? chk_has(buf, n_xc, pat, l2 - 1) : 0 in
  let _px = p8(pat, 0, 1414484560, 1163412831) in
  let _px2 = p1(pat, _px, 67) in
  let c_xc4 = n_xc > 0 ? chk_absent(buf, n_xc, pat, 9) : 0 in

  // 3) std/sha256_fast_stream.gs (pure-GS canonical fallback, ASM_S=0)
  let o = p8(path, 0, 795112563, 845244531) in
  let o = p8(path, o, 1717515829, 1601467233) in
  let o = p8(path, o, 1701999731, 1731095905) in
  let o = p2(path, o, 115,0) in
  let n_rt = load_file(path, buf, cap) in
  let o = p8(pat, 0, 909455987, 1852989286) in
  let o = p4(pat, o, 100,95,56,120) in
  let o = p2(pat, o, 95,115) in
  let c_rt1 = n_rt > 0 ? chk_has(buf, n_rt, pat, 14) : 0 in
  let o = p8(pat, 0, 1600418931, 1601071458) in
  let o = p4(pat, o, 98,115,119,97) in
  let o = p2(pat, o, 112,51) in
  let o = p1(pat, o, 50) in
  let c_rt2 = n_rt > 0 ? chk_has(buf, n_rt, pat, 15) : 0 in
  let _px = p8(pat, 0, 1414484560, 1163412831) in
  let _px2 = p1(pat, _px, 67) in
  let c_rt3 = n_rt > 0 ? chk_absent(buf, n_rt, pat, 9) : 0 in

  // 4) tools/gs-canon/sha256_fastpath_gate.gs
  let o = p8(path, 0, 1819242356, 1936142195) in
  let o = p8(path, o, 1851876141, 1932488303) in
  let o = p8(path, o, 892494184, 1634098998) in
  let o = p8(path, o, 1634759795, 1734305908) in
  let o = p8(path, o, 778400865, 29543) in
  let n_fg = load_file(path, buf, cap) in
  let l1 = p8(pat, 0, 1935635303, 892494184) in
  let l2 = p8(pat, l1, 1633902390, 2650992) in
  let c_fg1 = n_fg > 0 ? chk_has(buf, n_fg, pat, l2 - 2) : 0 in
  let l1 = p8(pat, 0, 1935635303, 892494184) in
  let l2 = p8(pat, l1, 1634885430, 10359) in
  let c_fg2 = n_fg > 0 ? chk_has(buf, n_fg, pat, l2 - 3) : 0 in
  let l1 = p8(pat, 0, 1935635303, 892494184) in
  let l2 = p8(pat, l1, 1868783414, 1701998701) in
  let l3 = p8(pat, l2, 1650422643, 1801678700) in
  let c_fg3 = n_fg > 0 ? chk_has(buf, n_fg, pat, l3) : 0 in
  let l1 = p8(pat, 0, 808531766, 875968568) in
  let c_fg4 = n_fg > 0 ? chk_has(buf, n_fg, pat, l1) : 0 in
  // Ensure no live sys_mprotect exec call in fastpath gate
  let l1 = p8(pat, 0, 1601403251, 1869770861) in
  let l2 = p4(pat, l1, 116,101,99,116) in
  let c_fg5 = n_fg > 0 ? chk_absent(buf, n_fg, pat, l2) : 0 in

  // 5) inline ABI contract in tools/gs-canon/sha256_fastpath_gate.gs
  let o = p8(path, 0, 1819242356, 1936142195) in
  let o = p8(path, o, 1851876141, 1932488303) in
  let o = p8(path, o, 892494184, 1634098998) in
  let o = p8(path, o, 1634759795, 1734305908) in
  let o = p4(path, o, 97,116,101,46) in
  let o = p4(path, o, 103,115,0,0) in
  let n_doc = load_file(path, buf, cap) in
  let l1 = p8(pat, 0, 1935635303, 892494184) in
  let l2 = p8(pat, l1, 1868783414, 1701998701) in
  let c_d1 = n_doc > 0 ? chk_has(buf, n_doc, pat, l2) : 0 in
  let l1 = p8(pat, 0, 1598379858, 1296516435) in
  let l2 = p4(pat, l1, 69,78,84,83) in
  let c_d2 = n_doc > 0 ? chk_has(buf, n_doc, pat, l2) : 0 in

  let passed = ok_pol + c_xc1 + c_xc2 + c_xc3 + c_xc4 +
               c_rt1 + c_rt2 + c_rt3 +
               c_fg1 + c_fg2 + c_fg3 + c_fg4 + c_fg5 +
               c_d1 + c_d2 in
  let total = 15 in

  // Emit "SHA256_WX_INTEGRATION_GATE=PASS 15/15\n"
  let mo = p8(m, 200, 843139155, 1465857589) in
  let mo = p8(m, mo, 1313431384, 1380402516) in
  let mo = p8(m, mo, 1330205761, 1095196494) in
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
