import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Pure-GS zero-libc Project Passport Integrity Verifier.
// Verifies single-file (size + SHA-256) and multi-part *-parts/ (aggregated *.gs size)
// entries in apps/pure-gs/gs.projects.jsonl under env -i PATH="" & seccomp-BPF.
// Zero direct recursion: all loops use iterate(...).
//
// Buffer layout inside sys_mmap_rw(2097152):
//   b +      0 ..   4095 : SHA-256 ctx (hex digest at b + 240 .. b + 303)
//   b +   4096 ..   4351 : stat buf (256 B)
//   b +   4352 ..   4863 : rel_path C-string (512 B)
//   b +   4864 ..   5375 : dir_path C-string (512 B)
//   b +   5376 ..   5887 : child_path C-string (512 B)
//   b +   5888 ..   5951 : expected 64-hex digest (64 B)
//   b +   5952 ..   6143 : state & scratch slots
//   b +   8192 ..  73727 : getdents64 buffer (65536 B)
//   b +  73728 .. 335871 : passport jsonl buffer (max 262144 B)
//   b + 335872 ..2097151 : file read buffer (max 1761280 B)

effect(mmap)
fn st_get(b:int, off:int) -> int = s256_get_u32(b, off);

effect(mmap)
fn st_set(b:int, off:int, v:int) -> int = s256_set_u32(b, off, v);

effect(mmap)
fn st_inc(b:int, off:int) -> int = s256_set_u32(b, off, s256_get_u32(b, off) + 1);

effect(mmap)
fn eq_hex64_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 240 + i) == buf_byte(b, 5888 + i)) ? 1 : 0;

effect(mmap)
fn match_lit_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let pos = st_get(b, 6040) in
  let s = rd_u64_le(b, 6032) in
  buf_byte(b, pos + i) == buf_byte(s, i) ? 1 : 0;

effect(mmap)
fn match_lit(b:int, pos:int, lim:int, s:int, slen:int) -> int =
  (pos + slen > lim) ? 0 :
  let _p = st_set(b, 6040, pos) in
  let _s = wr_u64_le(b, 6032, s) in
  iterate(match_lit_step, slen, 1, b) + ((_p + _s) & 0);

effect(mmap)
fn find_lit_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = st_get(b, 6048) in
  let end = st_get(b, 6052) in
  let slen = st_get(b, 6044) in
  let s = rd_u64_le(b, 6032) in
  let pos = start + i in
  (pos + slen > end) ? (0 - 1) :
  buf_byte(b, pos) != buf_byte(s, 0) ? (0 - 1) :
  match_lit(b, pos, end, s, slen) == 1 ? pos : (0 - 1);

effect(mmap)
fn find_lit(b:int, start:int, end:int, s:int, slen:int) -> int =
  let span = end - start - slen + 1 in
  span <= 0 ? (0 - 1) :
  let _a = st_set(b, 6048, start) in
  let _e = st_set(b, 6052, end) in
  let _l = st_set(b, 6044, slen) in
  let _s = wr_u64_le(b, 6032, s) in
  iterate(find_lit_step, span, 0 - 1, b) + ((_a + _e + _l + _s) & 0);

effect(mmap)
fn find_nl_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = st_get(b, 6048) in
  buf_byte(b, start + i) == 10 ? (start + i) : (0 - 1);

effect(mmap)
fn find_nl(b:int, start:int, end:int) -> int =
  let span = end - start in
  span <= 0 ? (0 - 1) :
  let _a = st_set(b, 6048, start) in
  iterate(find_nl_step, span, 0 - 1, b) + (_a & 0);

effect(mmap)
fn fmt_u64_step(v:int, i:int, b:int) -> int =
  v == 0 ? 0 :
  let _w = buf_set_byte(b, 6131 - i, 48 + (v % 10)) in
  (v / 10) + (_w & 0);

effect(mmap)
fn fmt_u64_len_step(acc:int, i:int, b:int) -> int =
  buf_byte(b, 6131 - i) == 0 ? acc : (i + 1);

effect(write, mmap)
fn write_u64(b:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) :
  let _z0 = wr_u64_le(b, 6112, 0) in
  let _z1 = wr_u64_le(b, 6120, 0) in
  let _z2 = wr_u64_le(b, 6128, 0) in
  let _f = iterate(fmt_u64_step, 20, v, b) in
  let dlen = iterate(fmt_u64_len_step, 20, 0, b) in
  sys_write(1, b + 6132 - dlen, dlen) + ((_z0 + _z1 + _z2 + _f) & 0);

