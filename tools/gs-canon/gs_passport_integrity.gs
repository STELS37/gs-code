import "std/slice.gs";
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_passport_integrity_core.gs"

// Mandatory exact passport guard delegates full verification to shared strict JSON/identity core.
// Ordinary source requires size + SHA; historical multipart uses sorted direct regular .gs
// aggregate, and explicitly recognized legacy missing-SHA multipart is size-only.
// Below legacy helpers are retained only for the existing native 11/11 selftest.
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

/// Legacy selftest-only context hash helper (not runtime verifier): duplicate=1 [effect(mmap)] (b, ls, le) -> int =.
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

/// gs_passport_integrity: passport passes (n, m, d, desc_n, ctx_n, dup_ctx) -> int =.
fn passport_passes(n:int, m:int, d:int, desc_n:int, ctx_n:int, dup_ctx:int) -> int =
  (n > 0 && m == 0 && d == 0 && desc_n == n && ctx_n == n && dup_ctx == 0) ? 1 : 0;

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

/// Mandatory strict verifier; legacy selftest ABI remains exact.
effect(openat,read,close,fstat,getdents64,write,mmap,exit_group) fn main(argc_dummy:int)->int=
  let ac=cli_argc() in ac>2?sys_exit(201):
  let b=sys_mmap_rw(2162688) in b<=0?sys_exit(202):
  let w=init_strs(b) in let a1=ac==2?cli_argv_ptr(1):b+6320 in
  ac==2&&is_selftest(a1)==1?sys_exit(run_selftest(b)+(w&0)):
  let st=sys_mmap_rw(83886080) in st<=0?sys_exit(202):sys_exit(pi_verify(st,a1));
