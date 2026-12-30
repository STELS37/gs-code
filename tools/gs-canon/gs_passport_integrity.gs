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
  let dfd = sys_openat(0 - 100, b + 4864 + (_d & 0), 196608, 0) in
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

/// gs_passport_integrity: deterministic shard hash step [effect(mmap)] (h, i, b) -> int =.
effect(mmap) fn shard_hash_step(h:int, i:int, b:int) -> int =
  let c = buf_byte(b, 4352 + i) in
  ((h * 131 + c) & 2147483647);

/// gs_passport_integrity: deterministic shard id 0..15 for path at b+4352 [effect(mmap)] (b, plen) -> int =.
effect(mmap) fn shard_of_path(b:int, plen:int) -> int =
  (iterate(shard_hash_step, plen, 5381, b) % 16);

/// gs_passport_integrity: hex digit byte for 0..15 (s) -> int =.
fn hex_dig(s:int) -> int =
  s < 10 ? (48 + s) : (87 + s);

/// gs_passport_integrity: copy bytes dst=off src=ptr step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn copy_ptr_step(acc:int, i:int, b:int) -> int =
  let dst = st_get(b, 6056) in
  let src = rd_u64_le(b, 6064) in
  let _w = buf_set_byte(b, dst + i, buf_byte(src, i)) in
  acc + (_w & 0);

/// gs_passport_integrity: copy bytes from ptr into b+dst [effect(mmap)] (b, dst, src, n) -> int =.
effect(mmap) fn copy_ptr(b:int, dst:int, src:int, n:int) -> int =
  let _d = st_set(b, 6056, dst) in
  let _s = wr_u64_le(b, 6064, src) in
  let _c = iterate(copy_ptr_step, n, 0, b) in
  n + ((_d + _s + _c) & 0);

/// gs_passport_integrity: build shard file path "<dir>/<hex>.jsonl\0" at b+3211392 [effect(mmap)] (b, dir_ptr, dlen, sh) -> int =.
effect(mmap) fn build_shard_path(b:int, dir_ptr:int, dlen:int, sh:int) -> int =
  let _c = copy_ptr(b, 3211392, dir_ptr, dlen) in
  let has_sl = (dlen > 0 && buf_byte(b, 3211392 + dlen - 1) == 47) ? 1 : 0 in
  let p0 = has_sl == 1 ? dlen : (dlen + 1) in
  let _sl = has_sl == 1 ? 0 : buf_set_byte(b, 3211392 + dlen, 47) in
  let _h = buf_set_byte(b, 3211392 + p0, hex_dig(sh)) in
  // ".jsonl\0" = 46, 106, 115, 111, 110, 108, 0
  let _x0 = buf_set_byte(b, 3211392 + p0 + 1, 46) in
  let _x1 = buf_set_byte(b, 3211392 + p0 + 2, 106) in
  let _x2 = buf_set_byte(b, 3211392 + p0 + 3, 115) in
  let _x3 = buf_set_byte(b, 3211392 + p0 + 4, 111) in
  let _x4 = buf_set_byte(b, 3211392 + p0 + 5, 110) in
  let _x5 = buf_set_byte(b, 3211392 + p0 + 6, 108) in
  let _x6 = buf_set_byte(b, 3211392 + p0 + 7, 0) in
  (p0 + 7) + ((_c + _sl + _h + _x0 + _x1 + _x2 + _x3 + _x4 + _x5 + _x6) & 0);

/// gs_passport_integrity: build tmp path "<path>.tmp\0" at b+3211904 [effect(mmap)] (b, path_ptr, plen) -> int =.
effect(mmap) fn build_tmp_path(b:int, path_ptr:int, plen:int) -> int =
  let _c = copy_ptr(b, 3211904, path_ptr, plen) in
  let _x0 = buf_set_byte(b, 3211904 + plen, 46) in
  let _x1 = buf_set_byte(b, 3211904 + plen + 1, 116) in
  let _x2 = buf_set_byte(b, 3211904 + plen + 2, 109) in
  let _x3 = buf_set_byte(b, 3211904 + plen + 3, 112) in
  let _x4 = buf_set_byte(b, 3211904 + plen + 4, 0) in
  (plen + 4) + ((_c + _x0 + _x1 + _x2 + _x3 + _x4) & 0);

/// gs_passport_integrity: atomic write buffer b+off len n to path_ptr via tmp+rename [effect(openat, write, fsync, close, rename, unlink, mmap)] (b, path_ptr, off, n) -> int =.
effect(openat, write, fsync, close, rename, unlink, mmap) fn atomic_write_buf(b:int, path_ptr:int, off:int, n:int) -> int =
  let plen = cstr_len(b, path_ptr, 510) in
  let _tp = build_tmp_path(b, path_ptr, plen) in
  let fd = sys_openat(0 - 100, b + 3211904 + (_tp & 0), 131649, 420) in
  fd < 0 ? (0 - 1) :
  let wr = sys_write(fd, b + off, n) in
  let fs = sys_fsync(fd) in
  let cl = sys_close(fd) in
  (wr != n || fs != 0 || cl != 0) ? (let _u = sys_unlink(b + 3211904) in (0 - 2) + (_u & 0)) :
  let rn = sys_rename(b + 3211904, path_ptr) in
  rn != 0 ? (let _u = sys_unlink(b + 3211904) in (0 - 3) + (_u & 0)) : 0;