effect(mmap)
fn init_strs(b:int) -> int =
  // 6144: "-parts/" (7)
  let _a0 = buf_set_byte(b, 6144, 45) in
  let _a1 = buf_set_byte(b, 6145, 112) in
  let _a2 = buf_set_byte(b, 6146, 97) in
  let _a3 = buf_set_byte(b, 6147, 114) in
  let _a4 = buf_set_byte(b, 6148, 116) in
  let _a5 = buf_set_byte(b, 6149, 115) in
  let _a6 = buf_set_byte(b, 6150, 47) in
  // 6160: "\"parts\":[\"" (10)
  let _b0 = buf_set_byte(b, 6160, 34) in
  let _b1 = buf_set_byte(b, 6161, 112) in
  let _b2 = buf_set_byte(b, 6162, 97) in
  let _b3 = buf_set_byte(b, 6163, 114) in
  let _b4 = buf_set_byte(b, 6164, 116) in
  let _b5 = buf_set_byte(b, 6165, 115) in
  let _b6 = buf_set_byte(b, 6166, 34) in
  let _b7 = buf_set_byte(b, 6167, 58) in
  let _b8 = buf_set_byte(b, 6168, 91) in
  let _b9 = buf_set_byte(b, 6169, 34) in
  // 6176: "]" (1), 6192: "," (1), 6240: "\"" (1), 6256: ".." (2)
  let _c0 = buf_set_byte(b, 6176, 93) in
  let _c1 = buf_set_byte(b, 6192, 44) in
  let _c2 = buf_set_byte(b, 6240, 34) in
  let _c3 = buf_set_byte(b, 6256, 46) in
  let _c4 = buf_set_byte(b, 6257, 46) in
  // 6208: "\"id\":\"" (6)
  let _d0 = buf_set_byte(b, 6208, 34) in
  let _d1 = buf_set_byte(b, 6209, 105) in
  let _d2 = buf_set_byte(b, 6210, 100) in
  let _d3 = buf_set_byte(b, 6211, 34) in
  let _d4 = buf_set_byte(b, 6212, 58) in
  let _d5 = buf_set_byte(b, 6213, 34) in
  // 6224: "\",\"path\":\"" (10)
  let _e0 = buf_set_byte(b, 6224, 34) in
  let _e1 = buf_set_byte(b, 6225, 44) in
  let _e2 = buf_set_byte(b, 6226, 34) in
  let _e3 = buf_set_byte(b, 6227, 112) in
  let _e4 = buf_set_byte(b, 6228, 97) in
  let _e5 = buf_set_byte(b, 6229, 116) in
  let _e6 = buf_set_byte(b, 6230, 104) in
  let _e7 = buf_set_byte(b, 6231, 34) in
  let _e8 = buf_set_byte(b, 6232, 58) in
  let _e9 = buf_set_byte(b, 6233, 34) in
  // 6272: "\"source_bytes\":" (15)
  let _f0 = buf_set_byte(b, 6272, 34) in
  let _f1 = buf_set_byte(b, 6273, 115) in
  let _f2 = buf_set_byte(b, 6274, 111) in
  let _f3 = buf_set_byte(b, 6275, 117) in
  let _f4 = buf_set_byte(b, 6276, 114) in
  let _f5 = buf_set_byte(b, 6277, 99) in
  let _f6 = buf_set_byte(b, 6278, 101) in
  let _f7 = buf_set_byte(b, 6279, 95) in
  let _f8 = buf_set_byte(b, 6280, 98) in
  let _f9 = buf_set_byte(b, 6281, 121) in
  let _fa = buf_set_byte(b, 6282, 116) in
  let _fb = buf_set_byte(b, 6283, 101) in
  let _fc = buf_set_byte(b, 6284, 115) in
  let _fd = buf_set_byte(b, 6285, 34) in
  let _fe = buf_set_byte(b, 6286, 58) in
  // 6288: "\"source_sha256\":\"" (17)
  let _g0 = buf_set_byte(b, 6288, 34) in
  let _g1 = buf_set_byte(b, 6289, 115) in
  let _g2 = buf_set_byte(b, 6290, 111) in
  let _g3 = buf_set_byte(b, 6291, 117) in
  let _g4 = buf_set_byte(b, 6292, 114) in
  let _g5 = buf_set_byte(b, 6293, 99) in
  let _g6 = buf_set_byte(b, 6294, 101) in
  let _g7 = buf_set_byte(b, 6295, 95) in
  let _g8 = buf_set_byte(b, 6296, 115) in
  let _g9 = buf_set_byte(b, 6297, 104) in
  let _ga = buf_set_byte(b, 6298, 97) in
  let _gb = buf_set_byte(b, 6299, 50) in
  let _gc = buf_set_byte(b, 6300, 53) in
  let _gd = buf_set_byte(b, 6301, 54) in
  let _ge = buf_set_byte(b, 6302, 34) in
  let _gf = buf_set_byte(b, 6303, 58) in
  let _gg = buf_set_byte(b, 6304, 34) in
  // 6320: "apps/pure-gs/gs.projects.jsonl\0" (31)
  let _h0 = buf_set_byte(b, 6320, 97) in
  let _h1 = buf_set_byte(b, 6321, 112) in
  let _h2 = buf_set_byte(b, 6322, 112) in
  let _h3 = buf_set_byte(b, 6323, 115) in
  let _h4 = buf_set_byte(b, 6324, 47) in
  let _h5 = buf_set_byte(b, 6325, 112) in
  let _h6 = buf_set_byte(b, 6326, 117) in
  let _h7 = buf_set_byte(b, 6327, 114) in
  let _h8 = buf_set_byte(b, 6328, 101) in
  let _h9 = buf_set_byte(b, 6329, 45) in
  let _ha = buf_set_byte(b, 6330, 103) in
  let _hb = buf_set_byte(b, 6331, 115) in
  let _hc = buf_set_byte(b, 6332, 47) in
  let _hd = buf_set_byte(b, 6333, 103) in
  let _he = buf_set_byte(b, 6334, 115) in
  let _hf = buf_set_byte(b, 6335, 46) in
  let _hg = buf_set_byte(b, 6336, 112) in
  let _hh = buf_set_byte(b, 6337, 114) in
  let _hi = buf_set_byte(b, 6338, 111) in
  let _hj = buf_set_byte(b, 6339, 106) in
  let _hk = buf_set_byte(b, 6340, 101) in
  let _hl = buf_set_byte(b, 6341, 99) in
  let _hm = buf_set_byte(b, 6342, 116) in
  let _hn = buf_set_byte(b, 6343, 115) in
  let _ho = buf_set_byte(b, 6344, 46) in
  let _hp = buf_set_byte(b, 6345, 106) in
  let _hq = buf_set_byte(b, 6346, 115) in
  let _hr = buf_set_byte(b, 6347, 111) in
  let _hs = buf_set_byte(b, 6348, 110) in
  let _ht = buf_set_byte(b, 6349, 108) in
  let _hu = buf_set_byte(b, 6350, 0) in
  ((_a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _c0 + _c1 + _c2 + _c3 + _c4 + _d0 + _d1 + _d2 + _d3 + _d4 + _d5 + _e0 + _e1 + _e2 + _e3 + _e4 + _e5 + _e6 + _e7 + _e8 + _e9 + _f0 + _f1 + _f2 + _f3 + _f4 + _f5 + _f6 + _f7 + _f8 + _f9 + _fa + _fb + _fc + _fd + _fe + _g0 + _g1 + _g2 + _g3 + _g4 + _g5 + _g6 + _g7 + _g8 + _g9 + _ga + _gb + _gc + _gd + _ge + _gf + _gg + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _h7 + _h8 + _h9 + _ha + _hb + _hc + _hd + _he + _hf + _hg + _hh + _hi + _hj + _hk + _hl + _hm + _hn + _ho + _hp + _hq + _hr + _hs + _ht + _hu) & 0);

