import "std/slice.gs";
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Pure-GS zero-libc Project Passport Integrity Verifier.
// Verifies single-file (size + SHA-256) and multi-part *-parts/ (aggregated *.gs size)
// entries in apps/pure-gs/gs.projects.jsonl under env -i PATH="" & seccomp-BPF.
// Zero direct recursion: all loops use iterate(...).
//
// Buffer layout inside sys_mmap_rw(2162688):
//   b +      0 ..   4095 : SHA-256 ctx (hex digest at b + 240 .. b + 303)
//   b +   4096 ..   4351 : stat buf (256 B)
//   b +   4352 ..   4863 : rel_path C-string (512 B)
//   b +   4864 ..   5375 : dir_path C-string (512 B)
//   b +   5376 ..   5887 : child_path C-string (512 B)
//   b +   5888 ..   5951 : expected 64-hex digest (64 B)
//   b +   5952 ..   6143 : state & scratch slots
//   b +   8192 ..  73727 : getdents64 buffer (65536 B)
//   b +  73728 .. 1122303 : passport jsonl buffer (max 1048576 B)
//   b + 1122304 ..2097151 : file read buffer (max 974848 B)

/// gs_passport_integrity: st get [effect(mmap)] (b, off) -> int = s256_get_u32(b, off);.
effect(mmap) fn st_get(b:int, off:int) -> int = s256_get_u32(b, off);

/// gs_passport_integrity: buf pack8 [effect(mmap)] (b, off, w, n) -> int =.

/// gs_passport_integrity: st set [effect(mmap)] (b, off, v) -> int = s256_set_u32(b, off, v);.
effect(mmap) fn st_set(b:int, off:int, v:int) -> int = s256_set_u32(b, off, v);

/// gs_passport_integrity: st inc [effect(mmap)] (b, off) -> int = s256_set_u32(b, off, s256_get_u32(b, off) + 1);.
effect(mmap) fn st_inc(b:int, off:int) -> int = s256_set_u32(b, off, s256_get_u32(b, off) + 1);

/// gs_passport_integrity: eq hex64 step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn eq_hex64_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 240 + i) == buf_byte(b, 5888 + i)) ? 1 : 0;

/// gs_passport_integrity: match lit step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn match_lit_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let pos = st_get(b, 6040) in
  let s = rd_u64_le(b, 6032) in
  buf_byte(b, pos + i) == buf_byte(s, i) ? 1 : 0;

/// gs_passport_integrity: match lit [effect(mmap)] (b, pos, lim, s, ...) -> int =.
effect(mmap) fn match_lit(b:int, pos:int, lim:int, s:int, slen:int) -> int =
  (pos + slen > lim) ? 0 :
  let _p = st_set(b, 6040, pos) in
  let _s = wr_u64_le(b, 6032, s) in
  iterate(match_lit_step, slen, 1, b) + ((_p + _s) & 0);

/// gs_passport_integrity: find lit step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn find_lit_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = st_get(b, 6048) in
  let end = st_get(b, 6052) in
  let slen = st_get(b, 6044) in
  let s = rd_u64_le(b, 6032) in
  let pos = start + i in
  (pos + slen > end) ? (0 - 1) :
  buf_byte(b, pos) != buf_byte(s, 0) ? (0 - 1) :
  match_lit(b, pos, end, s, slen) == 1 ? pos : (0 - 1);

/// gs_passport_integrity: find lit [effect(mmap)] (b, start, end, s, ...) -> int =.
effect(mmap) fn find_lit(b:int, start:int, end:int, s:int, slen:int) -> int =
  let span = end - start - slen + 1 in
  span <= 0 ? (0 - 1) :
  let _a = st_set(b, 6048, start) in
  let _e = st_set(b, 6052, end) in
  let _l = st_set(b, 6044, slen) in
  let _s = wr_u64_le(b, 6032, s) in
  iterate(find_lit_step, span, 0 - 1, b) + ((_a + _e + _l + _s) & 0);

/// gs_passport_integrity: find nl step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn find_nl_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = st_get(b, 6048) in
  buf_byte(b, start + i) == 10 ? (start + i) : (0 - 1);

/// gs_passport_integrity: find nl [effect(mmap)] (b, start, end) -> int =.
effect(mmap) fn find_nl(b:int, start:int, end:int) -> int =
  let span = end - start in
  span <= 0 ? (0 - 1) :
  let _a = st_set(b, 6048, start) in
  iterate(find_nl_step, span, 0 - 1, b) + (_a & 0);

/// gs_passport_integrity: gpiw16 fmt u64 step [effect(mmap)] (v, i, b) -> int =.
effect(mmap) fn gpiw16_fmt_u64_step(v:int, i:int, b:int) -> int =
  v == 0 ? 0 :
  let _w = buf_set_byte(b, 6131 - i, 48 + (v % 10)) in
  (v / 10) + (_w & 0);

/// gs_passport_integrity: fmt u64 len step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn fmt_u64_len_step(acc:int, i:int, b:int) -> int =
  buf_byte(b, 6131 - i) == 0 ? acc : (i + 1);

/// gs_passport_integrity: write u64 [effect(write, mmap)] (b, v) -> int =.
effect(write, mmap) fn write_u64(b:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) :
  let _z0 = wr_u64_le(b, 6112, 0) in
  let _z1 = wr_u64_le(b, 6120, 0) in
  let _z2 = wr_u64_le(b, 6128, 0) in
  let _f = iterate(gpiw16_fmt_u64_step, 20, v, b) in
  let dlen = iterate(fmt_u64_len_step, 20, 0, b) in
  sys_write(1, b + 6132 - dlen, dlen) + ((_z0 + _z1 + _z2 + _f) & 0);