/// gs_passport_integrity: check if path_ptr is a directory (1=dir, 0=file, -1=err) [effect(openat, close, mmap)] (b, path_ptr) -> int =.
effect(openat, close, mmap) fn path_is_dir(b:int, path_ptr:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let _cl = sys_close(fd) in
  fst != 0 ? ((0 - 1) + (_cl & 0)) : (((mode / 4096) % 16 == 4) ? 1 : 0) + (_cl & 0);



/// gs_passport_integrity: folded 64-bit hash h1 word step [effect(mmap)] (h, i, b) -> int =.
effect(mmap) fn sc_h1_wstep(h:int, i:int, b:int) -> int =
  let base = rd_u64_le(b, 3604528) in
  let w = rd_u64_le(b, base + i * 8) in
  (((h + w) * 1099511628211 + 1) & 4611686018427387903);

/// gs_passport_integrity: folded 64-bit hash h2 word step [effect(mmap)] (h, i, b) -> int =.
effect(mmap) fn sc_h2_wstep(h:int, i:int, b:int) -> int =
  let base = rd_u64_le(b, 3604528) in
  let w = rd_u64_le(b, base + i * 8) in
  (((h + w) * 6364136223846793005 + 17) & 4611686018427387903);

/// gs_passport_integrity: folded 64-bit hash tail step [effect(mmap)] (h, i, b) -> int =.
effect(mmap) fn sc_h_tstep(h:int, i:int, b:int) -> int =
  let base = rd_u64_le(b, 3604528) in
  let c = buf_byte(b, base + i) in
  ((h * 131 + c + 1) & 4611686018427387903);

/// gs_passport_integrity: compute 64-bit hash h1 over b+off len n (8-byte stride) [effect(mmap)] (b, off, n) -> int =.
effect(mmap) fn sc_hash1(b:int, off:int, n:int) -> int =
  let _s = wr_u64_le(b, 3604528, off) in
  let words = n / 8 in
  let h0 = iterate(sc_h1_wstep, words, 1469598103 + (_s & 0), b) in
  let tail = n - words * 8 in
  tail == 0 ? h0 :
  let _s2 = wr_u64_le(b, 3604528, off + words * 8) in
  iterate(sc_h_tstep, tail, h0 + (_s2 & 0), b);

/// gs_passport_integrity: compute 64-bit hash h2 over b+off len n (8-byte stride) [effect(mmap)] (b, off, n) -> int =.
effect(mmap) fn sc_hash2(b:int, off:int, n:int) -> int =
  let _s = wr_u64_le(b, 3604528, off) in
  let words = n / 8 in
  let h0 = iterate(sc_h2_wstep, words, 2166136261 + (_s & 0), b) in
  let tail = n - words * 8 in
  tail == 0 ? h0 :
  let _s2 = wr_u64_le(b, 3604528, off + words * 8) in
  iterate(sc_h_tstep, tail, h0 + (_s2 & 0), b);

/// gs_passport_integrity: hash expected 64-byte hex sha at b+4864 [effect(mmap)] (h, i, b) -> int =.
effect(mmap) fn sc_sha_h_step(h:int, i:int, b:int) -> int =
  let c = buf_byte(b, 4864 + i) in
  ((h * 131 + c + 3) & 4611686018427387903);

/// gs_passport_integrity: zero one 8-byte word in stat cache buffer [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_zero_step(acc:int, i:int, b:int) -> int =
  let _w = wr_u64_le(b, 3342336 + i * 8, 0) in
  acc + (_w & 0);

/// gs_passport_integrity: initialize stat cache path ".gs-cache/gs_pi_stat_cache.bin" [effect(mmap)] (b) -> int =.
effect(mmap) fn sc_init_path(b:int) -> int =
  let _b0 = buf_set_byte(b, 3604544, 46) in
  let _b1 = buf_set_byte(b, 3604545, 103) in
  let _b2 = buf_set_byte(b, 3604546, 115) in
  let _b3 = buf_set_byte(b, 3604547, 45) in
  let _b4 = buf_set_byte(b, 3604548, 99) in
  let _b5 = buf_set_byte(b, 3604549, 97) in
  let _b6 = buf_set_byte(b, 3604550, 99) in
  let _b7 = buf_set_byte(b, 3604551, 104) in
  let _b8 = buf_set_byte(b, 3604552, 101) in
  let _b9 = buf_set_byte(b, 3604553, 47) in
  let _b10 = buf_set_byte(b, 3604554, 103) in
  let _b11 = buf_set_byte(b, 3604555, 115) in
  let _b12 = buf_set_byte(b, 3604556, 95) in
  let _b13 = buf_set_byte(b, 3604557, 112) in
  let _b14 = buf_set_byte(b, 3604558, 105) in
  let _b15 = buf_set_byte(b, 3604559, 95) in
  let _b16 = buf_set_byte(b, 3604560, 115) in
  let _b17 = buf_set_byte(b, 3604561, 116) in
  let _b18 = buf_set_byte(b, 3604562, 97) in
  let _b19 = buf_set_byte(b, 3604563, 116) in
  let _b20 = buf_set_byte(b, 3604564, 95) in
  let _b21 = buf_set_byte(b, 3604565, 99) in
  let _b22 = buf_set_byte(b, 3604566, 97) in
  let _b23 = buf_set_byte(b, 3604567, 99) in
  let _b24 = buf_set_byte(b, 3604568, 104) in
  let _b25 = buf_set_byte(b, 3604569, 101) in
  let _b26 = buf_set_byte(b, 3604570, 46) in
  let _b27 = buf_set_byte(b, 3604571, 98) in
  let _b28 = buf_set_byte(b, 3604572, 105) in
  let _b29 = buf_set_byte(b, 3604573, 110) in
  let _bz = buf_set_byte(b, 3604574, 0) in
  (_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _bz) & 0;

/// gs_passport_integrity: initialize stat cache dir ".gs-cache" [effect(mmap)] (b) -> int =.
effect(mmap) fn sc_init_dir(b:int) -> int =
  let _b0 = buf_set_byte(b, 3604584, 46) in
  let _b1 = buf_set_byte(b, 3604585, 103) in
  let _b2 = buf_set_byte(b, 3604586, 115) in
  let _b3 = buf_set_byte(b, 3604587, 45) in
  let _b4 = buf_set_byte(b, 3604588, 99) in
  let _b5 = buf_set_byte(b, 3604589, 97) in
  let _b6 = buf_set_byte(b, 3604590, 99) in
  let _b7 = buf_set_byte(b, 3604591, 104) in
  let _b8 = buf_set_byte(b, 3604592, 101) in
  let _bz = buf_set_byte(b, 3604593, 0) in
  (_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _bz) & 0;

/// gs_passport_integrity: load stat cache if magic and mono hashes match [effect(openat, read, close, mmap)] (b, mono_sz) -> int =.
effect(openat, read, close, mmap) fn sc_load(b:int, mono_sz:int) -> int =
  let _ip = sc_init_path(b) in
  let mh1 = sc_hash1(b, 73728, mono_sz) in
  let mh2 = sc_hash2(b, 73728, mono_sz) in
  let _z0 = st_set(b, 3604516, 0) in
  let _z1 = st_set(b, 3604520, 0) in
  let _z2 = st_set(b, 3604524, 0) in
  let fd = sys_openat(0 - 100, b + 3604544 + (_ip & 0), 131072, 0) in
  let ok_rd = fd < 0 ? 0 : (
    let fst = sys_fstat(fd, b + 4096) in
    let csz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
    let got = csz == 262176 ? sys_read(fd, b + 3342336, 262176) : (0 - 1) in
    let _cl = sys_close(fd) in
    got == 262176 ? 1 + (_cl & 0) : 0 + (_cl & 0)
  ) in
  let magic_ok = (ok_rd == 1 && rd_u64_le(b, 3342336) == 3544406931631264583) ? 1 : 0 in
  let hdr_ok = (magic_ok == 1
    && rd_u64_le(b, 3342336 + 8) == mono_sz
    && rd_u64_le(b, 3342336 + 16) == mh1
    && rd_u64_le(b, 3342336 + 24) == mh2) ? 1 : 0 in
  magic_ok == 1 ? (
    let _sl = st_set(b, 3604516, 1) in
    let _uh = hdr_ok == 1 ? 0 : (
      let _wh1 = wr_u64_le(b, 3342336 + 8, mono_sz) in
      let _wh2 = wr_u64_le(b, 3342336 + 16, mh1) in
      let _wh3 = wr_u64_le(b, 3342336 + 24, mh2) in
      let _dm = st_inc(b, 3604524) in
      (_wh1 + _wh2 + _wh3 + _dm) & 0
    ) in
    hdr_ok + ((_z0 + _z1 + _z2 + _sl + _uh) & 0)
  ) : (
    let _zr = iterate(sc_zero_step, 32772, 0, b) in
    let _wh0 = wr_u64_le(b, 3342336, 3544406931631264583) in
    let _wh1 = wr_u64_le(b, 3342336 + 8, mono_sz) in
    let _wh2 = wr_u64_le(b, 3342336 + 16, mh1) in
    let _wh3 = wr_u64_le(b, 3342336 + 24, mh2) in
    0 + ((_z0 + _z1 + _z2 + _zr + _wh0 + _wh1 + _wh2 + _wh3) & 0)
  );

/// gs_passport_integrity: probe stat cache slot (0=hit, 1=empty, 2=cont) [effect(mmap)] (st, i, b) -> int =.
effect(mmap) fn sc_lp_step(st:int, i:int, b:int) -> int =
  st != 2 ? st :
  let ph1 = rd_u64_le(b, 3604528) in
  let ph2 = rd_u64_le(b, 3604536) in
  let off = 3342336 + 32 + ((ph1 + i) & 4095) * 64 in
  let e1 = rd_u64_le(b, off) in
  let e2 = rd_u64_le(b, off + 8) in
  (e1 == 0 && e2 == 0) ? 1 :
  (e1 == ph1 && e2 == ph2
    && rd_u64_le(b, off + 16) == rd_u64_le(b, 4096 + 8)
    && rd_u64_le(b, off + 24) == rd_u64_le(b, 4096 + 48)
    && rd_u64_le(b, off + 32) == rd_u64_le(b, 4096 + 88)
    && rd_u64_le(b, off + 40) == rd_u64_le(b, 4096 + 96)
    && rd_u64_le(b, off + 48) == rd_u64_le(b, 3604592)
    && rd_u64_le(b, off + 56) == rd_u64_le(b, 3604600)) ? 0 : 2;

/// gs_passport_integrity: check stat cache with 16-slot linear probing (1=hit, 0=miss) [effect(mmap)] (b, plen, exp_b) -> int =.
effect(mmap) fn sc_lookup(b:int, plen:int, exp_b:int) -> int =
  (st_get(b, 3604512) != 1 || st_get(b, 3604516) != 1) ? 0 :
  let ph1 = sc_hash1(b, 4352, plen) in
  let ph2 = sc_hash2(b, 4352, plen) in
  let sh_h = iterate(sc_sha_h_step, 64, 1469598103, b) in
  let _s1 = wr_u64_le(b, 3604528, ph1 == 0 ? 1 : ph1) in
  let _s2 = wr_u64_le(b, 3604536, ph2 == 0 ? 1 : ph2) in
  let _s3 = wr_u64_le(b, 3604592, exp_b) in
  let _s4 = wr_u64_le(b, 3604600, sh_h) in
  let res = iterate(sc_lp_step, 16, 2, b) in
  (res == 0 ? 1 : 0) + ((_s1 + _s2 + _s3 + _s4) & 0);

/// gs_passport_integrity: insert/update stat cache slot via 16-slot linear probing [effect(mmap)] (done, i, b) -> int =.
effect(mmap) fn sc_st_step(done:int, i:int, b:int) -> int =
  done == 1 ? 1 :
  let ph1 = rd_u64_le(b, 3604528) in
  let ph2 = rd_u64_le(b, 3604536) in
  let off = 3342336 + 32 + ((ph1 + i) & 4095) * 64 in
  let e1 = rd_u64_le(b, off) in
  let e2 = rd_u64_le(b, off + 8) in
  ((e1 == 0 && e2 == 0) || (e1 == ph1 && e2 == ph2)) ? (
    let _w0 = wr_u64_le(b, off, ph1) in
    let _w1 = wr_u64_le(b, off + 8, ph2) in
    let _w2 = wr_u64_le(b, off + 16, rd_u64_le(b, 4096 + 8)) in
    let _w3 = wr_u64_le(b, off + 24, rd_u64_le(b, 4096 + 48)) in
    let _w4 = wr_u64_le(b, off + 32, rd_u64_le(b, 4096 + 88)) in
    let _w5 = wr_u64_le(b, off + 40, rd_u64_le(b, 4096 + 96)) in
    let _w6 = wr_u64_le(b, off + 48, rd_u64_le(b, 3604592)) in
    let _w7 = wr_u64_le(b, off + 56, rd_u64_le(b, 3604600)) in
    1 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0)
  ) : 0;

/// gs_passport_integrity: record verified file metadata in stat cache [effect(mmap)] (b, plen, exp_b) -> int =.
effect(mmap) fn sc_store(b:int, plen:int, exp_b:int) -> int =
  st_get(b, 3604512) != 1 ? 0 :
  let ph1 = sc_hash1(b, 4352, plen) in
  let ph2 = sc_hash2(b, 4352, plen) in
  let sh_h = iterate(sc_sha_h_step, 64, 1469598103, b) in
  let _s1 = wr_u64_le(b, 3604528, ph1 == 0 ? 1 : ph1) in
  let _s2 = wr_u64_le(b, 3604536, ph2 == 0 ? 1 : ph2) in
  let _s3 = wr_u64_le(b, 3604592, exp_b) in
  let _s4 = wr_u64_le(b, 3604600, sh_h) in
  let _st = iterate(sc_st_step, 16, 0, b) in
  (_s1 + _s2 + _s3 + _s4 + _st) & 0;