effect(mmap)
fn path_is_mp(b:int, plen:int) -> int =
  find_lit(b, 4352, 4352 + plen, b + 6144, 7) >= 0 ? 1 : 0;

effect(mmap)
fn line_has_multi_parts(b:int, ls:int, le:int) -> int =
  let p = find_lit(b, ls, le, b + 6160, 10) in
  p < 0 ? 0 :
  let rb = find_lit(b, p + 10, le, b + 6176, 1) in
  rb < 0 ? 0 :
  find_lit(b, p + 10, rb, b + 6192, 1) >= 0 ? 1 : 0;

effect(mmap)
fn copy_path_step(acc:int, i:int, b:int) -> int =
  let ps = st_get(b, 6056) in
  let _w = buf_set_byte(b, 4352 + i, buf_byte(b, ps + i)) in
  acc + (_w & 0);

effect(mmap)
fn extract_path(b:int, ls:int, le:int) -> int =
  let idp = find_lit(b, ls, le, b + 6208, 6) in
  idp < 0 ? 0 :
  let q_end = find_lit(b, idp + 6, le, b + 6224, 10) in
  q_end < 0 ? 0 :
  let ps = q_end + 10 in
  let pe = find_lit(b, ps, le, b + 6240, 1) in
  let plen = pe - ps in
  (pe < 0 || plen <= 0 || plen >= 500) ? 0 :
  let _p = st_set(b, 6056, ps) in
  let _c = iterate(copy_path_step, plen, 0, b) in
  let _z = buf_set_byte(b, 4352 + plen, 0) in
  let _l = st_set(b, 5976, plen) in
  1 + ((_p + _c + _z + _l) & 0);