/// gs_passport_integrity: init strs [effect(mmap)] (b) -> int =.
effect(mmap) fn init_strs(b:int) -> int =
  // 6144: "-parts/" (7)
  let _a6 = bslice_pack8(b, 6144, 13356267877789741, 7) in
  // 6160: "\"parts\":[\"" (10)
  let _b9_u0 = bslice_pack8(b, 6160, 4189037547380371490, 8) in
  let _b9 = bslice_pack8(b, 6168, 8795, 2) in
  // 6176: "]" (1), 6192: "," (1), 6240: "\"" (1), 6256: ".." (2)
  let _c0 = buf_set_byte(b, 6176, 93) in
  let _c1 = buf_set_byte(b, 6192, 44) in
  let _c2 = buf_set_byte(b, 6240, 34) in
  let _c4 = bslice_pack8(b, 6256, 11822, 2) in
  // 6208: "\"id\":\"" (6)
  let _d5 = bslice_pack8(b, 6208, 37633080453410, 6) in
  // 6224: "\",\"path\":\"" (10)
  let _e9_u0 = bslice_pack8(b, 6224, 2479359556709395490, 8) in
  let _e9 = bslice_pack8(b, 6232, 8762, 2) in
  // 6272: "\"source_bytes\":" (15)
  let _fe_u0 = bslice_pack8(b, 6272, 6874009749498589986, 8) in
  let _fe = bslice_pack8(b, 6280, 16363427667933538, 7) in
  // 6288: "\"source_sha256\":\"" (17)
  let _gg_u0 = bslice_pack8(b, 6288, 6874009749498589986, 8) in
  let _gg_u1 = bslice_pack8(b, 6296, 4188970205514393715, 8) in
  let _gg = bslice_pack8(b, 6304, 34, 1) in
  // 6320: "apps/pure-gs/gs.projects.jsonl\0" (31)
  let _hu_u0 = bslice_pack8(b, 6320, 8247621641701453921, 8) in
  let _hu_u1 = bslice_pack8(b, 6328, 3347132401563676005, 8) in
  let _hu_u2 = bslice_pack8(b, 6336, 8319383698888684144, 8) in
  let _hu = bslice_pack8(b, 6344, 119221572037166, 7) in
  ((_a6 + _b9_u0 + _b9 + _c0 + _c1 + _c2 + _c4 + _d5 + _e9_u0 + _e9 + _fe_u0 + _fe + _gg_u0 + _gg_u1 + _gg + _hu_u0 + _hu_u1 + _hu_u2 + _hu) & 0);

/// gs_passport_integrity: path is mp [effect(mmap)] (b, plen) -> int =.
effect(mmap) fn path_is_mp(b:int, plen:int) -> int =
  find_lit(b, 4352, 4352 + plen, b + 6144, 7) >= 0 ? 1 : 0;

/// gs_passport_integrity: line has multi parts [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn line_has_multi_parts(b:int, ls:int, le:int) -> int =
  let p = find_lit(b, ls, le, b + 6160, 10) in
  p < 0 ? 0 :
  let rb = find_lit(b, p + 10, le, b + 6176, 1) in
  rb < 0 ? 0 :
  find_lit(b, p + 10, rb, b + 6192, 1) >= 0 ? 1 : 0;

/// gs_passport_integrity: copy path step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn copy_path_step(acc:int, i:int, b:int) -> int =
  let ps = st_get(b, 6056) in
  let _w = buf_set_byte(b, 4352 + i, buf_byte(b, ps + i)) in
  acc + (_w & 0);

/// gs_passport_integrity: extract path [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn extract_path(b:int, ls:int, le:int) -> int =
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

/// gs_passport_integrity: path safe [effect(mmap)] (b, plen) -> int =.
effect(mmap) fn path_safe(b:int, plen:int) -> int =
  (plen <= 0 || buf_byte(b, 4352) == 47) ? 0 :
  find_lit(b, 4352, 4352 + plen, b + 6256, 2) >= 0 ? 0 : 1;

/// gs_passport_integrity: parse dec step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn parse_dec_step(acc:int, i:int, b:int) -> int =
  st_get(b, 6060) == 1 ? acc :
  let c = buf_byte(b, st_get(b, 6056) + i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) :
  let _d = st_set(b, 6060, 1) in
  acc + (_d & 0);

/// gs_passport_integrity: extract source bytes [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn extract_source_bytes(b:int, ls:int, le:int) -> int =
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

/// gs_passport_integrity: copy hex step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn copy_hex_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let c = buf_byte(b, st_get(b, 6056) + i) in
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? (
    let _w = buf_set_byte(b, 5888 + i, c) in
    1 + (_w & 0)
  ) : 0;

/// gs_passport_integrity: extract source sha [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn extract_source_sha(b:int, ls:int, le:int) -> int =
  let p = find_lit(b, ls, le, b + 6288, 17) in
  p < 0 ? (st_set(b, 6020, 0) & 0) :
  let hs = p + 17 in
  (hs + 64 > le) ? (st_set(b, 6020, 0) & 0) :
  let _p = st_set(b, 6056, hs) in
  let ok = iterate(copy_hex_step, 64, 1, b) in
  let _u = st_set(b, 6020, ok) in
  ok + ((_p + _u) & 0);

/// gs_passport_integrity: last slash step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn last_slash_step(acc:int, i:int, b:int) -> int =
  buf_byte(b, 4352 + i) == 47 ? i : acc;

/// gs_passport_integrity: copy dir step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn copy_dir_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 4864 + i, buf_byte(b, 4352 + i)) in
  acc + (_w & 0);

/// gs_passport_integrity: set dir from path [effect(mmap)] (b, is_dir) -> int =.
effect(mmap) fn set_dir_from_path(b:int, is_dir:int) -> int =
  let plen = st_get(b, 5976) in
  let dlen = is_dir == 1 ? plen : iterate(last_slash_step, plen, 0, b) in
  dlen <= 0 ? (
    let _w1 = bslice_pack8(b, 4864, 46, 2) in
    st_set(b, 5980, 1) + ((_w1) & 0)
  ) : (
    let _c = iterate(copy_dir_step, dlen, 0, b) in
    let _z = buf_set_byte(b, 4864 + dlen, 0) in
    let _l = st_set(b, 5980, dlen) in
    dlen + ((_c + _z + _l) & 0)
  );

/// gs_passport_integrity: copy child dir step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn copy_child_dir_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 5376 + i, buf_byte(b, 4864 + i)) in
  acc + (_w & 0);

/// gs_passport_integrity: copy child name step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn copy_child_name_step(acc:int, i:int, b:int) -> int =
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

/// gs_passport_integrity: ends with gs (nptr, nlen) -> int =.
fn ends_with_gs(nptr:int, nlen:int) -> int =
  (nlen >= 3 && buf_byte(nptr, nlen - 3) == 46 && buf_byte(nptr, nlen - 2) == 103 && buf_byte(nptr, nlen - 1) == 115) ? 1 : 0;