/// gs_passport_integrity: persist stat cache atomically on verified PASS [effect(openat, write, fsync, close, rename, unlink, mkdir, mmap)] (b) -> int =.
effect(openat, write, fsync, close, rename, unlink, mkdir, mmap) fn sc_save(b:int) -> int =
  let _ip = sc_init_path(b) in
  let _id = sc_init_dir(b) in
  let _mk = sys_mkdir(b + 3604584 + (_id & 0), 448) in
  let _aw = atomic_write_buf(b, b + 3604544 + (_ip & 0), 3342336, 262176) in
  (_mk + _aw) & 0;


/// gs_passport_integrity: fast check and record JSON key at b+pos [effect(mmap)] (b, pos, le) -> int =.
effect(mmap) fn sk_match_at(b:int, pos:int, le:int) -> int =
  let c1 = pos + 1 < le ? buf_byte(b, pos + 1) : 0 in
  c1 == 100 ? (
    (pos + 14 <= le && rd_u64_le(b, pos) == 8100131176265901090 && rd_u32_le(b, pos + 8) == 1852795252 && (rd_u32_le(b, pos + 12) & 65535) == 14882) ? st_set(b, 3637392, pos + 14) : 0
  ) :
  c1 == 99 ? (
    (pos + 10 <= le && rd_u64_le(b, pos) == 8392569456348324642 && (rd_u32_le(b, pos + 8) & 65535) == 14882) ? st_set(b, 3637400, pos + 10) : 0
  ) :
  c1 == 112 ? (
    (pos + 10 <= le && rd_u64_le(b, pos) == 4189037547380371490 && (rd_u32_le(b, pos + 8) & 65535) == 8795) ? st_set(b, 3637408, pos + 10) : 0
  ) :
  c1 == 115 ? (
    (pos + 15 <= le && rd_u64_le(b, pos) == 6874009749498589986 && rd_u32_le(b, pos + 8) == 1702132066 && (rd_u32_le(b, pos + 12) & 16777215) == 3809907) ? st_set(b, 3637416, pos + 15) :
    (pos + 17 <= le && rd_u64_le(b, pos) == 6874009749498589986 && rd_u64_le(b, pos + 8) == 4188970205514393715 && buf_byte(b, pos + 16) == 34) ? st_set(b, 3637424, pos + 17) : 0
  ) : 0;

/// gs_passport_integrity: SWAR check 1 byte for quote then match key [effect(mmap)] (b, pos, le) -> int =.
effect(mmap) fn sk_try_byte(b:int, pos:int, le:int) -> int =
  (pos < le && buf_byte(b, pos) == 34) ? sk_match_at(b, pos, le) : 0;

/// gs_passport_integrity: single-pass SWAR 8-byte key scanner step [effect(mmap)] (acc, wi, b) -> int =.
effect(mmap) fn sk_word_step(acc:int, wi:int, b:int) -> int =
  let ls = st_get(b, 3637376) in
  let le = st_get(b, 3637384) in
  let p = ls + wi * 8 in
  let w = rd_u64_le(b, p) in
  let x = w ^ 2459565876494606882 in
  let has_q = ((x - 72340172838076673) & (0 - 1 - x) & 9259542123273814144) in
  has_q == 0 ? acc :
  let _r0 = sk_try_byte(b, p, le) in
  let _r1 = sk_try_byte(b, p + 1, le) in
  let _r2 = sk_try_byte(b, p + 2, le) in
  let _r3 = sk_try_byte(b, p + 3, le) in
  let _r4 = sk_try_byte(b, p + 4, le) in
  let _r5 = sk_try_byte(b, p + 5, le) in
  let _r6 = sk_try_byte(b, p + 6, le) in
  let _r7 = sk_try_byte(b, p + 7, le) in
  acc + ((_r0 + _r1 + _r2 + _r3 + _r4 + _r5 + _r6 + _r7) & 0);

/// gs_passport_integrity: single-pass SWAR scan for all JSON keys in line [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn scan_line_keys(b:int, ls:int, le:int) -> int =
  let _a0 = st_set(b, 3637376, ls) in
  let _a1 = st_set(b, 3637384, le) in
  let _a2 = st_set(b, 3637392, 0) in
  let _a3 = st_set(b, 3637400, 0) in
  let _a4 = st_set(b, 3637408, 0) in
  let _a5 = st_set(b, 3637416, 0) in
  let _a6 = st_set(b, 3637424, 0) in
  let nwords = (le - ls + 7) / 8 in
  let _sc = iterate(sk_word_step, nwords, 0, b) in
  (_a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _sc) & 0;

/// gs_passport_integrity: fused ctx h1+h2 hash step [effect(mmap)] (h1, i, b) -> int =.
effect(mmap) fn ctx_h12_step(h1:int, i:int, b:int) -> int =
  let c = buf_byte(b, st_get(b, 6112) + i) in
  let h2 = rd_u64_le(b, 3637432) in
  let _w2 = wr_u64_le(b, 3637432, ((h2 * 257 + c + 17) & 4611686018427387903)) in
  ((h1 * 131 + c + 1) & 4611686018427387903) + (_w2 & 0);

/// gs_passport_integrity: record ctx hash dup using pre-found ctx value start and len [effect(mmap)] (b, ctx_p, le, vlen) -> int =.
effect(mmap) fn record_ctx_hash_dup_fast(b:int, ctx_p:int, le:int, vlen:int) -> int =
  (ctx_p <= 0 || vlen <= 0) ? 0 :
  let _sh2i = wr_u64_le(b, 3637432, 2166136261) in
  let h1 = iterate(ctx_h12_step, vlen, 1469598103, b) in
  let h2 = rd_u64_le(b, 3637432) in
  let _sh1 = wr_u64_le(b, 2097152, h1 == 0 ? 1 : h1) in
  let _sh2 = wr_u64_le(b, 2097160, h2 == 0 ? 1 : h2) in
  let res = iterate(ctx_ht_probe_step, 32, 2, b) in
  (res == 1 ? 1 : 0) + ((_sh2i + _sh1 + _sh2) & 0);