effect(mmap)
fn path_safe(b:int, plen:int) -> int =
  (plen <= 0 || buf_byte(b, 4352) == 47) ? 0 :
  find_lit(b, 4352, 4352 + plen, b + 6256, 2) >= 0 ? 0 : 1;

effect(mmap)
fn parse_dec_step(acc:int, i:int, b:int) -> int =
  st_get(b, 6060) == 1 ? acc :
  let c = buf_byte(b, st_get(b, 6056) + i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) :
  let _d = st_set(b, 6060, 1) in
  acc + (_d & 0);

effect(mmap)
fn extract_source_bytes(b:int, ls:int, le:int) -> int =
  let p = find_lit(b, ls, le, b + 6272, 15) in
  p < 0 ? (st_set(b, 6016, 0) & 0) :
  let ds = p + 15 in
  (ds >= le || buf_byte(b, ds) < 48 || buf_byte(b, ds) > 57) ? (st_set(b, 6016, 0) & 0) :
  let span = le - ds in
  let maxs = span > 20 ? 20 : span in
  let _p = st_set(b, 6056, ds) in
  let _d = st_set(b, 6060, 0) in
  let v = iterate(parse_dec_step, maxs, 0, b) in
  let _u1 = st_set(b, 6012, v) in
  let _u2 = st_set(b, 6016, 1) in
  1 + ((_p + _d + _u1 + _u2) & 0);

effect(mmap)
fn copy_hex_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let c = buf_byte(b, st_get(b, 6056) + i) in
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? (
    let _w = buf_set_byte(b, 5888 + i, c) in
    1 + (_w & 0)
  ) : 0;

effect(mmap)
fn extract_source_sha(b:int, ls:int, le:int) -> int =
  let p = find_lit(b, ls, le, b + 6288, 17) in
  p < 0 ? (st_set(b, 6020, 0) & 0) :
  let hs = p + 17 in
  (hs + 64 > le) ? (st_set(b, 6020, 0) & 0) :
  let _p = st_set(b, 6056, hs) in
  let ok = iterate(copy_hex_step, 64, 1, b) in
  let _u = st_set(b, 6020, ok) in
  ok + ((_p + _u) & 0);

effect(mmap)
fn last_slash_step(acc:int, i:int, b:int) -> int =
  buf_byte(b, 4352 + i) == 47 ? i : acc;

effect(mmap)
fn copy_dir_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 4864 + i, buf_byte(b, 4352 + i)) in
  acc + (_w & 0);

effect(mmap)
fn set_dir_from_path(b:int, is_dir:int) -> int =
  let plen = st_get(b, 5976) in
  let dlen = is_dir == 1 ? plen : iterate(last_slash_step, plen, 0, b) in
  dlen <= 0 ? (
    let _w0 = buf_set_byte(b, 4864, 46) in
    let _w1 = buf_set_byte(b, 4865, 0) in
    st_set(b, 5980, 1) + ((_w0 + _w1) & 0)
  ) : (
    let _c = iterate(copy_dir_step, dlen, 0, b) in
    let _z = buf_set_byte(b, 4864 + dlen, 0) in
    let _l = st_set(b, 5980, dlen) in
    dlen + ((_c + _z + _l) & 0)
  );

effect(mmap)
fn copy_child_dir_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 5376 + i, buf_byte(b, 4864 + i)) in
  acc + (_w & 0);