/// gs_passport_integrity: dent step [effect(openat, close, mmap)] (sum, iter, b) -> int =.
effect(openat, close, mmap) fn dent_step(sum:int, iter:int, b:int) -> int =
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
    let fd = sys_openat(0 - 100, b + 5376 + ((_c0 + _sl + _o + _np + _dn + _ps) & 0), 131072, 0) in
    let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
    let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
    let sz = (fst == 0 && (mode / 4096) % 16 == 8) ? rd_u64_le(b, 4096 + 48) : 0 in
    let _cl = fd >= 0 ? sys_close(fd) : 0 in
    sum + sz + (_cl & 0)
  ) : sum;

/// gs_passport_integrity: sum dir step [effect(openat, close, getdents64, mmap)] (sum, iter, b) -> int =.
effect(openat, close, getdents64, mmap) fn sum_dir_step(sum:int, iter:int, b:int) -> int =
  st_get(b, 6088) == 1 ? sum :
  let dfd = st_get(b, 6084) in
  let nr = sys_getdents64(dfd, b + 8192, 65536) in
  nr <= 0 ? (st_set(b, 6088, 1) & 0) + sum :
  let _p = st_set(b, 6072, 0) in
  let _n = st_set(b, 6076, nr) in
  let _d = st_set(b, 6080, 0) in
  iterate(dent_step, 2048, sum, b) + ((_p + _n + _d) & 0);

/// gs_passport_integrity: sum mp dir [effect(openat, close, getdents64, mmap)] (b, is_dir) -> int =.
effect(openat, close, getdents64, mmap) fn sum_mp_dir(b:int, is_dir:int) -> int =
  let _d = set_dir_from_path(b, is_dir) in
  let dfd = sys_openat(0 - 100, b + 4864 + (_d & 0), 65536, 0) in
  dfd < 0 ? (0 - 1) :
  let _fd = st_set(b, 6084, dfd) in
  let _dn = st_set(b, 6088, 0) in
  let total = iterate(sum_dir_step, 64, 0, b) in
  let _cl = sys_close(dfd) in
  total + ((_fd + _dn + _cl) & 0);

/// gs_passport_integrity: hash chunk step [effect(read, mmap)] (tot, iter, b) -> int =.
effect(read, mmap) fn hash_chunk_step(tot:int, iter:int, b:int) -> int =
  st_get(b, 6108) == 1 ? tot :
  let fd = st_get(b, 6104) in
  let nr = sys_read(fd, b + 1122304, 65536) in
  nr <= 0 ? (st_set(b, 6108, 1) & 0) + tot :
  let _u = s256_update(b, b + 1122304, nr) in
  tot + nr + (_u & 0);

/// gs_passport_integrity: hash single file [effect(openat, read, close, mmap)] (b, path) -> int =.
effect(openat, read, close, mmap) fn hash_single_file(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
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

/// gs_passport_integrity: verify one line [effect(openat, read, close, getdents64, write, mmap)] (b, ls, le) -> int =.
effect(openat, read, close, getdents64, write, mmap) fn verify_one_line(b:int, ls:int, le:int) -> int =
  (le <= ls) ? 0 :
  let _ne = st_inc(b, 5952) in
  let _hd = line_desc_min(b, ls, le, 35) == 1 ? st_inc(b, 5972) : 0 in
  let _hc = line_ctx_min(b, ls, le, 35) == 1 ? st_inc(b, 6024) : 0 in
  let _dc = record_ctx_hash_dup(b, ls, le) == 1 ? st_inc(b, 6028) : 0 in
  let okp = extract_path(b, ls, le) in
  let plen = st_get(b, 5976) in
  (okp == 0 || path_safe(b, plen) == 0) ? (
    let _m = st_inc(b, 5964) in
    let _w = sys_write(2, "PASSPORT_MISSING\n", 17) in
    1 + ((_ne + _m + _w) & 0)
  ) :
  let fd = sys_openat(0 - 100, b + 4352, 131072, 0) in
  fd < 0 ? (
    let _m = st_inc(b, 5964) in
    let _w = sys_write(2, "PASSPORT_MISSING ", 17) + sys_write(2, b + 4352, plen) + sys_write(2, "\n", 1) in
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
      let _w = sys_write(2, "PASSPORT_DRIFT_MP ", 18) + sys_write(2, b + 4352, plen) + sys_write(2, "\n", 1) in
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
      let _w = sys_write(2, "PASSPORT_DRIFT ", 15) + sys_write(2, b + 4352, plen) + sys_write(2, "\n", 1) in
      1 + ((_cs + _d + _w + _cl0 + _eb + _es) & 0)
    ) : ((_cs + _cl0 + _eb + _es) & 0)
  );


/// gs_passport_integrity: field value nonempty after colon [effect(mmap)] (b, p, le) -> int =.
effect(mmap) fn field_val_nonempty(b:int, p:int, le:int) -> int =
  let q0 = (p < le && (buf_byte(b, p) == 32 || buf_byte(b, p) == 9)) ? (p + 1) : p in
  let q1 = (q0 < le && (buf_byte(b, q0) == 32 || buf_byte(b, q0) == 9)) ? (q0 + 1) : q0 in
  let q2 = (q1 < le && (buf_byte(b, q1) == 32 || buf_byte(b, q1) == 9)) ? (q1 + 1) : q1 in
  (q2 + 1 < le && buf_byte(b, q2) == 34 && buf_byte(b, q2 + 1) != 34) ? 1 : 0;

/// gs_passport_integrity: find closing quote step [effect(mmap)] (pos, i, b) -> int =.
effect(mmap) fn find_qend_step(pos:int, i:int, b:int) -> int =
  pos >= 0 ? pos :
  let cur = st_get(b, 6112) + i in
  let le = st_get(b, 6116) in
  cur >= le ? (0 - 2) :
  let c = buf_byte(b, cur) in
  let esc = st_get(b, 6120) in
  esc == 1 ? ((st_set(b, 6120, 0) & 0) + pos) :
  c == 92 ? ((st_set(b, 6120, 1) & 0) + pos) :
  c == 34 ? cur : pos;