/// gs_passport_integrity: verify one line [effect(openat, read, close, getdents64, write, mmap)] (b, ls, le) -> int =.
effect(openat, read, close, getdents64, write, mmap) fn verify_one_line(b:int, ls:int, le:int) -> int =
  (le <= ls) ? 0 :
  let _ne = st_inc(b, 5952) in
  let _sk = scan_line_keys(b, ls, le) in
  let desc_p = st_get(b, 3637392) in
  let ctx_p = st_get(b, 3637400) in
  let parts_p = st_get(b, 3637408) in
  let sb_p = st_get(b, 3637416) in
  let sha_p = st_get(b, 3637424) in
  let _hd = (desc_p > 0 && field_val_len(b, desc_p, le) >= 35) ? st_inc(b, 5972) : 0 in
  let ctx_vlen = ctx_p > 0 ? field_val_len(b, ctx_p, le) : (0 - 1) in
  let _hc = ctx_vlen >= 35 ? st_inc(b, 6024) : 0 in
  let _dc = (ctx_vlen > 0 && record_ctx_hash_dup_fast(b, ctx_p, le, ctx_vlen) == 1) ? st_inc(b, 6028) : 0 in
  let okp = extract_path(b, ls, le) in
  let plen = st_get(b, 5976) in
  (okp == 0 || path_safe(b, plen) == 0) ? (
    let _m = st_inc(b, 5964) in
    let _w = sys_write(2, "ERR: PASSPORT_MISSING\n", 22) in
    1 + ((_ne + _sk + _m + _w) & 0)
  ) :
  let fd = sys_openat(0 - 100, b + 4352, 131072, 0) in
  fd < 0 ? (
    let _m = st_inc(b, 5964) in
    let _w = sys_write(2, "ERR: PASSPORT_MISSING ", 22) + sys_write(2, b + 4352, plen) + sys_write(2, "ERR: \n", 6) in
    1 + ((_ne + _sk + _m + _w) & 0)
  ) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let _cl0 = sys_close(fd) in
  let is_dir = (fst == 0 && (mode / 4096) % 16 == 4) ? 1 : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8) ? 1 : 0 in
  let is_mp = (is_dir == 1 || path_is_mp(b, plen) == 1 || (parts_p > 0 && line_has_multi_parts(b, parts_p - 10, le) == 1)) ? 1 : 0 in
  let _eb = sb_p > 0 ? extract_source_bytes(b, sb_p - 15, le) : (st_set(b, 6016, 0) & 0) in
  let has_eb = st_get(b, 6016) in
  let exp_b = st_get(b, 6012) in
  is_mp == 1 ? (
    has_eb == 0 ? 0 :
    let _cm = st_inc(b, 5960) in
    let ab = sum_mp_dir(b, is_dir) in
    (ab < 0 || ab != exp_b) ? (
      let _d = st_inc(b, 5968) in
      let _w = sys_write(2, "ERR: PASSPORT_DRIFT_MP ", 23) + sys_write(2, b + 4352, plen) + sys_write(2, "ERR: \n", 6) in
      1 + ((_cm + _d + _w + _cl0 + _eb) & 0)
    ) : ((_cm + _cl0 + _eb) & 0)
  ) : (
    is_reg == 0 ? 0 :
    let _es = sha_p > 0 ? extract_source_sha(b, sha_p - 17, le) : (st_set(b, 6020, 0) & 0) in
    let has_es = st_get(b, 6020) in
    (has_eb == 0 || has_es == 0) ? 0 :
    let _cs = st_inc(b, 5956) in
    let sc_hit = sc_lookup(b, plen, exp_b) in
    let _shc = sc_hit == 1 ? st_inc(b, 3604520) : st_inc(b, 3604524) in
    let ab = sc_hit == 1 ? exp_b : hash_single_file(b, b + 4352) in
    let hex_ok = sc_hit == 1 ? 1 : (ab >= 0 ? iterate(eq_hex64_step, 64, 1, b) : 0) in
    let exp_sh = st_get(b, 3211268) in
    let sh_bad = (exp_sh < 256 && shard_of_path(b, plen) != exp_sh) ? 1 : 0 in
    let _sm = sh_bad == 1 ? (st_inc(b, 3211264) + sys_write(2, "ERR: PASSPORT_SHARD_MISMATCH ", 29) + sys_write(2, b + 4352, plen) + sys_write(2, "ERR: \n", 6)) : 0 in
    (ab < 0 || ab != exp_b || hex_ok == 0) ? (
      let _d = st_inc(b, 5968) in
      let _w = sys_write(2, "ERR: PASSPORT_DRIFT ", 20) + sys_write(2, b + 4352, plen) + sys_write(2, "ERR: \n", 6) in
      1 + ((_cs + _shc + _d + _w + _cl0 + _eb + _es + _sm) & 0)
    ) : (
      let _st = (sc_hit == 0 && sh_bad == 0) ? sc_store(b, plen, exp_b) : 0 in
      sh_bad + ((_cs + _shc + _st + _cl0 + _eb + _es + _sm) & 0)
    )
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
  let rem = le - vs in
  let cap = rem > 4096 ? 4096 : rem in
  let w1 = cap > 256 ? 256 : cap in
  let _s0 = st_set(b, 6112, vs) in
  let _s1 = st_set(b, 6116, le) in
  let _s2 = st_set(b, 6120, 0) in
  let ve1 = iterate(find_qend_step, w1, 0 - 1, b) in
  let ve = (ve1 != (0 - 1) || cap <= 256) ? ve1 : (
    let _s3 = st_set(b, 6112, vs + 256) in
    iterate(find_qend_step, cap - 256, 0 - 1, b) + (_s3 & 0)
  ) in
  let _sr = st_set(b, 6112, vs) in
  ve >= vs ? (ve - vs) + ((_s0 + _s1 + _s2 + _sr) & 0) : (0 - 1) + ((_s0 + _s1 + _s2 + _sr) & 0);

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

/// gs_passport_integrity: zero one 16-byte slot in O(1) ctx hash table [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn ctx_ht_zero_step(acc:int, i:int, b:int) -> int =
  let _w0 = wr_u64_le(b, 3604608 + i * 16, 0) in
  let _w1 = wr_u64_le(b, 3604608 + i * 16 + 8, 0) in
  acc + ((_w0 + _w1) & 0);

/// gs_passport_integrity: clear O(1) ctx hash table [effect(mmap)] (b) -> int =.
effect(mmap) fn ctx_ht_clear(b:int) -> int =
  let _z = iterate(ctx_ht_zero_step, 2048, 0, b) in
  let _c = st_set(b, 6136, 0) in
  (_z + _c) & 0;

/// gs_passport_integrity: probe/insert O(1) ctx hash table (0=new, 1=dup) [effect(mmap)] (st, i, b) -> int =.
effect(mmap) fn ctx_ht_probe_step(st:int, i:int, b:int) -> int =
  st != 2 ? st :
  let h1 = rd_u64_le(b, 2097152) in
  let h2 = rd_u64_le(b, 2097160) in
  let slot = (h1 + i) & 2047 in
  let off = 3604608 + slot * 16 in
  let e1 = rd_u64_le(b, off) in
  let e2 = rd_u64_le(b, off + 8) in
  (e1 == h1 && e2 == h2) ? 1 :
  (e1 == 0 && e2 == 0) ? (
    let _w0 = wr_u64_le(b, off, h1) in
    let _w1 = wr_u64_le(b, off + 8, h2) in
    let _wc = st_inc(b, 6136) in
    0 + ((_w0 + _w1 + _wc) & 0)
  ) : 2;

/// gs_passport_integrity: record context hash in O(1) hash table and return 1 if duplicate [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn record_ctx_hash_dup(b:int, ls:int, le:int) -> int =
  let _w = bslice_pack8(b, 72032, 8392569456348324642, 8) + bslice_pack8(b, 72040, 14882, 2) in
  let idx = find_lit(b, ls, le, b + 72032, 10) in
  idx < 0 ? 0 + (_w & 0) :
  let vlen = field_val_len(b, idx + 10, le) in
  vlen <= 0 ? 0 + (_w & 0) :
  let _sl = st_set(b, 6140, vlen) in
  let h1 = iterate(ctx_h1_step, vlen, 1469598103, b) in
  let h2 = iterate(ctx_h2_step, vlen, 2166136261, b) in
  let _sh1 = wr_u64_le(b, 2097152, h1 == 0 ? 1 : h1) in
  let _sh2 = wr_u64_le(b, 2097160, h2 == 0 ? 1 : h2) in
  let res = iterate(ctx_ht_probe_step, 32, 2, b) in
  (res == 1 ? 1 : 0) + ((_w + _sl + _sh1 + _sh2) & 0);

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

/// gs_passport_integrity: run verify passport [effect(openat, read, close, getdents64, write, fsync, rename, unlink, mkdir, mmap)] (b, path) -> int =.
effect(openat, read, close, getdents64, write, fsync, rename, unlink, mkdir, mmap) fn run_verify_passport(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (
    let _w = sys_write(2, "ERR: PASSPORT_OPEN_FAIL\n", 24) in
    1 + (_w & 0)
  ) :
  let fst = sys_fstat(fd, b + 4096) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 1048576) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 73728, sz) : (0 - 1) in
  let _cl = sys_close(fd) in
  (ok == 0 || got != sz) ? (
    let _w = sys_write(2, "ERR: PASSPORT_READ_FAIL\n", 24) in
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
  let _z8 = ctx_ht_clear(b) in
  let _z9 = st_set(b, 3211264, 0) in
  let _z10 = st_set(b, 3211268, 256) in
  let _sp = st_set(b, 6092, 0) in
  let _st = st_set(b, 6096, got) in
  let _sd = st_set(b, 6100, 0) in
  let _sce = st_set(b, 3604512, 1) in
  let _scl = sc_load(b, got) in
  let _sc = iterate(scan_line_step, 4096, 0, b) in
  let _scd = st_set(b, 3604512, 0) in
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
  let need_save = (st_get(b, 3604516) == 0 || st_get(b, 3604524) > 0) ? 1 : 0 in
  pass == 1 ? (let _scs = need_save == 1 ? sc_save(b) : 0 in 0 + ((_h + _w1 + _s1 + _w2 + _s2 + _w3 + _s3 + _w4 + _s4 + _w5 + _s5 + _w6 + _s6 + _w7 + _s7 + _w8 + _nl + _sce + _scl + _sc + _scd + _scs + _z5 + _z6 + _z7 + _z8 + _z9 + _z10) & 0)) : (1 + ((_sce + _scl + _sc + _scd) & 0));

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
  let _t11_0 = ctx_ht_clear(b) in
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
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_BAD_PATH\n", 28) in
    1 + ((_jp + _tp + _tl + _w) & 0)
  ) :
  let fd = sys_openat(0 - 100, jpath, 131072, 0) in
  fd < 0 ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_OPEN_FAIL\n", 29) in
    1 + ((_jp + _tp + _tl + _w) & 0)
  ) :
  let fst = sys_fstat(fd, b + 4096) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 1048576) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 73728, sz) : (0 - 1) in
  let _cl = sys_close(fd) in
  (ok == 0 || got != sz) ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_READ_FAIL\n", 29) in
    1 + ((_cl + _w) & 0)
  ) :
  let _z0 = st_set(b, 7936, 0) in
  let _z1 = st_set(b, 8016, 0) in
  let _z2 = ctx_ht_clear(b) in
  let _z3 = st_set(b, 7992, 0) in
  let _z4 = st_set(b, 7996, 0) in
  let _z5 = st_set(b, 8000, got) in
  let _sc = iterate(sync_scan_step, 4096, 0, b) in
  let dup_ctx = st_get(b, 8016) in
  dup_ctx > 0 ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_DUP_CTX\n", 27) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  let mc = st_get(b, 7936) in
  mc == 0 ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_MISSING\n", 27) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  mc > 1 ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_AMBIGUOUS\n", 29) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  st_get(b, 7952) == 1 ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_MULTIPART_UNSUPPORTED\n", 41) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  st_get(b, 7956) == 0 ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_NO_DESC\n", 27) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  (st_get(b, 8008) == 0 || st_get(b, 8012) == 0) ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_NO_FIELDS\n", 29) in
    1 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _sc + _w) & 0)
  ) :
  let mls = st_get(b, 7940) in
  let mle = st_get(b, 7944) in
  let mplen = st_get(b, 7948) in
  let sbp = find_lit(b, mls, mle, b + 6272, 15) in
  let shp = find_lit(b, mls, mle, b + 6288, 17) in
  (sbp < 0 || shp < 0) ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_NO_FIELDS\n", 29) in
    1 + (_w & 0)
  ) :
  let sb_vs = sbp + 15 in
  let _sp = st_set(b, 6056, sb_vs) in
  let _sd = st_set(b, 6060, 0) in
  let sb_len = iterate(count_dec_digits_step, 20, 0, b) in
  let sb_ve = sb_vs + sb_len in
  let sh_vs = shp + 17 in
  (sb_len <= 0 || sh_vs + 64 > mle) ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_BAD_FIELDS\n", 30) in
    1 + ((_sp + _sd + _w) & 0)
  ) :
  let ab = hash_single_file(b, b + 6912) in
  ab < 0 ? (
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_TARGET_OPEN_FAIL\n", 36) in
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
    let _w = sys_write(2, "ERR: PASSPORT_SYNC_WRITE_FAIL\n", 30) in
    1 + ((_nb + _w) & 0)
  ) : (
    let _h = sys_write(1, "PASSPORT_SYNC=UPDATED ", 22) in
    let _wp = sys_write(1, b + 6912, mplen) in
    let _sb = sys_write(1, " bytes=", 7) in
    let _wb = write_u64(b, ab) in
    let _nl = sys_write(1, "\n", 1) in
    0 + ((_nb + _h + _wp + _sb + _wb + _nl) & 0)
  );