effect(mmap)
fn copy_child_name_step(acc:int, i:int, b:int) -> int =
  st_get(b, 6060) == 1 ? acc :
  let off = st_get(b, 6056) in
  let nptr = rd_u64_le(b, 6064) in
  let c = buf_byte(nptr, i) in
  (c == 0 || off + i >= 510) ? (
    let _z = buf_set_byte(b, 5376 + off + i, 0) in
    let _d = st_set(b, 6060, 1) in
    i + ((_z + _d) & 0)
  ) : (
    let _w = buf_set_byte(b, 5376 + off + i, c) in
    (i + 1) + (_w & 0)
  );

fn ends_with_gs(nptr:int, nlen:int) -> int =
  (nlen >= 3 && buf_byte(nptr, nlen - 3) == 46 && buf_byte(nptr, nlen - 2) == 103 && buf_byte(nptr, nlen - 1) == 115) ? 1 : 0;

effect(openat, close, mmap)
fn dent_step(sum:int, iter:int, b:int) -> int =
  st_get(b, 6080) == 1 ? sum :
  let pos = st_get(b, 6072) in
  let nr = st_get(b, 6076) in
  pos >= nr ? (st_set(b, 6080, 1) & 0) + sum :
  let reclen = rd_u16_le(b, 8192 + pos + 16) in
  reclen <= 0 ? (st_set(b, 6080, 1) & 0) + sum :
  let nptr = b + 8192 + pos + 19 in
  let dlen = st_get(b, 5980) in
  let _c0 = iterate(copy_child_dir_step, dlen, 0, b) in
  let _sl = buf_set_byte(b, 5376 + dlen, 47) in
  let _o = st_set(b, 6056, dlen + 1) in
  let _np = wr_u64_le(b, 6064, nptr) in
  let _dn = st_set(b, 6060, 0) in
  let nlen = iterate(copy_child_name_step, 255, 0, b) in
  let _ps = st_set(b, 6072, pos + reclen) in
  ends_with_gs(nptr, nlen) == 1 ? (
    let fd = sys_openat(0 - 100, b + 5376 + ((_c0 + _sl + _o + _np + _dn + _ps) & 0), 0, 0) in
    let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
    let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
    let sz = (fst == 0 && (mode / 4096) % 16 == 8) ? rd_u64_le(b, 4096 + 48) : 0 in
    let _cl = fd >= 0 ? sys_close(fd) : 0 in
    sum + sz + (_cl & 0)
  ) : sum;

effect(openat, close, getdents64, mmap)
fn sum_dir_step(sum:int, iter:int, b:int) -> int =
  st_get(b, 6088) == 1 ? sum :
  let dfd = st_get(b, 6084) in
  let nr = sys_getdents64(dfd, b + 8192, 65536) in
  nr <= 0 ? (st_set(b, 6088, 1) & 0) + sum :
  let _p = st_set(b, 6072, 0) in
  let _n = st_set(b, 6076, nr) in
  let _d = st_set(b, 6080, 0) in
  iterate(dent_step, 2048, sum, b) + ((_p + _n + _d) & 0);

effect(openat, close, getdents64, mmap)
fn sum_mp_dir(b:int, is_dir:int) -> int =
  let _d = set_dir_from_path(b, is_dir) in
  let dfd = sys_openat(0 - 100, b + 4864 + (_d & 0), 65536, 0) in
  dfd < 0 ? (0 - 1) :
  let _fd = st_set(b, 6084, dfd) in
  let _dn = st_set(b, 6088, 0) in
  let total = iterate(sum_dir_step, 64, 0, b) in
  let _cl = sys_close(dfd) in
  total + ((_fd + _dn + _cl) & 0);

effect(read, mmap)
fn hash_chunk_step(tot:int, iter:int, b:int) -> int =
  st_get(b, 6108) == 1 ? tot :
  let fd = st_get(b, 6104) in
  let nr = sys_read(fd, b + 335872, 65536) in
  nr <= 0 ? (st_set(b, 6108, 1) & 0) + tot :
  let _u = s256_update(b, b + 335872, nr) in
  tot + nr + (_u & 0);