/// gs_passport_integrity: measure JSON string value length after colon [effect(mmap)] (b, p, le) -> int =.
effect(mmap) fn field_val_len(b:int, p:int, le:int) -> int =
  let q0 = (p < le && (buf_byte(b, p) == 32 || buf_byte(b, p) == 9)) ? (p + 1) : p in
  let q1 = (q0 < le && (buf_byte(b, q0) == 32 || buf_byte(b, q0) == 9)) ? (q0 + 1) : q0 in
  let q2 = (q1 < le && (buf_byte(b, q1) == 32 || buf_byte(b, q1) == 9)) ? (q1 + 1) : q1 in
  (q2 + 1 >= le || buf_byte(b, q2) != 34) ? (0 - 1) :
  let vs = q2 + 1 in
  let _s0 = st_set(b, 6112, vs) in
  let _s1 = st_set(b, 6116, le) in
  let _s2 = st_set(b, 6120, 0) in
  let ve = iterate(find_qend_step, 4096, 0 - 1, b) in
  ve >= vs ? (ve - vs) + ((_s0 + _s1 + _s2) & 0) : (0 - 1) + ((_s0 + _s1 + _s2) & 0);

/// gs_passport_integrity: line has description of at least min_len [effect(mmap)] (b, ls, le, min_len) -> int =.
effect(mmap) fn line_desc_min(b:int, ls:int, le:int, min_len:int) -> int =
  let _w = bslice_pack8(b, 72000, 8100131176265901090, 8) + bslice_pack8(b, 72008, 63919556094324, 6) in
  let idx = find_lit(b, ls, le, b + 72000, 14) in
  let vlen = idx >= 0 ? field_val_len(b, idx + 14, le) : (0 - 1) in
  (vlen >= min_len ? 1 : 0) + (_w & 0);

/// gs_passport_integrity: line has context of at least min_len [effect(mmap)] (b, ls, le, min_len) -> int =.
effect(mmap) fn line_ctx_min(b:int, ls:int, le:int, min_len:int) -> int =
  let _w = bslice_pack8(b, 72032, 8392569456348324642, 8) + bslice_pack8(b, 72040, 14882, 2) in
  let idx = find_lit(b, ls, le, b + 72032, 10) in
  let vlen = idx >= 0 ? field_val_len(b, idx + 10, le) : (0 - 1) in
  (vlen >= min_len ? 1 : 0) + (_w & 0);

/// gs_passport_integrity: line has description [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn line_has_desc(b:int, ls:int, le:int) -> int =
  line_desc_min(b, ls, le, 1);

/// gs_passport_integrity: line has context [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn line_has_ctx(b:int, ls:int, le:int) -> int =
  line_ctx_min(b, ls, le, 1);

/// gs_passport_integrity: context hash h1 step [effect(mmap)] (h, i, b) -> int =.
effect(mmap) fn ctx_h1_step(h:int, i:int, b:int) -> int =
  i >= st_get(b, 6140) ? h :
  let c = buf_byte(b, st_get(b, 6112) + i) in
  ((h * 131 + c + 1) & 4611686018427387903);

/// gs_passport_integrity: context hash h2 step [effect(mmap)] (h, i, b) -> int =.
effect(mmap) fn ctx_h2_step(h:int, i:int, b:int) -> int =
  i >= st_get(b, 6140) ? h :
  let c = buf_byte(b, st_get(b, 6112) + i) in
  ((h * 257 + c + 17) & 4611686018427387903);

/// gs_passport_integrity: context seen linear scan step [effect(mmap)] (found, i, b) -> int =.
effect(mmap) fn ctx_seen_step(found:int, i:int, b:int) -> int =
  found == 1 ? 1 :
  i >= st_get(b, 6136) ? 0 :
  let off = 2097168 + i * 16 in
  (rd_u64_le(b, off) == rd_u64_le(b, 2097152) && rd_u64_le(b, off + 8) == rd_u64_le(b, 2097160)) ? 1 : 0;

/// gs_passport_integrity: record context hash and return 1 if duplicate [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn record_ctx_hash_dup(b:int, ls:int, le:int) -> int =
  let _w = bslice_pack8(b, 72032, 8392569456348324642, 8) + bslice_pack8(b, 72040, 14882, 2) in
  let idx = find_lit(b, ls, le, b + 72032, 10) in
  idx < 0 ? 0 + (_w & 0) :
  let vlen = field_val_len(b, idx + 10, le) in
  vlen <= 0 ? 0 + (_w & 0) :
  let _sl = st_set(b, 6140, vlen) in
  let h1 = iterate(ctx_h1_step, 4096, 1469598103, b) in
  let h2 = iterate(ctx_h2_step, 4096, 2166136261, b) in
  let _sh1 = wr_u64_le(b, 2097152, h1) in
  let _sh2 = wr_u64_le(b, 2097160, h2) in
  let cnt = st_get(b, 6136) in
  let seen = iterate(ctx_seen_step, 2048, 0, b) in
  seen == 1 ? 1 + ((_w + _sl + _sh1 + _sh2) & 0) :
  cnt >= 2048 ? 0 + ((_w + _sl + _sh1 + _sh2) & 0) :
  let off = 2097168 + cnt * 16 in
  let _w1 = wr_u64_le(b, off, h1) in
  let _w2 = wr_u64_le(b, off + 8, h2) in
  let _wc = st_set(b, 6136, cnt + 1) in
  0 + ((_w + _sl + _sh1 + _sh2 + _w1 + _w2 + _wc) & 0);

/// gs_passport_integrity: scan line step [effect(openat, read, close, getdents64, write, mmap)] (acc, iter, b) -> int =.
effect(openat, read, close, getdents64, write, mmap) fn scan_line_step(acc:int, iter:int, b:int) -> int =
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

/// gs_passport_integrity: passport passes (n, m, d, desc_n, ctx_n, dup_ctx) -> int =.
fn passport_passes(n:int, m:int, d:int, desc_n:int, ctx_n:int, dup_ctx:int) -> int =
  (n > 0 && m == 0 && d == 0 && desc_n == n && ctx_n == n && dup_ctx == 0) ? 1 : 0;