/// gs_passport_integrity: migrate line step writing matching shard lines to fd [effect(write, mmap)] (acc, iter, b) -> int =.
effect(write, mmap) fn mig_line_step(acc:int, iter:int, b:int) -> int =
  st_get(b, 6100) == 1 ? acc :
  let pos = st_get(b, 6092) in
  let total = st_get(b, 6096) in
  pos >= total ? (st_set(b, 6100, 1) & 0) + acc :
  let nl = find_nl(b, 73728 + pos, 73728 + total) in
  let le = nl >= 0 ? nl : (73728 + total) in
  let line_len = le - (73728 + pos) in
  let next_pos = nl >= 0 ? (nl - 73728 + 1) : total in
  let _np = st_set(b, 6092, next_pos) in
  line_len <= 0 ? (acc + (_np & 0)) :
  let ep = extract_path(b, 73728 + pos, le) in
  let plen = st_get(b, 5976) in
  let sh = ep == 1 ? shard_of_path(b, plen) : 0 in
  let cur_sh = st_get(b, 3211292) in
  sh != cur_sh ? (acc + (_np & 0)) :
  let fd = st_get(b, 3211300) in
  let _w1 = sys_write(fd, b + 73728 + pos, line_len) in
  let _w2 = sys_write(fd, "\n", 1) in
  let _inc = st_inc(b, 3211296) in
  (acc + 1) + ((_np + _w1 + _w2 + _inc) & 0);

/// gs_passport_integrity: migrate one shard 0..15 [effect(openat, write, fsync, close, rename, unlink, mmap)] (acc, sh, b) -> int =.
effect(openat, write, fsync, close, rename, unlink, mmap) fn mig_shard_step(acc:int, sh:int, b:int) -> int =
  let dptr = rd_u64_le(b, 3211328) in
  let dlen = st_get(b, 3211336) in
  let sp_len = build_shard_path(b, dptr, dlen, sh) in
  let _tp = build_tmp_path(b, b + 3211392, sp_len) in
  let fd = sys_openat(0 - 100, b + 3211904 + (_tp & 0), 131649, 420) in
  fd < 0 ? (0 - 1) :
  let _cs = st_set(b, 3211292, sh) in
  let _fd = st_set(b, 3211300, fd) in
  let _p0 = st_set(b, 6092, 0) in
  let _d0 = st_set(b, 6100, 0) in
  let wrote = iterate(mig_line_step, 4096, 0, b) in
  let fs = sys_fsync(fd) in
  let cl = sys_close(fd) in
  let rn = (fs == 0 && cl == 0) ? sys_rename(b + 3211904, b + 3211392) : (0 - 1) in
  rn != 0 ? (let _u = sys_unlink(b + 3211904) in (0 - 1) + ((_u + _cs + _fd + _p0 + _d0) & 0)) :
  (acc + wrote) + ((_cs + _fd + _p0 + _d0) & 0);

/// gs_passport_integrity: split monolithic jsonl into 16 deterministic shards [effect(openat, read, write, fsync, close, mkdir, rename, unlink, mmap)] (b, mono_path, out_dir) -> int =.
effect(openat, read, write, fsync, close, mkdir, rename, unlink, mmap) fn run_shard_migrate(b:int, mono_path:int, out_dir:int) -> int =
  let fd = sys_openat(0 - 100, mono_path, 131072, 0) in
  fd < 0 ? (sys_write(2, "ERR: PASSPORT_OPEN_FAIL\n", 24) & 0) + 1 :
  let fst = sys_fstat(fd, b + 4096) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 1048576) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 73728, sz) : (0 - 1) in
  let _cl = sys_close(fd) in
  (ok == 0 || got != sz) ? (sys_write(2, "ERR: PASSPORT_READ_FAIL\n", 24) & 0) + 1 :
  let _mk = sys_mkdir(out_dir, 493) in
  let _dp = wr_u64_le(b, 3211328, out_dir) in
  let _dl = st_set(b, 3211336, cstr_len(b, out_dir, 510)) in
  let _tot = st_set(b, 6096, got) in
  let _me = st_set(b, 3211296, 0) in
  let res = iterate(mig_shard_step, 16, 0, b) in
  let entries = st_get(b, 3211296) in
  res < 0 ? (sys_write(2, "ERR: PASSPORT_SHARD_MIGRATE=FAIL\n", 33) & 0) + 1 :
  let _h = sys_write(1, "PASSPORT_SHARD_MIGRATE=PASS entries=", 36) in
  let _w1 = write_u64(b, entries) in
  let _s = sys_write(1, " shards=16\n", 11) in
  0 + ((_cl + _mk + _dp + _dl + _tot + _me + _h + _w1 + _s) & 0);

/// gs_passport_integrity: verify one shard 0..15 [effect(openat, read, close, getdents64, write, mmap)] (acc, sh, b) -> int =.
effect(openat, read, close, getdents64, write, mmap) fn verify_shard_step(acc:int, sh:int, b:int) -> int =
  let dptr = rd_u64_le(b, 3211328) in
  let dlen = st_get(b, 3211336) in
  let _sp = build_shard_path(b, dptr, dlen, sh) in
  let fd = sys_openat(0 - 100, b + 3211392 + (_sp & 0), 131072, 0) in
  fd < 0 ? (let _sm = st_inc(b, 3211264) in let _w1 = sys_write(2, "ERR: PASSPORT_SHARD_MISSING ", 28) in let _w2 = sys_write(2, b + 3211392 + (_sp & 0), _sp) in let _w3 = sys_write(2, "ERR: \n", 6) in acc + 1 + ((_sm + _w1 + _w2 + _w3) & 0)) :
  let fst = sys_fstat(fd, b + 4096) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && sz >= 0 && sz <= 1048576) ? 1 : 0 in
  let got = (ok == 1 && sz > 0) ? sys_read(fd, b + 73728, sz) : 0 in
  let _cl = sys_close(fd) in
  (ok == 0 || got != sz) ? (acc + 1 + (_cl & 0)) :
  got == 0 ? (acc + (_cl & 0)) :
  let _es = st_set(b, 3211268, sh) in
  let _p0 = st_set(b, 6092, 0) in
  let _t0 = st_set(b, 6096, got) in
  let _d0 = st_set(b, 6100, 0) in
  let _sc = iterate(scan_line_step, 4096, 0, b) in
  acc + ((_cl + _es + _p0 + _t0 + _d0 + _sc) & 0);