effect(openat, read, close, mmap)
fn hash_single_file(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 268435456) ? 1 : 0 in
  let _in = ok == 1 ? s256_init(b) : 0 in
  let _fd = st_set(b, 6104, fd) in
  let _dn = st_set(b, 6108, ok == 1 ? 0 : 1) in
  let got = ok == 1 ? iterate(hash_chunk_step, 4096, 0, b) : (0 - 1) in
  let _cl = sys_close(fd) in
  (ok == 0 || got != sz) ? (0 - 1) :
  let _fn = s256_final_hex(b) in
  sz + ((_in + _fd + _dn + _cl + _fn) & 0);

effect(openat, read, close, getdents64, write, mmap)
fn verify_one_line(b:int, ls:int, le:int) -> int =
  (le <= ls) ? 0 :
  let _ne = st_inc(b, 5952) in
  let okp = extract_path(b, ls, le) in
  let plen = st_get(b, 5976) in
  (okp == 0 || path_safe(b, plen) == 0) ? (
    let _m = st_inc(b, 5964) in
    let _w = sys_write(2, "PASSPORT_MISSING\n", 17) in
    1 + ((_ne + _m + _w) & 0)
  ) :
  let fd = sys_openat(0 - 100, b + 4352, 0, 0) in
  fd < 0 ? (
    let _m = st_inc(b, 5964) in
    let _w = sys_write(2, "PASSPORT_MISSING\n", 17) in
    1 + ((_ne + _m + _w) & 0)
  ) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let _cl0 = sys_close(fd) in
  let is_dir = (fst == 0 && (mode / 4096) % 16 == 4) ? 1 : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8) ? 1 : 0 in
  let is_mp = (is_dir == 1 || path_is_mp(b, plen) == 1 || line_has_multi_parts(b, ls, le) == 1) ? 1 : 0 in
  let _eb = extract_source_bytes(b, ls, le) in
  let has_eb = st_get(b, 6016) in
  let exp_b = st_get(b, 6012) in
  is_mp == 1 ? (
    has_eb == 0 ? 0 :
    let _cm = st_inc(b, 5960) in
    let ab = sum_mp_dir(b, is_dir) in
    (ab < 0 || ab != exp_b) ? (
      let _d = st_inc(b, 5968) in
      let _w = sys_write(2, "PASSPORT_DRIFT_MP\n", 18) in
      1 + ((_cm + _d + _w + _cl0 + _eb) & 0)
    ) : ((_cm + _cl0 + _eb) & 0)
  ) : (
    is_reg == 0 ? 0 :
    let _es = extract_source_sha(b, ls, le) in
    let has_es = st_get(b, 6020) in
    (has_eb == 0 || has_es == 0) ? 0 :
    let _cs = st_inc(b, 5956) in
    let ab = hash_single_file(b, b + 4352) in
    let hex_ok = ab >= 0 ? iterate(eq_hex64_step, 64, 1, b) : 0 in
    (ab < 0 || ab != exp_b || hex_ok == 0) ? (
      let _d = st_inc(b, 5968) in
      let _w = sys_write(2, "PASSPORT_DRIFT\n", 15) in
      1 + ((_cs + _d + _w + _cl0 + _eb + _es) & 0)
    ) : ((_cs + _cl0 + _eb + _es) & 0)
  );

effect(openat, read, close, getdents64, write, mmap)
fn scan_line_step(acc:int, iter:int, b:int) -> int =
  st_get(b, 6100) == 1 ? acc :
  let pos = st_get(b, 6092) in
  let total = st_get(b, 6096) in
  pos >= total ? (st_set(b, 6100, 1) & 0) + acc :
  let nl = find_nl(b, 73728 + pos, 73728 + total) in
  let le = nl >= 0 ? nl : (73728 + total) in
  let _v = verify_one_line(b, 73728 + pos, le) in
  let next_pos = nl >= 0 ? (nl - 73728 + 1) : total in
  let _np = st_set(b, 6092, next_pos) in
  acc + ((_v + _np) & 0);