/// gs_passport_integrity: run verify passport [effect(openat, read, close, getdents64, write, mmap)] (b, path) -> int =.
effect(openat, read, close, getdents64, write, mmap) fn run_verify_passport(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (
    let _w = sys_write(2, "PASSPORT_OPEN_FAIL\n", 19) in
    1 + (_w & 0)
  ) :
  let fst = sys_fstat(fd, b + 4096) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 1048576) ? 1 : 0 in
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
  let _z5 = st_set(b, 5972, 0) in
  let _z6 = st_set(b, 6024, 0) in
  let _z7 = st_set(b, 6028, 0) in
  let _z8 = st_set(b, 6136, 0) in
  let _sp = st_set(b, 6092, 0) in
  let _st = st_set(b, 6096, got) in
  let _sd = st_set(b, 6100, 0) in
  let _sc = iterate(scan_line_step, 4096, 0, b) in
  let n = st_get(b, 5952) in
  let cs = st_get(b, 5956) in
  let cm = st_get(b, 5960) in
  let m = st_get(b, 5964) in
  let d = st_get(b, 5968) in
  let desc_n = st_get(b, 5972) in
  let ctx_n = st_get(b, 6024) in
  let dup_ctx = st_get(b, 6028) in
  let pass = passport_passes(n, m, d, desc_n, ctx_n, dup_ctx) in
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
  let _s5 = sys_write(1, " described=", 11) in
  let _w6 = write_u64(b, st_get(b, 5972)) in
  let _s6 = sys_write(1, " contextual=", 12) in
  let _w7 = write_u64(b, st_get(b, 6024)) in
  let _s7 = sys_write(1, " dup_ctx=", 9) in
  let _w8 = write_u64(b, dup_ctx) in
  let _nl = sys_write(1, "\n", 1) in
  pass == 1 ? (0 + ((_h + _w1 + _s1 + _w2 + _s2 + _w3 + _s3 + _w4 + _s4 + _w5 + _s5 + _w6 + _s6 + _w7 + _s7 + _w8 + _nl + _sc + _z5 + _z6 + _z7 + _z8) & 0)) : 1;

/// gs_passport_integrity: copy lit step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn copy_lit_step(acc:int, i:int, b:int) -> int =
  let off = st_get(b, 6056) in
  let s = rd_u64_le(b, 6032) in
  let _w = buf_set_byte(b, off + i, buf_byte(s, i)) in
  acc + (_w & 0);

/// gs_passport_integrity: copy lit [effect(mmap)] (b, off, s, len) -> int =.
effect(mmap) fn copy_lit(b:int, off:int, s:int, len:int) -> int =
  let _o = st_set(b, 6056, off) in
  let _s = wr_u64_le(b, 6032, s) in
  let _c = iterate(copy_lit_step, len, 0, b) in
  len + ((_o + _s + _c) & 0);