/// gs_passport_integrity: fold one shard stat metadata into fingerprint [effect(openat, close, mmap)] (ok, sh, b) -> int =.
effect(openat, close, mmap) fn sc_sh_fp_step(ok:int, sh:int, b:int) -> int =
  ok == 0 ? 0 :
  let dptr = rd_u64_le(b, 3211328) in
  let dlen = st_get(b, 3211336) in
  let _sp = build_shard_path(b, dptr, dlen, sh) in
  let fd = sys_openat(0 - 100, b + 3211392 + (_sp & 0), 131072, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let _cl = sys_close(fd) in
  fst != 0 ? (0 + (_cl & 0)) :
  let sz = rd_u64_le(b, 4096 + 48) in
  let ms = rd_u64_le(b, 4096 + 88) in
  let mn = rd_u64_le(b, 4096 + 96) in
  let h1 = rd_u64_le(b, 3604608) in
  let h2 = rd_u64_le(b, 3604616) in
  let ts = rd_u64_le(b, 3604624) in
  let nh1 = ((h1 * 131 + sz + ms * 17 + mn + sh + 1) & 4503599627370495) in
  let nh2 = ((h2 * 65599 + sz * 3 + ms + mn * 7 + sh + 5) & 4503599627370495) in
  let _w1 = wr_u64_le(b, 3604608, nh1) in
  let _w2 = wr_u64_le(b, 3604616, nh2) in
  let _w3 = wr_u64_le(b, 3604624, ts + sz) in
  1 + ((_cl + _w1 + _w2 + _w3) & 0);

/// gs_passport_integrity: load stat cache for 16-shard dir using GSPCSS01 header [effect(openat, read, close, mmap)] (b) -> int =.
effect(openat, read, close, mmap) fn sc_load_shard(b:int) -> int =
  let _ip = sc_init_path(b) in
  let _z0 = st_set(b, 3604516, 0) in
  let _z1 = st_set(b, 3604520, 0) in
  let _z2 = st_set(b, 3604524, 0) in
  let _i1 = wr_u64_le(b, 3604608, 1469598103) in
  let _i2 = wr_u64_le(b, 3604616, 2166136261) in
  let _i3 = wr_u64_le(b, 3604624, 0) in
  let fp_ok = iterate(sc_sh_fp_step, 16, 1, b) in
  fp_ok != 1 ? (0 + ((_ip + _z0 + _z1 + _z2 + _i1 + _i2 + _i3) & 0)) :
  let mh1 = rd_u64_le(b, 3604608) in
  let mh2 = rd_u64_le(b, 3604616) in
  let tot_sz = rd_u64_le(b, 3604624) in
  let fd = sys_openat(0 - 100, b + 3604544 + (_ip & 0), 131072, 0) in
  let ok_rd = fd < 0 ? 0 : (
    let fst = sys_fstat(fd, b + 4096) in
    let csz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
    let got = csz == 262176 ? sys_read(fd, b + 3342336, 262176) : (0 - 1) in
    let _cl = sys_close(fd) in
    got == 262176 ? 1 + (_cl & 0) : 0 + (_cl & 0)
  ) in
  let magic_ok = (ok_rd == 1 && rd_u64_le(b, 3342336) == 3544424523817308999) ? 1 : 0 in
  let hdr_ok = (magic_ok == 1
    && rd_u64_le(b, 3342336 + 8) == tot_sz
    && rd_u64_le(b, 3342336 + 16) == mh1
    && rd_u64_le(b, 3342336 + 24) == mh2) ? 1 : 0 in
  magic_ok == 1 ? (
    let _sl = st_set(b, 3604516, 1) in
    let _uh = hdr_ok == 1 ? 0 : (
      let _wh1 = wr_u64_le(b, 3342336 + 8, tot_sz) in
      let _wh2 = wr_u64_le(b, 3342336 + 16, mh1) in
      let _wh3 = wr_u64_le(b, 3342336 + 24, mh2) in
      let _dm = st_inc(b, 3604524) in
      (_wh1 + _wh2 + _wh3 + _dm) & 0
    ) in
    hdr_ok + ((_z0 + _z1 + _z2 + _i1 + _i2 + _i3 + _sl + _uh) & 0)
  ) : (
    let _zr = iterate(sc_zero_step, 32772, 0, b) in
    let _wh0 = wr_u64_le(b, 3342336, 3544424523817308999) in
    let _wh1 = wr_u64_le(b, 3342336 + 8, tot_sz) in
    let _wh2 = wr_u64_le(b, 3342336 + 16, mh1) in
    let _wh3 = wr_u64_le(b, 3342336 + 24, mh2) in
    0 + ((_z0 + _z1 + _z2 + _i1 + _i2 + _i3 + _zr + _wh0 + _wh1 + _wh2 + _wh3) & 0)
  );

/// gs_passport_integrity: verify all 16 shards in dir [effect(openat, read, close, getdents64, write, fsync, rename, unlink, mkdir, mmap)] (b, dir_ptr) -> int =.
effect(openat, read, close, getdents64, write, fsync, rename, unlink, mkdir, mmap) fn run_shard_verify(b:int, dir_ptr:int) -> int =
  let _z0 = st_set(b, 5952, 0) in
  let _z1 = st_set(b, 5956, 0) in
  let _z2 = st_set(b, 5960, 0) in
  let _z3 = st_set(b, 5964, 0) in
  let _z4 = st_set(b, 5968, 0) in
  let _z5 = st_set(b, 5972, 0) in
  let _z6 = st_set(b, 6024, 0) in
  let _z7 = st_set(b, 6028, 0) in
  let _z8 = ctx_ht_clear(b) in
  let _z9 = st_set(b, 3211264, 0) in
  let _dp = wr_u64_le(b, 3211328, dir_ptr) in
  let _dl = st_set(b, 3211336, cstr_len(b, dir_ptr, 510)) in
  let _sce = st_set(b, 3604512, 1) in
  let _scl = sc_load_shard(b) in
  let errs = iterate(verify_shard_step, 16, 0, b) in
  let _scd = st_set(b, 3604512, 0) in
  let n = st_get(b, 5952) in
  let cs = st_get(b, 5956) in
  let cm = st_get(b, 5960) in
  let m = st_get(b, 5964) in
  let d = st_get(b, 5968) in
  let desc_n = st_get(b, 5972) in
  let ctx_n = st_get(b, 6024) in
  let dup_ctx = st_get(b, 6028) in
  let sm = st_get(b, 3211264) in
  let pass = (errs == 0 && sm == 0 && passport_passes(n, m, d, desc_n, ctx_n, dup_ctx) == 1) ? 1 : 0 in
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
  let _w6 = write_u64(b, desc_n) in
  let _s6 = sys_write(1, " contextual=", 12) in
  let _w7 = write_u64(b, ctx_n) in
  let _s7 = sys_write(1, " dup_ctx=", 9) in
  let _w8 = write_u64(b, dup_ctx) in
  let _s8 = sys_write(1, " shard_mismatch=", 16) in
  let _w9 = write_u64(b, sm) in
  let _nl = sys_write(1, "\n", 1) in
  let need_save = (st_get(b, 3604516) == 0 || st_get(b, 3604524) > 0) ? 1 : 0 in
  pass == 1 ? (let _scs = need_save == 1 ? sc_save(b) : 0 in 0 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _dp + _dl + _sce + _scl + _scd + _scs + _h + _w1 + _s1 + _w2 + _s2 + _w3 + _s3 + _w4 + _s4 + _w5 + _s5 + _w6 + _s6 + _w7 + _s7 + _w8 + _s8 + _w9 + _nl) & 0)) : (1 + ((_sce + _scl + _scd) & 0));

/// gs_passport_integrity: append byte range b+src..src+n into rewrite buffer b+2162688 [effect(mmap)] (b, src, n) -> int =.
effect(mmap) fn rw_append_step(acc:int, i:int, b:int) -> int =
  let dst = st_get(b, 3211276) in
  let src = st_get(b, 6056) in
  let _w = buf_set_byte(b, 2162688 + dst + i, buf_byte(b, src + i)) in
  acc + (_w & 0);