effect(openat, read, close, getdents64, write, mmap)
fn run_verify_passport(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (
    let _w = sys_write(2, "PASSPORT_OPEN_FAIL\n", 19) in
    1 + (_w & 0)
  ) :
  let fst = sys_fstat(fd, b + 4096) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 262144) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 73728, sz) : (0 - 1) in
  let _cl = sys_close(fd) in
  (ok == 0 || got != sz) ? (
    let _w = sys_write(2, "PASSPORT_READ_FAIL\n", 19) in
    1 + ((_cl + _w) & 0)
  ) :
  let _z0 = st_set(b, 5952, 0) in
  let _z1 = st_set(b, 5956, 0) in
  let _z2 = st_set(b, 5960, 0) in
  let _z3 = st_set(b, 5964, 0) in
  let _z4 = st_set(b, 5968, 0) in
  let _sp = st_set(b, 6092, 0) in
  let _st = st_set(b, 6096, got) in
  let _sd = st_set(b, 6100, 0) in
  let _sc = iterate(scan_line_step, 4096, 0, b) in
  let n = st_get(b, 5952) in
  let cs = st_get(b, 5956) in
  let cm = st_get(b, 5960) in
  let m = st_get(b, 5964) in
  let d = st_get(b, 5968) in
  let pass = (n > 0 && m == 0 && d == 0) ? 1 : 0 in
  let _h = pass == 1
    ? sys_write(1, "PASSPORT_INTEGRITY=PASS entries=", 32)
    : sys_write(1, "PASSPORT_INTEGRITY=FAIL entries=", 32) in
  let _w1 = write_u64(b, n) in
  let _s1 = sys_write(1, " single=", 8) in
  let _w2 = write_u64(b, cs) in
  let _s2 = sys_write(1, " multipart=", 11) in
  let _w3 = write_u64(b, cm) in
  let _s3 = sys_write(1, " drift=", 7) in
  let _w4 = write_u64(b, d) in
  let _s4 = sys_write(1, " missing=", 9) in
  let _w5 = write_u64(b, m) in
  let _nl = sys_write(1, "\n", 1) in
  pass == 1 ? (0 + ((_h + _w1 + _s1 + _w2 + _s2 + _w3 + _s3 + _w4 + _s4 + _w5 + _nl + _sc) & 0)) : 1;

effect(mmap)
fn copy_lit_step(acc:int, i:int, b:int) -> int =
  let off = st_get(b, 6056) in
  let s = rd_u64_le(b, 6032) in
  let _w = buf_set_byte(b, off + i, buf_byte(s, i)) in
  acc + (_w & 0);

effect(mmap)
fn copy_lit(b:int, off:int, s:int, len:int) -> int =
  let _o = st_set(b, 6056, off) in
  let _s = wr_u64_le(b, 6032, s) in
  let _c = iterate(copy_lit_step, len, 0, b) in
  len + ((_o + _s + _c) & 0);