/// gs_passport_integrity: run selftest [effect(write, mmap)] (b) -> int =.
effect(write, mmap) fn run_selftest(b:int) -> int =
  // s1 = "{\"id\":\"a\",\"path\":\"foo/bar.gs\",\"source_bytes\":42}" (46 B at 73728)
  let _tb_u0 = bslice_pack8(b, 73728, 6999220690275082875, 8) in
  let _tb_u1 = bslice_pack8(b, 73736, 2479359556709395490, 8) in
  let _tb_u2 = bslice_pack8(b, 73744, 7017223325053493818, 8) in
  let _tb_u3 = bslice_pack8(b, 73752, 8296241990046527090, 8) in
  let _tb_u4 = bslice_pack8(b, 73760, 8746658315371705711, 8) in
  let _tb = bslice_pack8(b, 73768, 9021330427867260276, 8) in
  let t1 = (extract_path(b, 73728, 73776) == 1 && st_get(b, 5976) == 10 && buf_byte(b, 4352) == 102) ? 1 : 0 in
  let t2 = (extract_source_bytes(b, 73728, 73776) == 1 && st_get(b, 6012) == 42) ? 1 : 0 in
  // s3 = "x-parts/" (8 B at 4352)
  let _m7 = bslice_pack8(b, 4352, 3419204576714173816, 8) in
  let t3 = path_is_mp(b, 8) == 1 ? 1 : 0 in
  // s4 = "../x" (4 B at 4352)
  let _p3 = bslice_pack8(b, 4352, 2016357934, 4) in
  let t4 = path_safe(b, 4) == 0 ? 1 : 0 in
  // s5 = "/x" (2 B at 4352)
  let _q1 = bslice_pack8(b, 4352, 30767, 2) in
  let t5 = path_safe(b, 2) == 0 ? 1 : 0 in
  let _in = s256_init(b) in
  let _fn = s256_final_hex(b) in
  let t6 = ((buf_u64(b, 240) & 4294967295) == 811742053) ? 1 : 0 in
  let _td = bslice_pack8(b, 73800, 7598244868600898171, 8) + bslice_pack8(b, 73808, 2466321603649696880, 8) + bslice_pack8(b, 73816, 8389765627403575928, 8) + bslice_pack8(b, 73824, 2484054302553045093, 8) + bslice_pack8(b, 73832, 125, 1) in
  let t7 = (line_has_desc(b, 73800, 73833) == 1 && line_has_ctx(b, 73800, 73833) == 1 && line_has_desc(b, 73728, 73776) == 0 && line_has_ctx(b, 73728, 73776) == 0) ? 1 : 0 in
  let t8 = (passport_passes(105, 0, 0, 105, 105, 0) == 1 && passport_passes(105, 0, 0, 105, 105, 1) == 0 && passport_passes(105, 0, 0, 104, 105, 0) == 0 && passport_passes(105, 0, 0, 105, 104, 0) == 0 && passport_passes(105, 0, 1, 105, 105, 0) == 0 && passport_passes(105, 1, 0, 105, 105, 0) == 0 && passport_passes(0, 0, 0, 0, 0, 0) == 0) ? 1 : 0 in
  let _te = bslice_pack8(b, 73840, 7598244868600898171, 8) + bslice_pack8(b, 73848, 2466321603649696880, 8) + bslice_pack8(b, 73856, 7310589519812766754, 8) + bslice_pack8(b, 73864, 35221902488401016, 7) in
  let t9 = (line_has_desc(b, 73840, 73871) == 0 && line_has_ctx(b, 73840, 73871) == 0) ? 1 : 0 in
  let _t10_0 = bslice_pack8(b, 73880, 8392569456348324642, 8) + bslice_pack8(b, 73888, 7016996765289298466, 8) + bslice_pack8(b, 73896, 7016996765293437281, 8) + bslice_pack8(b, 73904, 7016996765293437281, 8) + bslice_pack8(b, 73912, 7016996765293437281, 8) + bslice_pack8(b, 73920, 37801640943969, 6) in
  let t10a = line_ctx_min(b, 73880, 73926, 35) in
  let _t10_1 = buf_set_byte(b, 73925, 97) + buf_set_byte(b, 73926, 34) in
  let t10b = line_ctx_min(b, 73880, 73927, 35) in
  let t10 = (t10a == 0 && t10b == 1) ? 1 : 0 in
  let _t11_0 = st_set(b, 6136, 0) in
  let t11a = record_ctx_hash_dup(b, 73880, 73927) in
  let t11b = record_ctx_hash_dup(b, 73880, 73927) in
  let _t11_1 = buf_set_byte(b, 73925, 98) in
  let t11c = record_ctx_hash_dup(b, 73880, 73927) in
  let t11 = (t11a == 0 && t11b == 1 && t11c == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + ((_tb_u0 + _tb_u1 + _tb_u2 + _tb_u3 + _tb_u4 + _tb + _m7 + _p3 + _q1 + _in + _fn + _td + _te + _t10_0 + _t10_1 + _t11_0 + _t11_1) & 0) in
  ok == 11 ? (
    let _w = sys_write(1, "PASSPORT_SELFTEST=PASS 11/11\n", 29) in
    0 + (_w & 0)
  ) : (
    let _w = sys_write(1, "PASSPORT_SELFTEST=FAIL\n", 23) in
    1 + (_w & 0)
  );

/// gs_passport_integrity: is selftest (p) -> int =.
fn is_selftest(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101
    && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 102
    && ((buf_byte(p, 6) == 116 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 115 && buf_byte(p, 9) == 116 && buf_byte(p, 10) == 0)
      || (buf_byte(p, 6) == 45 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 101 && buf_byte(p, 9) == 115 && buf_byte(p, 10) == 116 && buf_byte(p, 11) == 0))) ? 1 : 0;


/// gs_passport_integrity: is sync by id flag (p) -> int =.
fn is_sync_by_id(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 121
    && buf_byte(p, 4) == 110 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 98
    && buf_byte(p, 8) == 121 && buf_byte(p, 9) == 45 && buf_byte(p, 10) == 105 && buf_byte(p, 11) == 100
    && buf_byte(p, 12) == 0) ? 1 : 0;

/// gs_passport_integrity: cstr len step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn cstr_len_step(acc:int, i:int, b:int) -> int =
  st_get(b, 6060) == 1 ? acc :
  let p = rd_u64_le(b, 6032) in
  buf_byte(p, i) == 0 ? ((st_set(b, 6060, 1) & 0) + acc) : (i + 1);

/// gs_passport_integrity: cstr len [effect(mmap)] (b, p, maxn) -> int =.
effect(mmap) fn cstr_len(b:int, p:int, maxn:int) -> int =
  let _p = wr_u64_le(b, 6032, p) in
  let _d = st_set(b, 6060, 0) in
  iterate(cstr_len_step, maxn, 0, b) + ((_p + _d) & 0);

/// gs_passport_integrity: eq slice cstr step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn eq_slice_cstr_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let off = st_get(b, 6056) in
  let p = rd_u64_le(b, 6032) in
  buf_byte(b, off + i) == buf_byte(p, i) ? 1 : 0;

/// gs_passport_integrity: eq slice cstr [effect(mmap)] (b, off, slen, p, plen) -> int =.
effect(mmap) fn eq_slice_cstr(b:int, off:int, slen:int, p:int, plen:int) -> int =
  slen != plen ? 0 :
  slen == 0 ? 1 :
  let _o = st_set(b, 6056, off) in
  let _p = wr_u64_le(b, 6032, p) in
  iterate(eq_slice_cstr_step, slen, 1, b) + ((_o + _p) & 0);

/// gs_passport_integrity: copy id step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn copy_id_step(acc:int, i:int, b:int) -> int =
  let ps = st_get(b, 6056) in
  let _w = buf_set_byte(b, 7424 + i, buf_byte(b, ps + i)) in
  acc + (_w & 0);

/// gs_passport_integrity: extract id [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn extract_id(b:int, ls:int, le:int) -> int =
  let idp = find_lit(b, ls, le, b + 6208, 6) in
  idp < 0 ? 0 :
  let is = idp + 6 in
  let ie = find_lit(b, is, le, b + 6240, 1) in
  let ilen = ie - is in
  (ie < 0 || ilen <= 0 || ilen >= 500) ? 0 :
  let _p = st_set(b, 6056, is) in
  let _c = iterate(copy_id_step, ilen, 0, b) in
  let _z = buf_set_byte(b, 7424 + ilen, 0) in
  let _l = st_set(b, 8048, ilen) in
  1 + ((_p + _c + _z + _l) & 0);

/// gs_passport_integrity: copy match path step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn copy_match_path_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 6912 + i, buf_byte(b, 4352 + i)) in
  acc + (_w & 0);

/// gs_passport_integrity: sync one line [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn sync_one_line(b:int, ls:int, le:int) -> int =
  (le <= ls || buf_byte(b, ls) != 123) ? 0 :
  let _dc = record_ctx_hash_dup(b, ls, le) in
  let _dci = _dc == 1 ? st_inc(b, 8016) : 0 in
  let hp = extract_path(b, ls, le) in
  hp == 0 ? ((_dc + _dci) & 0) :
  let plen = st_get(b, 5976) in
  let hi = extract_id(b, ls, le) in
  let ilen = st_get(b, 8048) in
  let tp = rd_u64_le(b, 8032) in
  let tlen = st_get(b, 7976) in
  let mp_match = eq_slice_cstr(b, 4352, plen, tp, tlen) in
  let id_match = (mp_match == 0 && hi == 1) ? eq_slice_cstr(b, 7424, ilen, tp, tlen) : 0 in
  (mp_match == 0 && id_match == 0) ? ((_dc + _dci) & 0) :
  let _mc = st_inc(b, 7936) in
  let _s1 = st_set(b, 7940, ls) in
  let _s2 = st_set(b, 7944, le) in
  let _s3 = st_set(b, 7948, plen) in
  let _cm = iterate(copy_match_path_step, plen, 0, b) in
  let _cz = buf_set_byte(b, 6912 + plen, 0) in
  let is_mp = (path_is_mp(b, plen) == 1 || line_has_multi_parts(b, ls, le) == 1) ? 1 : 0 in
  let _s4 = st_set(b, 7952, is_mp) in
  let dok = (line_has_desc(b, ls, le) == 1 && line_has_ctx(b, ls, le) == 1) ? 1 : 0 in
  let _s5 = st_set(b, 7956, dok) in
  let _eb = extract_source_bytes(b, ls, le) in
  let _s6 = st_set(b, 8008, st_get(b, 6016)) in
  let _s7 = st_set(b, 8004, st_get(b, 6012)) in
  let _es = extract_source_sha(b, ls, le) in
  let _s8 = st_set(b, 8012, st_get(b, 6020)) in
  1 + ((_dc + _dci + _mc + _s1 + _s2 + _s3 + _cm + _cz + _s4 + _s5 + _eb + _s6 + _s7 + _es + _s8) & 0);

/// gs_passport_integrity: sync scan step [effect(mmap)] (acc, iter, b) -> int =.
effect(mmap) fn sync_scan_step(acc:int, iter:int, b:int) -> int =
  st_get(b, 7992) == 1 ? acc :
  let pos = st_get(b, 7996) in
  let total = st_get(b, 8000) in
  pos >= total ? (st_set(b, 7992, 1) & 0) + acc :
  let nl = find_nl(b, 73728 + pos, 73728 + total) in
  let le = nl >= 0 ? nl : (73728 + total) in
  let _v = sync_one_line(b, 73728 + pos, le) in
  let next_pos = nl >= 0 ? (nl - 73728 + 1) : total in
  let _np = st_set(b, 7996, next_pos) in
  acc + ((_v + _np) & 0);

/// gs_passport_integrity: count dec digits step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn count_dec_digits_step(acc:int, i:int, b:int) -> int =
  st_get(b, 6060) == 1 ? acc :
  let c = buf_byte(b, st_get(b, 6056) + i) in
  (c >= 48 && c <= 57) ? (i + 1) : ((st_set(b, 6060, 1) & 0) + acc);

/// gs_passport_integrity: build tmp path step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn build_tmp_path_step(acc:int, i:int, b:int) -> int =
  let p = rd_u64_le(b, 8040) in
  let _w = buf_set_byte(b, 6400 + i, buf_byte(p, i)) in
  acc + (_w & 0);

/// gs_passport_integrity: sync path safe [effect(mmap)] (b, tlen) -> int =.
effect(mmap) fn sync_path_safe(b:int, tlen:int) -> int =
  let tp = rd_u64_le(b, 8032) in
  (tlen <= 0 || tlen >= 500 || buf_byte(tp, 0) == 47) ? 0 :
  let _c = iterate(copy_match_path_step, 0, 0, b) in
  let _s = wr_u64_le(b, 6032, tp) in
  let _l = st_set(b, 6044, 2) in
  let _e = st_set(b, 6048, 0) in
  (find_lit(b, 4352, 4352 + 0, b + 6256, 2) >= 0 ? 0 : 1) + ((_c + _s + _l + _e) & 0);

/// gs_passport_integrity: write sync file [effect(openat, write, fsync, close, rename, unlinkat, mmap)] (b, total, sb_vs, sb_ve, sh_vs) -> int =.
effect(openat, write, fsync, close, rename, unlinkat, mmap) fn write_sync_file(b:int, total:int, sb_vs:int, sb_ve:int, sh_vs:int) -> int =
  let jpath = rd_u64_le(b, 8040) in
  let jlen = cstr_len(b, jpath, 505) in
  (jlen <= 0 || jlen >= 505) ? 1 :
  let _ct = iterate(build_tmp_path_step, jlen, 0, b) in
  let _t0 = buf_set_byte(b, 6400 + jlen, 46) in
  let _t1 = buf_set_byte(b, 6400 + jlen + 1, 116) in
  let _t2 = buf_set_byte(b, 6400 + jlen + 2, 109) in
  let _t3 = buf_set_byte(b, 6400 + jlen + 3, 112) in
  let _t4 = buf_set_byte(b, 6400 + jlen + 4, 0) in
  let new_b = st_get(b, 7980) in
  let _z0 = wr_u64_le(b, 6112, 0) in
  let _z1 = wr_u64_le(b, 6120, 0) in
  let _z2 = wr_u64_le(b, 6128, 0) in
  let _ff = new_b == 0 ? buf_set_byte(b, 6131, 48) : iterate(gpiw16_fmt_u64_step, 20, new_b, b) in
  let dlen = new_b == 0 ? 1 : iterate(fmt_u64_len_step, 20, 0, b) in
  let sh_ve = sh_vs + 64 in
  let sb_first = sb_vs < sh_vs ? 1 : 0 in
  let f_vs = sb_first == 1 ? sb_vs : sh_vs in
  let f_ve = sb_first == 1 ? sb_ve : sh_ve in
  let f_ptr = sb_first == 1 ? (b + 6132 - dlen) : (b + 240) in
  let f_len = sb_first == 1 ? dlen : 64 in
  let s_vs = sb_first == 1 ? sh_vs : sb_vs in
  let s_ve = sb_first == 1 ? sh_ve : sb_ve in
  let s_ptr = sb_first == 1 ? (b + 240) : (b + 6132 - dlen) in
  let s_len = sb_first == 1 ? 64 : dlen in
  let fd = sys_openat(0 - 100, b + 6400 + ((_ct + _t0 + _t1 + _t2 + _t3 + _t4 + _z0 + _z1 + _z2 + _ff) & 0), 131649, 420) in
  fd < 0 ? 1 :
  let l0 = f_vs - 73728 in
  let l2 = s_vs - f_ve in
  let l4 = (73728 + total) - s_ve in
  let w0 = sys_write(fd, b + 73728, l0) in
  let w1 = sys_write(fd, f_ptr, f_len) in
  let w2 = sys_write(fd, b + f_ve, l2) in
  let w3 = sys_write(fd, s_ptr, s_len) in
  let w4 = sys_write(fd, b + s_ve, l4) in
  let wok = (w0 == l0 && w1 == f_len && w2 == l2 && w3 == s_len && w4 == l4) ? 1 : 0 in
  let fs = wok == 1 ? sys_fsync(fd) : (0 - 1) in
  let _cl = sys_close(fd) in
  let rn = (wok == 1 && fs == 0) ? sys_rename(b + 6400, jpath) : (0 - 1) in
  rn == 0 ? (0 + (_cl & 0)) : (let _u = sys_unlinkat(0 - 100, b + 6400, 0) in 1 + ((_cl + _u) & 0));

/// gs_passport_integrity: run sync by id [effect(openat, read, close, write, fsync, rename, unlinkat, mmap)] (b, jpath, tpath) -> int =.
effect(openat, read, close, write, fsync, rename, unlinkat, mmap) fn run_sync_by_id(b:int, jpath:int, tpath:int) -> int =
  let _jp = wr_u64_le(b, 8040, jpath) in
  let _tp = wr_u64_le(b, 8032, tpath) in
  let tlen = cstr_len(b, tpath, 505) in
  let _tl = st_set(b, 7976, tlen) in
  (tlen <= 0 || tlen >= 500 || buf_byte(tpath, 0) == 47) ? (
    let _w = sys_write(2, "PASSPORT_SYNC_BAD_PATH\n", 23) in
    1 + ((_jp + _tp + _tl + _w) & 0)
  ) :
  let fd = sys_openat(0 - 100, jpath, 131072, 0) in
  fd < 0 ? (
    let _w = sys_write(2, "PASSPORT_SYNC_OPEN_FAIL\n", 24) in
    1 + ((_jp + _tp + _tl + _w) & 0)
  ) :
  let fst = sys_fstat(fd, b + 4096) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 1048576) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 73728, sz) : (0 - 1) in
  let _cl = sys_close(fd) in
  (ok == 0 || got != sz) ? (
    let _w = sys_write(2, "PASSPORT_SYNC_READ_FAIL\n", 24) in
    1 + ((_cl + _w) & 0)
  ) :
  let _z0 = st_set(b, 7936, 0) in
  let _z1 = st_set(b, 8016, 0) in
  let _z2 = st_set(b, 6136, 0) in
  let _z3 = st_set(b, 7992, 0) in
  let _z4 = st_set(b, 7996, 0) in
  let _z5 = st_set(b, 8000, got) in
  let _sc = iterate(sync_scan_step, 4096, 0, b) in
  let dup_ctx = st_get(b, 8016) in
  dup_ctx > 0 ? (
    let _w = sys_write(2, "PASSPORT_SYNC_DUP_CTX\n", 22) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  let mc = st_get(b, 7936) in
  mc == 0 ? (
    let _w = sys_write(2, "PASSPORT_SYNC_MISSING\n", 22) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  mc > 1 ? (
    let _w = sys_write(2, "PASSPORT_SYNC_AMBIGUOUS\n", 24) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  st_get(b, 7952) == 1 ? (
    let _w = sys_write(2, "PASSPORT_SYNC_MULTIPART_UNSUPPORTED\n", 36) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  st_get(b, 7956) == 0 ? (
    let _w = sys_write(2, "PASSPORT_SYNC_NO_DESC\n", 22) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  (st_get(b, 8008) == 0 || st_get(b, 8012) == 0) ? (
    let _w = sys_write(2, "PASSPORT_SYNC_NO_FIELDS\n", 24) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  let mls = st_get(b, 7940) in
  let mle = st_get(b, 7944) in
  let mplen = st_get(b, 7948) in
  let sbp = find_lit(b, mls, mle, b + 6272, 15) in
  let shp = find_lit(b, mls, mle, b + 6288, 17) in
  (sbp < 0 || shp < 0) ? (
    let _w = sys_write(2, "PASSPORT_SYNC_NO_FIELDS\n", 24) in
    1 + (_w & 0)
  ) :
  let sb_vs = sbp + 15 in
  let _sp = st_set(b, 6056, sb_vs) in
  let _sd = st_set(b, 6060, 0) in
  let sb_len = iterate(count_dec_digits_step, 20, 0, b) in
  let sb_ve = sb_vs + sb_len in
  let sh_vs = shp + 17 in
  (sb_len <= 0 || sh_vs + 64 > mle) ? (
    let _w = sys_write(2, "PASSPORT_SYNC_BAD_FIELDS\n", 25) in
    1 + ((_sp + _sd + _w) & 0)
  ) :
  let ab = hash_single_file(b, b + 6912) in
  ab < 0 ? (
    let _w = sys_write(2, "PASSPORT_SYNC_TARGET_OPEN_FAIL\n", 31) in
    1 + ((_sp + _sd + _w) & 0)
  ) :
  let _nb = st_set(b, 7980, ab) in
  let hex_ok = iterate(eq_hex64_step, 64, 1, b) in
  (ab == st_get(b, 8004) && hex_ok == 1) ? (
    let _h = sys_write(1, "PASSPORT_SYNC=UNCHANGED ", 24) in
    let _wp = sys_write(1, b + 6912, mplen) in
    let _sb = sys_write(1, " bytes=", 7) in
    let _wb = write_u64(b, ab) in
    let _nl = sys_write(1, "\n", 1) in
    0 + ((_nb + _h + _wp + _sb + _wb + _nl) & 0)
  ) :
  let wr = write_sync_file(b, got, sb_vs, sb_ve, sh_vs) in
  wr != 0 ? (
    let _w = sys_write(2, "PASSPORT_SYNC_WRITE_FAIL\n", 25) in
    1 + ((_nb + _w) & 0)
  ) : (
    let _h = sys_write(1, "PASSPORT_SYNC=UPDATED ", 22) in
    let _wp = sys_write(1, b + 6912, mplen) in
    let _sb = sys_write(1, " bytes=", 7) in
    let _wb = write_u64(b, ab) in
    let _nl = sys_write(1, "\n", 1) in
    0 + ((_nb + _h + _wp + _sb + _wb + _nl) & 0)
  );

/// gs_passport_integrity: main [effect(openat, read, close, getdents64, write, fsync, rename, unlinkat, mmap, exit_group)] (argc_dummy) -> int =.
effect(openat, read, close, getdents64, write, fsync, rename, unlinkat, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let ac = cli_argc() in
  let b = sys_mmap_rw(2162688) in
  b <= 0 ? sys_exit(202) :
  let _is = init_strs(b) in
  ac == 1 ? sys_exit(run_verify_passport(b, b + 6320 + (_is & 0))) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(b) + (_is & 0)) :
  is_sync_by_id(a1) == 1 ? (
    ac == 3 ? sys_exit(run_sync_by_id(b, b + 6320 + (_is & 0), cli_argv_ptr(2))) :
    ac == 4 ? sys_exit(run_sync_by_id(b, cli_argv_ptr(2), cli_argv_ptr(3))) :
    sys_exit(2)
  ) :
  sys_exit(run_verify_passport(b, a1 + (_is & 0)));