/// gs_passport_integrity: append bytes b+src len n to rewrite buf [effect(mmap)] (b, src, n) -> int =.
effect(mmap) fn rw_append(b:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let _s = st_set(b, 6056, src) in
  let _c = iterate(rw_append_step, n, 0, b) in
  let dst = st_get(b, 3211276) in
  let _u = st_set(b, 3211276, dst + n) in
  n + ((_s + _c + _u) & 0);

/// gs_passport_integrity: format decimal u64 into b+3211360 (returns len) [effect(mmap)] (b, v) -> int =.
effect(mmap) fn fmt_dec_step(v:int, i:int, b:int) -> int =
  v == 0 ? 0 :
  let _w = buf_set_byte(b, 3211379 - i, 48 + (v % 10)) in
  (v / 10) + (_w & 0);

/// gs_passport_integrity: format decimal len step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn fmt_dec_len_step(acc:int, i:int, b:int) -> int =
  buf_byte(b, 3211379 - i) == 0 ? acc : (i + 1);

/// gs_passport_integrity: append decimal u64 to rewrite buffer [effect(mmap)] (b, v) -> int =.
effect(mmap) fn rw_append_u64(b:int, v:int) -> int =
  v == 0 ? (
    let dst = st_get(b, 3211276) in
    let _w = buf_set_byte(b, 2162688 + dst, 48) in
    let _u = st_set(b, 3211276, dst + 1) in
    1 + ((_w + _u) & 0)
  ) :
  let _z0 = wr_u64_le(b, 3211360, 0) in
  let _z1 = wr_u64_le(b, 3211368, 0) in
  let _z2 = wr_u64_le(b, 3211376, 0) in
  let _f = iterate(fmt_dec_step, 20, v, b) in
  let dlen = iterate(fmt_dec_len_step, 20, 0, b) in
  rw_append(b, 3211380 - dlen, dlen) + ((_z0 + _z1 + _z2 + _f) & 0);

/// gs_passport_integrity: count digits starting at b+ds [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn count_dig_step(acc:int, i:int, b:int) -> int =
  st_get(b, 6060) == 1 ? acc :
  let c = buf_byte(b, st_get(b, 6056) + i) in
  (c >= 48 && c <= 57) ? (acc + 1) : ((st_set(b, 6060, 1) & 0) + acc);

/// gs_passport_integrity: match extracted path at b+4352 vs target at b+3212416 [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn eq_target_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 4352 + i) == buf_byte(b, 3212416 + i)) ? 1 : 0;

/// gs_passport_integrity: rewrite single jsonl line updating source_bytes & source_sha256 [effect(mmap)] (b, ls, le) -> int =.
effect(mmap) fn resync_rewrite_line(b:int, ls:int, le:int) -> int =
  let pb = find_lit(b, ls, le, b + 6272, 15) in
  let ps = find_lit(b, ls, le, b + 6288, 17) in
  (pb < 0 || ps < 0) ? rw_append(b, ls, le - ls) :
  let bs = pb + 15 in
  let ss = ps + 17 in
  let _sd0 = st_set(b, 6056, bs) in
  let _sd1 = st_set(b, 6060, 0) in
  let old_blen = iterate(count_dig_step, 20, 0, b) in
  let new_sz = rd_u64_le(b, 3211328) in
  (bs < ss) ? (
    let _a1 = rw_append(b, ls, bs - ls) in
    let _a2 = rw_append_u64(b, new_sz) in
    let _a3 = rw_append(b, bs + old_blen, ss - (bs + old_blen)) in
    let _a4 = rw_append(b, 240, 64) in
    let _a5 = rw_append(b, ss + 64, le - (ss + 64)) in
    1 + ((_sd0 + _sd1 + _a1 + _a2 + _a3 + _a4 + _a5) & 0)
  ) : (
    let _a1 = rw_append(b, ls, ss - ls) in
    let _a2 = rw_append(b, 240, 64) in
    let _a3 = rw_append(b, ss + 64, bs - (ss + 64)) in
    let _a4 = rw_append_u64(b, new_sz) in
    let _a5 = rw_append(b, bs + old_blen, le - (bs + old_blen)) in
    1 + ((_sd0 + _sd1 + _a1 + _a2 + _a3 + _a4 + _a5) & 0)
  );

/// gs_passport_integrity: resync scan line step [effect(mmap)] (acc, iter, b) -> int =.
effect(mmap) fn resync_line_step(acc:int, iter:int, b:int) -> int =
  st_get(b, 6100) == 1 ? acc :
  let pos = st_get(b, 6092) in
  let total = st_get(b, 6096) in
  pos >= total ? (st_set(b, 6100, 1) & 0) + acc :
  let nl = find_nl(b, 73728 + pos, 73728 + total) in
  let le = nl >= 0 ? nl : (73728 + total) in
  let ls = 73728 + pos in
  let ep = extract_path(b, ls, le) in
  let plen = st_get(b, 5976) in
  let tlen = st_get(b, 3211280) in
  let is_match = (ep == 1 && plen == tlen) ? iterate(eq_target_step, tlen, 1, b) : 0 in
  let _w = is_match == 1 ? (
    let _f = st_set(b, 3211272, 1) in
    resync_rewrite_line(b, ls, le) + (_f & 0)
  ) : rw_append(b, ls, le - ls) in
  let _nl = nl >= 0 ? rw_append(b, nl, 1) : 0 in
  let next_pos = nl >= 0 ? (nl - 73728 + 1) : total in
  let _np = st_set(b, 6092, next_pos) in
  acc + ((_w + _nl + _np) & 0);

/// gs_passport_integrity: resync exact module path inside file or owning shard [effect(openat, read, write, fsync, close, rename, unlink, mmap)] (b, reg_path, target_path) -> int =.
effect(openat, read, write, fsync, close, rename, unlink, mmap) fn run_resync(b:int, reg_path:int, target_path:int) -> int =
  let tlen = cstr_len(b, target_path, 510) in
  (tlen <= 0 || tlen >= 500) ? (sys_write(2, "ERR: PASSPORT_RESYNC=BAD_TARGET\n", 32) & 0) + 1 :
  let _ct = copy_ptr(b, 3212416, target_path, tlen) in
  let _tz = buf_set_byte(b, 3212416 + tlen, 0) in
  let _cp = copy_ptr(b, 4352, target_path, tlen) in
  let _cz = buf_set_byte(b, 4352 + tlen, 0) in
  let _tl = st_set(b, 3211280, tlen) in
  let sh = shard_of_path(b, tlen) in
  let is_dir = path_is_dir(b, reg_path) in
  is_dir < 0 ? (sys_write(2, "ERR: PASSPORT_RESYNC=OPEN_FAIL\n", 31) & 0) + 1 :
  let dlen = cstr_len(b, reg_path, 510) in
  let p_len = is_dir == 1 ? build_shard_path(b, reg_path, dlen, sh) : (copy_ptr(b, 3211392, reg_path, dlen) + (buf_set_byte(b, 3211392 + dlen, 0) & 0)) in
  let new_sz = hash_single_file(b, b + 4352) in
  new_sz < 0 ? (sys_write(2, "ERR: PASSPORT_RESYNC=TARGET_FAIL\n", 33) & 0) + 1 :
  let _nsz = wr_u64_le(b, 3211328, new_sz) in
  let fd = sys_openat(0 - 100, b + 3211392 + ((_ct + _tz + _cp + _cz + _tl + p_len + _nsz) & 0), 131072, 0) in
  fd < 0 ? (sys_write(2, "ERR: PASSPORT_RESYNC=REG_OPEN_FAIL\n", 35) & 0) + 1 :
  let fst = sys_fstat(fd, b + 4096) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 1048576) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 73728, sz) : (0 - 1) in
  let _cl = sys_close(fd) in
  (ok == 0 || got != sz) ? (sys_write(2, "ERR: PASSPORT_RESYNC=REG_READ_FAIL\n", 35) & 0) + 1 :
  let _f0 = st_set(b, 3211272, 0) in
  let _o0 = st_set(b, 3211276, 0) in
  let _p0 = st_set(b, 6092, 0) in
  let _t0 = st_set(b, 6096, got) in
  let _d0 = st_set(b, 6100, 0) in
  let _sc = iterate(resync_line_step, 4096, 0, b) in
  st_get(b, 3211272) == 0 ? (sys_write(2, "ERR: PASSPORT_RESYNC=MISS\n", 26) & 0) + 1 :
  let out_len = st_get(b, 3211276) in
  let aw = atomic_write_buf(b, b + 3211392, 2162688, out_len) in
  aw != 0 ? (sys_write(2, "ERR: PASSPORT_RESYNC=WRITE_FAIL\n", 32) & 0) + 1 :
  let _h = sys_write(1, "PASSPORT_RESYNC=PASS path=", 26) in
  let _wp = sys_write(1, b + 3212416, tlen) in
  let _sb = sys_write(1, " bytes=", 7) in
  let _wb = write_u64(b, new_sz) in
  let _sh = sys_write(1, " shard=", 7) in
  let _ws = write_u64(b, sh) in
  let _nl = sys_write(1, "\n", 1) in
  0 + ((_cl + _f0 + _o0 + _p0 + _t0 + _d0 + _sc + _h + _wp + _sb + _wb + _sh + _ws + _nl) & 0);

/// gs_passport_integrity: auto-dispatch directory (shard verify) vs file (mono verify) [effect(openat, read, close, getdents64, write, fsync, rename, unlink, mkdir, mmap)] (b, path) -> int =.
effect(openat, read, close, getdents64, write, fsync, rename, unlink, mkdir, mmap) fn run_verify_auto(b:int, path:int) -> int =
  path_is_dir(b, path) == 1 ? run_shard_verify(b, path) : run_verify_passport(b, path);

/// gs_passport_integrity: match arg "--shard-migrate" (p) -> int =.
fn is_shard_migrate(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 104
    && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 114 && buf_byte(p, 6) == 100 && buf_byte(p, 7) == 45
    && buf_byte(p, 8) == 109 && buf_byte(p, 9) == 105 && buf_byte(p, 10) == 103 && buf_byte(p, 11) == 114
    && buf_byte(p, 12) == 97 && buf_byte(p, 13) == 116 && buf_byte(p, 14) == 101 && buf_byte(p, 15) == 0) ? 1 : 0;

/// gs_passport_integrity: match arg "--shard-verify" (p) -> int =.
fn is_shard_verify(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 104
    && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 114 && buf_byte(p, 6) == 100 && buf_byte(p, 7) == 45
    && buf_byte(p, 8) == 118 && buf_byte(p, 9) == 101 && buf_byte(p, 10) == 114 && buf_byte(p, 11) == 105
    && buf_byte(p, 12) == 102 && buf_byte(p, 13) == 121 && buf_byte(p, 14) == 0) ? 1 : 0;

/// gs_passport_integrity: match arg "--shard-upsert" (p) -> int =.
fn is_shard_upsert(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 104
    && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 114 && buf_byte(p, 6) == 100 && buf_byte(p, 7) == 45
    && buf_byte(p, 8) == 117 && buf_byte(p, 9) == 112 && buf_byte(p, 10) == 115 && buf_byte(p, 11) == 101
    && buf_byte(p, 12) == 114 && buf_byte(p, 13) == 116 && buf_byte(p, 14) == 0) ? 1 : 0;

/// gs_passport_integrity: detect newline/CR inside candidate json row [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn row_has_nl_step(acc:int, i:int, b:int) -> int =
  let c = buf_byte(b, 3213056 + i) in
  (acc == 1 || c == 10 || c == 13) ? 1 : 0;

/// gs_passport_integrity: upsert line scan step replacing first matching path and counting dups [effect(mmap)] (acc, iter, b) -> int =.
effect(mmap) fn upsert_line_step(acc:int, iter:int, b:int) -> int =
  st_get(b, 6100) == 1 ? acc :
  let pos = st_get(b, 6092) in
  let total = st_get(b, 6096) in
  pos >= total ? (st_set(b, 6100, 1) & 0) + acc :
  let nl = find_nl(b, 73728 + pos, 73728 + total) in
  let le = nl >= 0 ? nl : (73728 + total) in
  let ls = 73728 + pos in
  let next_pos = nl >= 0 ? (nl - 73728 + 1) : total in
  let _np = st_set(b, 6092, next_pos) in
  le <= ls ? (acc + (_np & 0)) :
  let ep = extract_path(b, ls, le) in
  let plen = st_get(b, 5976) in
  let tlen = st_get(b, 3211280) in
  let is_match = (ep == 1 && plen == tlen) ? iterate(eq_target_step, tlen, 1, b) : 0 in
  let rlen = st_get(b, 3211284) in
  let _w = is_match == 1 ? (
    let _mi = st_inc(b, 3211272) in
    let mc = st_get(b, 3211272) in
    mc == 1 ? (rw_append(b, 3213056, rlen) + (_mi & 0)) : ((_mi + mc) & 0)
  ) : rw_append(b, ls, le - ls) in
  let _nl = rw_append(b, 3213056 + rlen, 1) in
  acc + ((_np + _w + _nl) & 0);