effect(write, mmap)
fn run_selftest(b:int) -> int =
  // s1 = "{\"id\":\"a\",\"path\":\"foo/bar.gs\",\"source_bytes\":42}" (46 B at 73728)
  let _s0 = buf_set_byte(b, 73728, 123) in
  let _s1 = buf_set_byte(b, 73729, 34) in
  let _s2 = buf_set_byte(b, 73730, 105) in
  let _s3 = buf_set_byte(b, 73731, 100) in
  let _s4 = buf_set_byte(b, 73732, 34) in
  let _s5 = buf_set_byte(b, 73733, 58) in
  let _s6 = buf_set_byte(b, 73734, 34) in
  let _s7 = buf_set_byte(b, 73735, 97) in
  let _s8 = buf_set_byte(b, 73736, 34) in
  let _s9 = buf_set_byte(b, 73737, 44) in
  let _sa = buf_set_byte(b, 73738, 34) in
  let _sb = buf_set_byte(b, 73739, 112) in
  let _sc = buf_set_byte(b, 73740, 97) in
  let _sd = buf_set_byte(b, 73741, 116) in
  let _se = buf_set_byte(b, 73742, 104) in
  let _sf = buf_set_byte(b, 73743, 34) in
  let _sg = buf_set_byte(b, 73744, 58) in
  let _sh = buf_set_byte(b, 73745, 34) in
  let _si = buf_set_byte(b, 73746, 102) in
  let _sj = buf_set_byte(b, 73747, 111) in
  let _sk = buf_set_byte(b, 73748, 111) in
  let _sl = buf_set_byte(b, 73749, 47) in
  let _sm = buf_set_byte(b, 73750, 98) in
  let _sn = buf_set_byte(b, 73751, 97) in
  let _so = buf_set_byte(b, 73752, 114) in
  let _sp = buf_set_byte(b, 73753, 46) in
  let _sq = buf_set_byte(b, 73754, 103) in
  let _sr = buf_set_byte(b, 73755, 115) in
  let _ss = buf_set_byte(b, 73756, 34) in
  let _st = buf_set_byte(b, 73757, 44) in
  let _su = buf_set_byte(b, 73758, 34) in
  let _sv = buf_set_byte(b, 73759, 115) in
  let _sw = buf_set_byte(b, 73760, 111) in
  let _sx = buf_set_byte(b, 73761, 117) in
  let _sy = buf_set_byte(b, 73762, 114) in
  let _sz = buf_set_byte(b, 73763, 99) in
  let _t0 = buf_set_byte(b, 73764, 101) in
  let _t1 = buf_set_byte(b, 73765, 95) in
  let _t2 = buf_set_byte(b, 73766, 98) in
  let _t3 = buf_set_byte(b, 73767, 121) in
  let _t4 = buf_set_byte(b, 73768, 116) in
  let _t5 = buf_set_byte(b, 73769, 101) in
  let _t6 = buf_set_byte(b, 73770, 115) in
  let _t7 = buf_set_byte(b, 73771, 34) in
  let _t8 = buf_set_byte(b, 73772, 58) in
  let _t9 = buf_set_byte(b, 73773, 52) in
  let _ta = buf_set_byte(b, 73774, 50) in
  let _tb = buf_set_byte(b, 73775, 125) in
  let t1 = (extract_path(b, 73728, 73776) == 1 && st_get(b, 5976) == 10 && buf_byte(b, 4352) == 102) ? 1 : 0 in
  let t2 = (extract_source_bytes(b, 73728, 73776) == 1 && st_get(b, 6012) == 42) ? 1 : 0 in
  // s3 = "x-parts/" (8 B at 4352)
  let _m0 = buf_set_byte(b, 4352, 120) in
  let _m1 = buf_set_byte(b, 4353, 45) in
  let _m2 = buf_set_byte(b, 4354, 112) in
  let _m3 = buf_set_byte(b, 4355, 97) in
  let _m4 = buf_set_byte(b, 4356, 114) in
  let _m5 = buf_set_byte(b, 4357, 116) in
  let _m6 = buf_set_byte(b, 4358, 115) in
  let _m7 = buf_set_byte(b, 4359, 47) in
  let t3 = path_is_mp(b, 8) == 1 ? 1 : 0 in
  // s4 = "../x" (4 B at 4352)
  let _p0 = buf_set_byte(b, 4352, 46) in
  let _p1 = buf_set_byte(b, 4353, 46) in
  let _p2 = buf_set_byte(b, 4354, 47) in
  let _p3 = buf_set_byte(b, 4355, 120) in
  let t4 = path_safe(b, 4) == 0 ? 1 : 0 in
  // s5 = "/x" (2 B at 4352)
  let _q0 = buf_set_byte(b, 4352, 47) in
  let _q1 = buf_set_byte(b, 4353, 120) in
  let t5 = path_safe(b, 2) == 0 ? 1 : 0 in
  let _in = s256_init(b) in
  let _fn = s256_final_hex(b) in
  let t6 = (buf_byte(b, 240) == 101 && buf_byte(b, 241) == 51 && buf_byte(b, 242) == 98 && buf_byte(b, 243) == 48) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _sa + _sb + _sc + _sd + _se + _sf + _sg + _sh + _si + _sj + _sk + _sl + _sm + _sn + _so + _sp + _sq + _sr + _ss + _st + _su + _sv + _sw + _sx + _sy + _sz + _t0 + _t1 + _t2 + _t3 + _t4 + _t5 + _t6 + _t7 + _t8 + _t9 + _ta + _tb + _m0 + _m1 + _m2 + _m3 + _m4 + _m5 + _m6 + _m7 + _p0 + _p1 + _p2 + _p3 + _q0 + _q1 + _in + _fn) & 0) in
  ok == 6 ? (
    let _w = sys_write(1, "PASSPORT_SELFTEST=PASS 6/6\n", 27) in
    0 + (_w & 0)
  ) : (
    let _w = sys_write(1, "PASSPORT_SELFTEST=FAIL\n", 23) in
    1 + (_w & 0)
  );

fn is_selftest(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101) ? 1 : 0;

effect(openat, read, close, getdents64, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let ac = cli_argc() in
  let b = sys_mmap_rw(2097152) in
  b <= 0 ? sys_exit(202) :
  let _is = init_strs(b) in
  ac == 1 ? sys_exit(run_verify_passport(b, b + 6320 + (_is & 0))) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(b) + (_is & 0)) :
  sys_exit(run_verify_passport(b, a1 + (_is & 0)));