/// gs_passport_integrity: atomic single-shard upsert preserving compact json and invalidating stat cache [effect(openat, read, write, fsync, close, rename, unlink, mmap)] (b, dir_ptr, key_ptr, row_ptr) -> int =.
effect(openat, read, write, fsync, close, rename, unlink, mmap) fn run_shard_upsert(b:int, dir_ptr:int, key_ptr:int, row_ptr:int) -> int =
  let tlen = cstr_len(b, key_ptr, 510) in
  (tlen <= 0 || tlen >= 500) ? (sys_write(2, "ERR: PASSPORT_SHARD_UPSERT=BAD_KEY\n", 35) & 0) + 1 :
  let rlen = cstr_len(b, row_ptr, 65500) in
  (rlen < 2 || rlen >= 65490) ? (sys_write(2, "ERR: PASSPORT_SHARD_UPSERT=BAD_ROW\n", 35) & 0) + 1 :
  let _cr = copy_ptr(b, 3213056, row_ptr, rlen) in
  let _rn = buf_set_byte(b, 3213056 + rlen, 10) in
  let _rz = buf_set_byte(b, 3213056 + rlen + 1, 0) in
  let b0 = buf_byte(b, 3213056) in
  let b1 = buf_byte(b, 3213056 + rlen - 1) in
  let has_nl = iterate(row_has_nl_step, rlen, 0, b) in
  (b0 != 123 || b1 != 125 || has_nl == 1) ? (sys_write(2, "ERR: PASSPORT_SHARD_UPSERT=MALFORMED_ROW\n", 41) & 0) + 1 :
  let _ct = copy_ptr(b, 3212416, key_ptr, tlen) in
  let _tz = buf_set_byte(b, 3212416 + tlen, 0) in
  let _tl = st_set(b, 3211280, tlen) in
  let _rl = st_set(b, 3211284, rlen) in
  let rep = extract_path(b, 3213056, 3213056 + rlen) in
  let rplen = st_get(b, 5976) in
  let req = (rep == 1 && rplen == tlen) ? iterate(eq_target_step, tlen, 1, b) : 0 in
  req != 1 ? (sys_write(2, "ERR: PASSPORT_SHARD_UPSERT=ROW_KEY_MISMATCH\n", 44) & 0) + 1 :
  let sh = shard_of_path(b, tlen) in
  let dlen = cstr_len(b, dir_ptr, 510) in
  let _sp = build_shard_path(b, dir_ptr, dlen, sh) in
  let fd = sys_openat(0 - 100, b + 3211392 + ((_cr + _rn + _rz + _ct + _tz + _tl + _rl + _sp) & 0), 131072, 0) in
  let got = fd < 0 ? 0 : (
    let fst = sys_fstat(fd, b + 4096) in
    let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
    let ok = (fst == 0 && sz >= 0 && sz <= 1048576) ? 1 : 0 in
    let rd = (ok == 1 && sz > 0) ? sys_read(fd, b + 73728, sz) : 0 in
    let _cl = sys_close(fd) in
    (ok == 0 || rd != sz) ? ((0 - 1) + (_cl & 0)) : (rd + (_cl & 0))
  ) in
  got < 0 ? (sys_write(2, "ERR: PASSPORT_SHARD_UPSERT=READ_FAIL\n", 37) & 0) + 1 :
  let _f0 = st_set(b, 3211272, 0) in
  let _o0 = st_set(b, 3211276, 0) in
  let _p0 = st_set(b, 6092, 0) in
  let _t0 = st_set(b, 6096, got) in
  let _d0 = st_set(b, 6100, 0) in
  let _sc = got > 0 ? iterate(upsert_line_step, 4096, 0, b) : 0 in
  let mc = st_get(b, 3211272) in
  mc > 1 ? (sys_write(2, "ERR: PASSPORT_SHARD_UPSERT=DUP_ID\n", 34) & 0) + 1 :
  let _ins = mc == 0 ? (rw_append(b, 3213056, rlen + 1)) : 0 in
  let out_len = st_get(b, 3211276) in
  let aw = atomic_write_buf(b, b + 3211392, 2162688, out_len) in
  aw != 0 ? (sys_write(2, "ERR: PASSPORT_SHARD_UPSERT=WRITE_FAIL\n", 38) & 0) + 1 :
  let _ip = sc_init_path(b) in
  let _inv = sys_unlink(b + 3604544 + (_ip & 0)) in
  let _h = sys_write(1, "PASSPORT_SHARD_UPSERT=PASS mode=", 32) in
  let _m = mc == 1 ? sys_write(1, "update", 6) : sys_write(1, "insert", 6) in
  let _p = sys_write(1, " path=", 6) in
  let _wp = sys_write(1, b + 3212416, tlen) in
  let _s = sys_write(1, " shard=", 7) in
  let _ws = write_u64(b, sh) in
  let _nl = sys_write(1, "\n", 1) in
  0 + ((_f0 + _o0 + _p0 + _t0 + _d0 + _sc + _ins + _inv + _h + _m + _p + _wp + _s + _ws + _nl) & 0);

/// gs_passport_integrity: match arg "--resync" (p) -> int =.
fn is_resync(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 101
    && buf_byte(p, 4) == 115 && buf_byte(p, 5) == 121 && buf_byte(p, 6) == 110 && buf_byte(p, 7) == 99
    && buf_byte(p, 8) == 0) ? 1 : 0;

/// gs_passport_integrity: shard selftest 4/4 [effect(write, mmap)] (b) -> int =.
effect(write, mmap) fn run_shard_selftest(b:int) -> int =
  // s1: "foo/bar.gs" (10 B) deterministic shard 0..15 and stable across calls
  let _w1 = bslice_pack8(b, 4352, 7017223325053493862, 8) + bslice_pack8(b, 4360, 29543, 2) in
  let sh1 = shard_of_path(b, 10) in
  let sh2 = shard_of_path(b, 10) in
  let s1 = (sh1 >= 0 && sh1 < 16 && sh1 == sh2) ? 1 : 0 in
  // s2: hex_dig(0)==48 ('0'), hex_dig(10)==97 ('a'), hex_dig(15)==102 ('f')
  let s2 = (hex_dig(0) == 48 && hex_dig(10) == 97 && hex_dig(15) == 102) ? 1 : 0 in
  // s3: build_shard_path("apps/p", 6, 10) -> "apps/p/a.jsonl\0"
  let _d = bslice_pack8(b, 72064, 123699771961441, 6) in
  let _z = buf_set_byte(b, 72070, 0) in
  let sp = build_shard_path(b, b + 72064, 6, 10) in
  let s3 = (sp == 14 && buf_byte(b, 3211392 + 6) == 47 && buf_byte(b, 3211392 + 7) == 97 && buf_byte(b, 3211392 + 8) == 46 && buf_byte(b, 3211392 + 13) == 108 && buf_byte(b, 3211392 + 14) == 0) ? 1 : 0 in
  // s4: rw_append_u64(0) and rw_append_u64(1234)
  let _o0 = st_set(b, 3211276, 0) in
  let _a0 = rw_append_u64(b, 0) in
  let _a1 = rw_append_u64(b, 1234) in
  let s4 = (st_get(b, 3211276) == 5 && buf_byte(b, 2162688) == 48 && buf_byte(b, 2162688 + 1) == 49 && buf_byte(b, 2162688 + 4) == 52) ? 1 : 0 in
  let ok = s1 + s2 + s3 + s4 + ((_w1 + _d + _z + _o0 + _a0 + _a1) & 0) in
  ok == 4 ? (
    let _w = sys_write(1, "PASSPORT_SHARD_SELFTEST=PASS 4/4\n", 33) in
    0 + (_w & 0)
  ) : (
    let _w = sys_write(1, "PASSPORT_SHARD_SELFTEST=FAIL\n", 29) in
    1 + (_w & 0)
  );


/// gs_passport_integrity: sync-by-id auto-dispatch directory (owning shard) vs file (mono) [effect(openat, read, close, write, fsync, rename, unlinkat, mmap)] (b, reg_path, key_ptr) -> int =.
effect(openat, read, close, write, fsync, rename, unlinkat, mmap) fn run_sync_by_id_auto(b:int, reg_path:int, key_ptr:int) -> int =
  let is_dir = path_is_dir(b, reg_path) in
  is_dir != 1 ? run_sync_by_id(b, reg_path, key_ptr) :
  let klen = cstr_len(b, key_ptr, 510) in
  let _cp = copy_ptr(b, 4352, key_ptr, klen) in
  let _cz = buf_set_byte(b, 4352 + klen, 0) in
  let sh = shard_of_path(b, klen) in
  let dlen = cstr_len(b, reg_path, 510) in
  let _sp = build_shard_path(b, reg_path, dlen, sh) in
  run_sync_by_id(b, b + 3211392 + ((_cp + _cz + _sp) & 0), key_ptr);

/// gs_passport_integrity: main [effect(openat, read, close, getdents64, write, fsync, mkdir, rename, unlink, unlinkat, mmap, exit_group)] (argc_dummy) -> int =.
effect(openat, read, close, getdents64, write, fsync, mkdir, rename, unlink, unlinkat, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let ac = cli_argc() in
  let b = sys_mmap_rw(3641344) in
  b <= 0 ? sys_exit(202) :
  let _is = init_strs(b) in
  ac == 1 ? sys_exit(run_verify_auto(b, b + 6320 + (_is & 0))) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(b) + run_shard_selftest(b) + (_is & 0)) :
  is_sync_by_id(a1) == 1 ? (
    ac == 3 ? sys_exit(run_sync_by_id_auto(b, b + 6320 + (_is & 0), cli_argv_ptr(2))) :
    ac == 4 ? sys_exit(run_sync_by_id_auto(b, cli_argv_ptr(2), cli_argv_ptr(3))) :
    sys_exit(2)
  ) :
  (is_shard_migrate(a1) == 1 && ac >= 4) ? sys_exit(run_shard_migrate(b, cli_argv_ptr(2), cli_argv_ptr(3)) + (_is & 0)) :
  (is_shard_verify(a1) == 1 && ac >= 3) ? sys_exit(run_shard_verify(b, cli_argv_ptr(2)) + (_is & 0)) :
  (is_shard_upsert(a1) == 1 && ac >= 5) ? sys_exit(run_shard_upsert(b, cli_argv_ptr(2), cli_argv_ptr(3), cli_argv_ptr(4)) + (_is & 0)) :
  (is_resync(a1) == 1 && ac >= 4) ? sys_exit(run_resync(b, cli_argv_ptr(2), cli_argv_ptr(3)) + (_is & 0)) :
  sys_exit(run_verify_auto(b, a1 + (_is & 0)));
