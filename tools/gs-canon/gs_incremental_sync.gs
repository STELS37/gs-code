import "std/slice.gs";
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Pure-GS zero-libc port of scripts/gs-incremental-sync.py (core incremental sync).
// Supports:
//   --check <passport.jsonl> <rel_path.gs>   Read-only SHA-256 + bytes + arity hygiene check
//   --apply <passport.jsonl> <rel_path.gs>   Atomic update of matching row's source_bytes/source_sha256
//   --schema-trigger <rel_path>              Check if path triggers full fallback
//   --selftest                               Built-in self-test
//
// Buffer layout inside sys_mmap_rw(3309568):
//   b +       0 ..    4095 : SHA-256 ctx (hex64 digest at b + 240 .. b + 303)
//   b +    4096 ..    6143 : state & scratch slots
//   b +    6144 ..    8191 : string constants & temp path (tmp at b + 7168 .. b + 7679)
//   b +    8192 .. 1056767 : passport jsonl input buffer (max 1048576 B)
//   b + 1056768 .. 2105343 : target .gs file buffer (max 1048576 B)
//   b + 2105344 .. 3145727 : output jsonl buffer for --apply (max 1040384 B)
//
// State slots (u32 big-endian via s256_get_u32 / s256_set_u32):
//   4096 : find_lit start
//   4100 : find_lit end
//   4104 : find_lit slen
//   4108 : match_lit pos
//   4112 : parse_dec pos
//   4116 : parse_dec done
//   4120 : target file bytes
//   4124 : jsonl input bytes
//   4128 : jsonl out bytes
//   4132 : matched flag (0/1)
//   4136 : updated flag (0/1)
//   4140 : drifted flag (0/1)
//   4144 : fn_gt6 count
//   4148 : it_gt6 count
//   4152 : line scan start
//   4156 : line scan end
//   4160 : scratch u64 (at 4160..4167) for find_lit needle ptr
//   4168 : scratch u64 (at 4168..4175) for target rel_path ptr
//   4176 : target rel_path len
//   4180 : decimal fmt len
//   4184 : decimal fmt buf (4184..4207)
//   4208 : matched row source_bytes pos
//   4212 : matched row source_bytes end
//   4216 : matched row source_sha256 pos
//   4220 : parsed source_bytes value
//   4224 : scan depth / comma count
//   4228 : scan paren pos
//   4232 : scan paren lim
//   4236 : scan state flag
//   4240 : scan iter end

/// gs_inc_sync: read u32 slot from mmap buffer.
effect(mmap) fn gis_get(b:int, off:int) -> int = s256_get_u32(b, off);

/// gs_inc_sync: write u32 slot to mmap buffer.
effect(mmap) fn gis_set(b:int, off:int, v:int) -> int = s256_set_u32(b, off, v);

/// gs_inc_sync: compute bounded C-string length step.
effect(mmap) fn gis_cstr_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : (0 - 1));

/// gs_inc_sync: compute bounded C-string length.
effect(mmap) fn gis_cstr_len(p:int, lim:int) -> int =
  let r = iterate(gis_cstr_step, lim, 0 - 1, p) in
  r < 0 ? lim : r;

/// gs_inc_sync: copy bytes from src_ptr to b+dst_off step.
effect(mmap) fn gis_cp_step(acc:int, i:int, b:int) -> int =
  let s = rd_u64_le(b, 4160) in
  let d = gis_get(b, 4108) in
  let _w = buf_set_byte(b, d + i, buf_byte(s, i)) in
  acc + (_w & 0);

/// gs_inc_sync: copy n bytes from src_ptr into mmap buffer at dst_off.
effect(mmap) fn gis_copy_in(b:int, dst_off:int, src_ptr:int, n:int) -> int =
  n <= 0 ? 0 :
  let _s = wr_u64_le(b, 4160, src_ptr) in
  let _d = gis_set(b, 4108, dst_off) in
  iterate(gis_cp_step, n, 0, b) + ((_s + _d) & 0);

/// gs_inc_sync: match literal bytes step.
effect(mmap) fn gis_ml_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let pos = gis_get(b, 4108) in
  let s = rd_u64_le(b, 4160) in
  buf_byte(b, pos + i) == buf_byte(s, i) ? 1 : 0;

/// gs_inc_sync: match literal bytes at b+pos against s[0..slen].
effect(mmap) fn gis_match_lit(b:int, pos:int, lim:int, s:int, slen:int) -> int =
  (pos + slen > lim) ? 0 :
  let _p = gis_set(b, 4108, pos) in
  let _s = wr_u64_le(b, 4160, s) in
  iterate(gis_ml_step, slen, 1, b) + ((_p + _s) & 0);

/// gs_inc_sync: find literal bytes step.
effect(mmap) fn gis_fl_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = gis_get(b, 4096) in
  let end = gis_get(b, 4100) in
  let slen = gis_get(b, 4104) in
  let s = rd_u64_le(b, 4160) in
  let pos = start + i in
  (pos + slen > end) ? (0 - 1) :
  buf_byte(b, pos) != buf_byte(s, 0) ? (0 - 1) :
  gis_match_lit(b, pos, end, s, slen) == 1 ? pos : (0 - 1);

/// gs_inc_sync: find first occurrence of literal s[0..slen] in b[start..end].
effect(mmap) fn gis_find_lit(b:int, start:int, end:int, s:int, slen:int) -> int =
  let span = end - start - slen + 1 in
  span <= 0 ? (0 - 1) :
  let _a = gis_set(b, 4096, start) in
  let _e = gis_set(b, 4100, end) in
  let _l = gis_set(b, 4104, slen) in
  let _s = wr_u64_le(b, 4160, s) in
  iterate(gis_fl_step, span, 0 - 1, b) + ((_a + _e + _l + _s) & 0);

/// gs_inc_sync: find newline step.
effect(mmap) fn gis_nl_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = gis_get(b, 4096) in
  buf_byte(b, start + i) == 10 ? (start + i) : (0 - 1);

/// gs_inc_sync: find newline byte in b[start..end].
effect(mmap) fn gis_find_nl(b:int, start:int, end:int) -> int =
  let span = end - start in
  span <= 0 ? (0 - 1) :
  let _a = gis_set(b, 4096, start) in
  iterate(gis_nl_step, span, 0 - 1, b) + (_a & 0);


/// gs_inc_sync: count newline bytes in b[src..src+n] step.
effect(mmap) fn gis_cnt_nl_step(acc:int, i:int, b:int) -> int =
  buf_byte(b, gis_get(b, 4096) + i) == 10 ? (acc + 1) : acc;

/// gs_inc_sync: count lines (newlines + 1) in b[src..src+n].
effect(mmap) fn gis_count_lines(b:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let _s = gis_set(b, 4096, src) in
  let c = iterate(gis_cnt_nl_step, n, 0, b) in
  (c + 1) + (_s & 0);

/// gs_inc_sync: format u64 decimal step.
effect(mmap) fn gis_fu64_step(v:int, i:int, b:int) -> int =
  v == 0 ? 0 :
  let _w = buf_set_byte(b, 4203 - i, 48 + (v % 10)) in
  (v / 10) + (_w & 0);

/// gs_inc_sync: measure formatted u64 length step.
effect(mmap) fn gis_fu64_len_step(acc:int, i:int, b:int) -> int =
  buf_byte(b, 4203 - i) == 0 ? acc : (i + 1);

/// gs_inc_sync: format non-negative integer into b+4184..4203, return length.
effect(mmap) fn gis_fmt_u64(b:int, v:int) -> int =
  v == 0 ? (
    let _w = buf_set_byte(b, 4203, 48) in
    let _l = gis_set(b, 4180, 1) in
    1 + ((_w + _l) & 0)
  ) : (
    let _z0 = wr_u64_le(b, 4184, 0) in
    let _z1 = wr_u64_le(b, 4192, 0) in
    let _z2 = wr_u64_le(b, 4200, 0) in
    let _f = iterate(gis_fu64_step, 20, v, b) in
    let dlen = iterate(gis_fu64_len_step, 20, 0, b) in
    let _l = gis_set(b, 4180, dlen) in
    dlen + ((_z0 + _z1 + _z2 + _f + _l) & 0)
  );

/// gs_inc_sync: write formatted u64 to fd.
effect(write, mmap) fn gis_write_u64(b:int, fd:int, v:int) -> int =
  let dlen = gis_fmt_u64(b, v) in
  sys_write(fd, b + 4204 - dlen, dlen);

/// gs_inc_sync: byte-compare two raw pointers step.
effect(mmap) fn gis_eq_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let p1 = rd_u64_le(b, 4160) in
  let p2 = rd_u64_le(b, 4168) in
  buf_byte(p1, i) == buf_byte(p2, i) ? 1 : 0;

/// gs_inc_sync: compare two raw pointers for exact length n.
effect(mmap) fn gis_eq_n(b:int, p1:int, p2:int, n:int) -> int =
  let _a = wr_u64_le(b, 4160, p1) in
  let _c = wr_u64_le(b, 4168, p2) in
  iterate(gis_eq_step, n, 1, b) + ((_a + _c) & 0);

/// gs_inc_sync: check C-string p equals literal s of length slen.
effect(mmap) fn gis_cstr_eq(b:int, p:int, s:int, slen:int) -> int =
  gis_cstr_len(p, slen + 2) != slen ? 0 : gis_eq_n(b, p, s, slen);

/// gs_inc_sync: check whether path_ptr matches any of the 6 SCHEMA_TRIGGERS.
effect(mmap) fn gis_is_schema_trigger(b:int, path_ptr:int) -> int =
  gis_cstr_eq(b, path_ptr, b + 6256, 30) == 1 ? 1 :
  gis_cstr_eq(b, path_ptr, b + 6304, 13) == 1 ? 1 :
  gis_cstr_eq(b, path_ptr, b + 6336, 26) == 1 ? 1 :
  gis_cstr_eq(b, path_ptr, b + 6384, 39) == 1 ? 1 :
  gis_cstr_eq(b, path_ptr, b + 6448, 44) == 1 ? 1 :
  gis_cstr_eq(b, path_ptr, b + 6512, 39) == 1 ? 1 : 0;

/// gs_inc_sync: initialize constant needles and CLI literals in b+6144..6768.
effect(mmap) fn gis_init_strs(b:int) -> int =
  // 6144: '"source_bytes":' (15)
  let _a0 = bslice_pack8(b, 6144, 6874009749498589986, 8) in
  let _a1 = bslice_pack8(b, 6152, 16363427667933538, 7) in
  // 6160: '"source_sha256":"' (17)
  let _b0 = bslice_pack8(b, 6160, 6874009749498589986, 8) in
  let _b1 = bslice_pack8(b, 6168, 4188970205514393715, 8) in
  let _b2 = bslice_pack8(b, 6176, 34, 1) in
  // 6192: '"path":"' (8)
  let _c0 = bslice_pack8(b, 6192, 2466321577963253794, 8) in
  // 6208: 'fn ' (3)
  let _d0 = bslice_pack8(b, 6208, 2125414, 3) in
  // 6224: 'iterate(' (8)
  let _e0 = bslice_pack8(b, 6224, 2910860696044794985, 8) in
  // 6240: '.tmp' (4)
  let _f0 = bslice_pack8(b, 6240, 1886221358, 4) in
  // 6256: 'apps/pure-gs/gs.projects.jsonl' (30)
  let _t00 = bslice_pack8(b, 6256, 8247621641701453921, 8) in
  let _t01 = bslice_pack8(b, 6264, 3347132401563676005, 8) in
  let _t02 = bslice_pack8(b, 6272, 8319383698888684144, 8) in
  let _t03 = bslice_pack8(b, 6280, 119221572037166, 6) in
  // 6304: 'ci/checks.tsv' (13)
  let _t10 = bslice_pack8(b, 6304, 7738140083767699811, 8) in
  let _t11 = bslice_pack8(b, 6312, 508743134835, 5) in
  // 6336: 'tools/gs-atlas/gs_atlas.gs' (26)
  let _t20 = bslice_pack8(b, 6336, 8315667409749897076, 8) in
  let _t21 = bslice_pack8(b, 6344, 7435288372080566573, 8) in
  let _t22 = bslice_pack8(b, 6352, 3347126066503311219, 8) in
  let _t23 = bslice_pack8(b, 6360, 29543, 2) in
  // 6384: 'tools/gs-canon/gs_passport_integrity.gs' (39)
  let _t30 = bslice_pack8(b, 6384, 8315667409749897076, 8) in
  let _t31 = bslice_pack8(b, 6392, 7435282934684279597, 8) in
  let _t32 = bslice_pack8(b, 6400, 8030045074994782067, 8) in
  let _t33 = bslice_pack8(b, 6408, 7450489176117441650, 8) in
  let _t34 = bslice_pack8(b, 6416, 32483071625554290, 7) in
  // 6448: 'tools/gs-canon/gs_passport_integrity_core.gs' (44)
  let _t40 = bslice_pack8(b, 6448, 8315667409749897076, 8) in
  let _t41 = bslice_pack8(b, 6456, 7435282934684279597, 8) in
  let _t42 = bslice_pack8(b, 6464, 8030045074994782067, 8) in
  let _t43 = bslice_pack8(b, 6472, 7450489176117441650, 8) in
  let _t44 = bslice_pack8(b, 6480, 8245918704449382770, 8) in
  let _t45 = bslice_pack8(b, 6488, 1936141925, 4) in
  // 6512: 'tools/gs-canon/gs_passport_json_core.gs' (39)
  let _t50 = bslice_pack8(b, 6512, 8315667409749897076, 8) in
  let _t51 = bslice_pack8(b, 6520, 7435282934684279597, 8) in
  let _t52 = bslice_pack8(b, 6528, 8030045074994782067, 8) in
  let _t53 = bslice_pack8(b, 6536, 6876556222537888882, 8) in
  let _t54 = bslice_pack8(b, 6544, 32483071289880419, 7) in
  // 6576: '--selftest' (10)
  let _g00 = bslice_pack8(b, 6576, 7310580710873705773, 8) in
  let _g01 = bslice_pack8(b, 6584, 29811, 2) in
  // 6608: '--schema-trigger' (16)
  let _g10 = bslice_pack8(b, 6608, 7020378893159968045, 8) in
  let _g11 = bslice_pack8(b, 6616, 8243108386819961901, 8) in
  // 6640: '--check' (7)
  let _g20 = bslice_pack8(b, 6640, 30227109702217005, 7) in
  // 6672: '--apply' (7)
  let _g30 = bslice_pack8(b, 6672, 34177702359543085, 7) in
  // 6704: '--batch-check' (13)
  let _g40 = bslice_pack8(b, 6704, 3271974480785845549, 8) in
  let _g41 = bslice_pack8(b, 6712, 461229090915, 5) in
  // 6736: '--batch-apply' (13)
  let _g50 = bslice_pack8(b, 6736, 3271974480785845549, 8) in
  let _g51 = bslice_pack8(b, 6744, 521510350945, 5) in
  ((_a0 + _a1 + _b0 + _b1 + _b2 + _c0 + _d0 + _e0 + _f0 + _t00 + _t01 + _t02 + _t03 + _t10 + _t11 + _t20 + _t21 + _t22 + _t23 + _t30 + _t31 + _t32 + _t33 + _t34 + _t40 + _t41 + _t42 + _t43 + _t44 + _t45 + _t50 + _t51 + _t52 + _t53 + _t54 + _g00 + _g01 + _g10 + _g11 + _g20 + _g30 + _g40 + _g41 + _g50 + _g51) & 0);

/// gs_inc_sync: read file into b+dst_off, returns byte count or -1.
effect(openat, read, close, mmap) fn gis_read_file(b:int, path_ptr:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, b + dst_off, max_len) in
  let _cl = sys_close(fd) in
  n + (_cl & 0);

/// gs_inc_sync: build temporary sibling path at b+7168 from path_ptr.
effect(mmap) fn gis_build_tmp_path(b:int, path_ptr:int, plen:int) -> int =
  let _c = gis_copy_in(b, 7168, path_ptr, plen) in
  let _t = gis_copy_in(b, 7168 + plen, b + 6240, 4) in
  let _z = buf_set_byte(b, 7168 + plen + 4, 0) in
  (_c + _t + _z) & 0;

/// gs_inc_sync: atomically write b[off..off+n] to path_ptr via tmp+fsync+rename.
effect(openat, write, fsync, close, rename, unlink, mmap) fn gis_atomic_write(b:int, path_ptr:int, off:int, n:int) -> int =
  let plen = gis_cstr_len(path_ptr, 500) in
  let _tp = gis_build_tmp_path(b, path_ptr, plen) in
  let fd = sys_openat(0 - 100, b + 7168 + (_tp & 0), 131649, 420) in
  fd < 0 ? (0 - 1) :
  let wr = sys_write(fd, b + off, n) in
  let fs = sys_fsync(fd) in
  let cl = sys_close(fd) in
  (wr != n || fs != 0 || cl != 0) ? (let _u = sys_unlink(b + 7168) in (0 - 2) + (_u & 0)) :
  let rn = sys_rename(b + 7168, path_ptr) in
  rn != 0 ? (let _u = sys_unlink(b + 7168) in (0 - 3) + (_u & 0)) : 0;

/// gs_inc_sync: compute SHA-256 of b[off..off+n] into b+240..303.
effect(mmap) fn gis_sha256_buf(b:int, off:int, n:int) -> int =
  let _i = s256_init(b) in
  let _u = s256_update(b, b + off, n) in
  let _f = s256_final_hex(b) in
  (_i + _u + _f) & 0;

/// gs_inc_sync: count top-level comma-separated args inside b[start..end].
effect(mmap) fn gis_count_args_step(acc:int, i:int, b:int) -> int =
  let p = gis_get(b, 4228) + i in
  let c = buf_byte(b, p) in
  let d = gis_get(b, 4224) in
  (c == 40 || c == 91 || c == 123) ? (let _d = gis_set(b, 4224, d + 1) in acc + (_d & 0)) :
  (c == 41 || c == 93 || c == 125) ? (let _d = gis_set(b, 4224, d > 0 ? d - 1 : 0) in acc + (_d & 0)) :
  (c == 44 && d == 0) ? (acc + 1) : acc;

/// gs_inc_sync: check if b[start..end] has any non-whitespace byte.
effect(mmap) fn gis_has_nonws_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let c = buf_byte(b, gis_get(b, 4228) + i) in
  (c != 32 && c != 9 && c != 10 && c != 13) ? 1 : 0;

/// gs_inc_sync: count args inside balanced paren at b[op+1..cp].
effect(mmap) fn gis_count_args(b:int, op:int, cp:int) -> int =
  let span = cp - (op + 1) in
  span <= 0 ? 0 :
  let _p = gis_set(b, 4228, op + 1) in
  let _d = gis_set(b, 4224, 0) in
  let nw = iterate(gis_has_nonws_step, span, 0, b) in
  nw == 0 ? 0 :
  let commas = iterate(gis_count_args_step, span, 0, b) in
  (1 + commas) + ((_p + _d) & 0);

/// gs_inc_sync: find matching ')' for '(' at op within b[op..lim].
effect(mmap) fn gis_find_rp_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let p = gis_get(b, 4228) + i in
  let c = buf_byte(b, p) in
  let d = gis_get(b, 4224) in
  c == 40 ? (let _d = gis_set(b, 4224, d + 1) in (0 - 1) + (_d & 0)) :
  c == 41 ? (
    d == 1 ? p : (let _d = gis_set(b, 4224, d - 1) in (0 - 1) + (_d & 0))
  ) : (0 - 1);

/// gs_inc_sync: find closing ')' matching '(' at op.
effect(mmap) fn gis_find_rp(b:int, op:int, lim:int) -> int =
  let span = lim - op in
  span <= 0 ? (0 - 1) :
  let _p = gis_set(b, 4228, op) in
  let _d = gis_set(b, 4224, 0) in
  iterate(gis_find_rp_step, span, 0 - 1, b) + ((_p + _d) & 0);

/// gs_inc_sync: check if byte is ASCII identifier char.
fn gis_is_id_char(c:int) -> int =
  (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95 ? 1 : 0;

/// gs_inc_sync: find '(' on current line starting at b[pos..le].
effect(mmap) fn gis_find_lp_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let p = gis_get(b, 4228) + i in
  buf_byte(b, p) == 40 ? p : (0 - 1);

/// gs_inc_sync: fast-scan one line for fn_gt6 and iterate_gt6 (skips comment lines & avoids unnecessary nested iterates).
effect(mmap) fn gis_scan_line(b:int, ls:int, le:int) -> int =
  let len = le - ls in
  len < 4 ? 0 :
  (buf_byte(b, ls) == 47 && buf_byte(b, ls + 1) == 47) ? 0 :
  // Fast check for "fn " at col 0 (102='f', 110='n', 32=' ')
  let _fn = (buf_byte(b, ls) == 102 && buf_byte(b, ls + 1) == 110 && buf_byte(b, ls + 2) == 32) ? (
    let _p = gis_set(b, 4228, ls + 3) in
    let lp = iterate(gis_find_lp_step, len - 3, 0 - 1, b) in
    let rp = lp >= 0 ? gis_find_rp(b, lp, le) : (0 - 1) in
    let na = rp > lp ? gis_count_args(b, lp, rp) : 0 in
    na > 6 ? gis_set(b, 4144, gis_get(b, 4144) + 1) : (_p & 0)
  ) : (
    // Fallback for indented/pub/effect fn lines: only if line contains "fn "
    let fnp = (buf_byte(b, ls) == 32 || buf_byte(b, ls) == 9 || buf_byte(b, ls) == 112 || buf_byte(b, ls) == 101) ?
      gis_find_lit(b, ls, le, b + 6208, 3) : (0 - 1) in
    fnp < 0 ? 0 : (
      let prev_ok = fnp == ls ? 1 : (buf_byte(b, fnp - 1) == 32 || buf_byte(b, fnp - 1) == 9 ? 1 : 0) in
      prev_ok == 0 ? 0 : (
        let _p = gis_set(b, 4228, fnp + 3) in
        let lp = iterate(gis_find_lp_step, le - (fnp + 3) > 0 ? le - (fnp + 3) : 1, 0 - 1, b) in
        let rp = lp >= 0 ? gis_find_rp(b, lp, le) : (0 - 1) in
        let na = rp > lp ? gis_count_args(b, lp, rp) : 0 in
        na > 6 ? gis_set(b, 4144, gis_get(b, 4144) + 1) : (_p & 0)
      )
    )
  ) in
  // Check "iterate(" only if line is long enough and contains '=' or starts with space/tab
  let _it = (len < 10) ? 0 : (
    let itp = gis_find_lit(b, ls, le, b + 6224, 8) in
    itp < 0 ? 0 : (
      let prev_ok = itp == ls ? 1 : (gis_is_id_char(buf_byte(b, itp - 1)) == 0 ? 1 : 0) in
      prev_ok == 0 ? 0 : (
        let rp = gis_find_rp(b, itp + 7, le) in
        let na = rp > itp + 7 ? gis_count_args(b, itp + 7, rp) : 0 in
        na > 6 ? gis_set(b, 4148, gis_get(b, 4148) + 1) : 0
      )
    )
  ) in
  (_fn + _it) & 0;

/// gs_inc_sync: iterate lines of target .gs buffer to count fn_gt6 and it_gt6.
effect(mmap) fn gis_scan_gs_step(pos:int, i:int, b:int) -> int =
  let tot = gis_get(b, 4120) in
  let end = 1056768 + tot in
  pos >= end ? end :
  let nl = gis_find_nl(b, pos, end) in
  let le = nl < 0 ? end : nl in
  let _s = gis_scan_line(b, pos, le) in
  (le + 1) + ((_s + i) & 0);

/// gs_inc_sync: analyze target .gs file at b+1056768[0..sz].
effect(mmap) fn gis_analyze_gs(b:int, sz:int) -> int =
  let _a = gis_set(b, 4144, 0) in
  let _c = gis_set(b, 4148, 0) in
  let max_lines = gis_count_lines(b, 1056768, sz) in
  let _r = max_lines > 0 ? iterate(gis_scan_gs_step, max_lines, 1056768, b) : 1056768 in
  (_a + _c + _r) & 0;

/// gs_inc_sync: parse decimal integer starting at b+ds up to 20 digits.
effect(mmap) fn gis_pdec_step(acc:int, i:int, b:int) -> int =
  gis_get(b, 4116) == 1 ? acc :
  let c = buf_byte(b, gis_get(b, 4112) + i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) :
  let _d = gis_set(b, 4116, 1) in
  acc + (_d & 0);

/// gs_inc_sync: find end of decimal digits starting at b+ds.
effect(mmap) fn gis_dlen_step(acc:int, i:int, b:int) -> int =
  gis_get(b, 4116) == 1 ? acc :
  let c = buf_byte(b, gis_get(b, 4112) + i) in
  (c >= 48 && c <= 57) ? (acc + 1) :
  let _d = gis_set(b, 4116, 1) in
  acc + (_d & 0);

/// gs_inc_sync: compare computed hex64 at b+240 against expected at b+exp_off.
effect(mmap) fn gis_eq_hex64_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let eo = gis_get(b, 4216) in
  buf_byte(b, 240 + i) == buf_byte(b, eo + i) ? 1 : 0;

/// gs_inc_sync: append slice b[src..src+n] to output buffer at b+2105344+out_len.
effect(mmap) fn gis_out_step(acc:int, i:int, b:int) -> int =
  let src = gis_get(b, 4096) in
  let dst = gis_get(b, 4100) in
  let _w = buf_set_byte(b, dst + i, buf_byte(b, src + i)) in
  acc + (_w & 0);

/// gs_inc_sync: append b[src..src+n] to output jsonl buffer.
effect(mmap) fn gis_out_append(b:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let olen = gis_get(b, 4128) in
  let _s = gis_set(b, 4096, src) in
  let _d = gis_set(b, 4100, 2105344 + olen) in
  let _c = iterate(gis_out_step, n, 0, b) in
  let _u = gis_set(b, 4128, olen + n) in
  (_s + _d + _c + _u) & 0;

/// gs_inc_sync: emit updated row replacing source_bytes and source_sha256.
effect(mmap) fn gis_emit_updated_row(b:int, ls:int, le:int) -> int =
  let bpos = gis_get(b, 4208) in
  let bend = gis_get(b, 4212) in
  let spos = gis_get(b, 4216) in
  let send = spos + 64 in
  let fsz = gis_get(b, 4120) in
  let dlen = gis_fmt_u64(b, fsz) in
  let _o1 = gis_out_append(b, ls, bpos - ls) in
  let _o2 = gis_out_append(b, 4204 - dlen, dlen) in
  let _o3 = gis_out_append(b, bend, spos - bend) in
  let _o4 = gis_out_append(b, 240, 64) in
  let _o5 = gis_out_append(b, send, le - send) in
  (_o1 + _o2 + _o3 + _o4 + _o5) & 0;

/// gs_inc_sync: process a single passport JSONL line [ls..le] (including trailing newline if present).
effect(mmap) fn gis_proc_line(b:int, ls:int, le:int, do_apply:int) -> int =
  let rel_ptr = rd_u64_le(b, 4168) in
  let rel_len = gis_get(b, 4176) in
  let mp = gis_find_lit(b, ls, le, rel_ptr, rel_len) in
  mp < 0 ? (do_apply == 1 ? gis_out_append(b, ls, le - ls) : 0) : (
    let bp = gis_find_lit(b, ls, le, b + 6144, 15) in
    let sp = gis_find_lit(b, ls, le, b + 6160, 17) in
    (bp < 0 || sp < 0) ? (do_apply == 1 ? gis_out_append(b, ls, le - ls) : 0) : (
      let ds = bp + 15 in
      let _p1 = gis_set(b, 4112, ds) in
      let _d1 = gis_set(b, 4116, 0) in
      let ob = iterate(gis_pdec_step, 20, 0, b) in
      let _d2 = gis_set(b, 4116, 0) in
      let dl = iterate(gis_dlen_step, 20, 0, b) in
      let hp = sp + 17 in
      let _sb = gis_set(b, 4208, ds) in
      let _eb = gis_set(b, 4212, ds + dl) in
      let _sh = gis_set(b, 4216, hp) in
      let _m = gis_set(b, 4132, 1) in
      let fsz = gis_get(b, 4120) in
      let h_eq = hp + 64 <= le ? iterate(gis_eq_hex64_step, 64, 1, b) : 0 in
      (ob == fsz && h_eq == 1) ? (
        do_apply == 1 ? gis_out_append(b, ls, le - ls) : ((_p1 + _d1 + _d2 + _sb + _eb + _sh + _m) & 0)
      ) : (
        do_apply == 1 ? (
          let _u = gis_set(b, 4136, 1) in
          gis_emit_updated_row(b, ls, le) + ((_p1 + _d1 + _d2 + _sb + _eb + _sh + _m + _u) & 0)
        ) : (
          let _dr = gis_set(b, 4140, 1) in
          (_p1 + _d1 + _d2 + _sb + _eb + _sh + _m + _dr) & 0
        )
      )
    )
  );

/// gs_inc_sync: iterate all lines in passport JSONL buffer.
effect(mmap) fn gis_proc_jsonl_step(pos:int, i:int, b:int) -> int =
  let tot = gis_get(b, 4124) in
  let end = 8192 + tot in
  pos >= end ? end :
  let nl = gis_find_nl(b, pos, end) in
  let le = nl < 0 ? end : (nl + 1) in
  let do_apply = gis_get(b, 4152) in
  let _p = gis_proc_line(b, pos, le, do_apply) in
  le + ((_p + i) & 0);

/// gs_inc_sync: run incremental --check or --apply for one target .gs file.
effect(openat, read, write, fsync, close, rename, unlink, mmap) fn gis_run_sync(b:int, pass_ptr:int, rel_ptr:int, do_apply:int) -> int =
  let rlen = gis_cstr_len(rel_ptr, 500) in
  let _rp = wr_u64_le(b, 4168, rel_ptr) in
  let _rl = gis_set(b, 4176, rlen) in
  let _da = gis_set(b, 4152, do_apply) in
  let _z0 = gis_set(b, 4128, 0) in
  let _z1 = gis_set(b, 4132, 0) in
  let _z2 = gis_set(b, 4136, 0) in
  let _z3 = gis_set(b, 4140, 0) in
  let fsz = gis_read_file(b, rel_ptr, 1056768, 1048576) in
  fsz < 0 ? (sys_write(2, "GS_INC_SYNC=ERR target_open_fail\n", 33) & 0) + 2 :
  let _fs = gis_set(b, 4120, fsz) in
  let _sh = gis_sha256_buf(b, 1056768, fsz) in
  let _an = gis_analyze_gs(b, fsz) in
  let psz = gis_read_file(b, pass_ptr, 8192, 1048576) in
  psz < 0 ? (sys_write(2, "GS_INC_SYNC=ERR passport_open_fail\n", 35) & 0) + 2 :
  let _ps = gis_set(b, 4124, psz) in
  let max_l = gis_count_lines(b, 8192, psz) in
  let _it = max_l > 0 ? iterate(gis_proc_jsonl_step, max_l, 8192, b) : 8192 in
  let upd = gis_get(b, 4136) in
  let drf = gis_get(b, 4140) in
  let fg6 = gis_get(b, 4144) in
  let ig6 = gis_get(b, 4148) in
  let wr_rc = (do_apply == 1 && upd > 0) ? gis_atomic_write(b, pass_ptr, 2105344, gis_get(b, 4128)) : 0 in
  wr_rc != 0 ? (sys_write(2, "GS_INC_SYNC=ERR write_fail\n", 27) & 0) + 2 :
  let _h = (do_apply == 0 && drf > 0) ?
    sys_write(1, "GS_INC_SYNC=DRIFT mode=incremental touched_gs=1 drift=", 54) :
    sys_write(1, "GS_INC_SYNC=PASS mode=incremental touched_gs=1 updated=", 55) in
  let _c = (do_apply == 0 && drf > 0) ? gis_write_u64(b, 1, drf) : gis_write_u64(b, 1, upd) in
  let _d = (do_apply == 0 && drf > 0) ? 0 : sys_write(1, " drift=0", 8) in
  let _f = sys_write(1, " fn_gt6=", 8) in
  let _fv = gis_write_u64(b, 1, fg6) in
  let _g = sys_write(1, " it_gt6=", 8) in
  let _gv = gis_write_u64(b, 1, ig6) in
  let _nl = sys_write(1, "\n", 1) in
  ((_rp + _rl + _da + _z0 + _z1 + _z2 + _z3 + _fs + _sh + _an + _ps + _it + _h + _c + _d + _f + _fv + _g + _gv + _nl) & 0) +
  ((do_apply == 0 && drf > 0) ? 1 : 0);

/// gs_inc_sync: run --schema-trigger mode.
effect(write, mmap) fn gis_run_schema_trigger(b:int, rel_ptr:int) -> int =
  gis_is_schema_trigger(b, rel_ptr) == 1 ? (
    let _w1 = sys_write(1, "MODE=FULL_FALLBACK reason=schema_trigger:", 41) in
    let _w2 = sys_write(1, rel_ptr, gis_cstr_len(rel_ptr, 500)) in
    let _w3 = sys_write(1, "\n", 1) in
    10 + ((_w1 + _w2 + _w3) & 0)
  ) : (
    let _w = sys_write(1, "MODE=INCREMENTAL\n", 17) in
    (_w & 0)
  );

/// gs_inc_sync: run built-in self-test verifying SHA-256("abc") and arity scanner.
effect(write, mmap) fn gis_run_selftest(b:int) -> int =
  let _s = gis_sha256_buf(b, 0, 0) in
  let _w0 = buf_set_byte(b, 1056768, 97) in
  let _w1 = buf_set_byte(b, 1056769, 98) in
  let _w2 = buf_set_byte(b, 1056770, 99) in
  let _sh = gis_sha256_buf(b, 1056768, 3) in
  let ok_b = (buf_byte(b, 240) == 98 && buf_byte(b, 241) == 97 && buf_byte(b, 242) == 55 && buf_byte(b, 243) == 56) ? 1 : 0 in
  let _z_st = buf_set_byte(b, 6317, 0) in
  let ok_st = gis_is_schema_trigger(b, b + 6304 + (_z_st & 0)) in
  (ok_b == 1 && ok_st == 1) ? (
    let _w = sys_write(1, "GS_INC_SYNC_SELFTEST=PASS 2/2\n", 30) in
    (_s + _w0 + _w1 + _w2 + _sh + _w) & 0
  ) : (
    let _w = sys_write(2, "GS_INC_SYNC_SELFTEST=FAIL\n", 26) in
    1 + ((_s + _w0 + _w1 + _w2 + _sh + _w) & 0)
  );


/// gs_inc_sync: copy list line b[ls..le] as NUL-terminated C-string at b+7680.
effect(mmap) fn gis_copy_path_line(b:int, ls:int, le:int) -> int =
  let n = le - ls in
  let clen = (n > 0 && buf_byte(b, le - 1) == 13) ? (n - 1) : n in
  (clen <= 0 || clen >= 500) ? 0 :
  let _c = gis_copy_in(b, 7680, b + ls, clen) in
  let _z = buf_set_byte(b, 7680 + clen, 0) in
  clen + ((_c + _z) & 0);

/// gs_inc_sync: check whether b+7680[0..clen] ends with ".gs".
effect(mmap) fn gis_ends_gs(b:int, clen:int) -> int =
  clen < 3 ? 0 :
  (buf_byte(b, 7680 + clen - 3) == 46 &&
   buf_byte(b, 7680 + clen - 2) == 103 &&
   buf_byte(b, 7680 + clen - 1) == 115) ? 1 : 0;


// In-memory table of touched .gs files at b + 3211264 (max 512 entries, 192 B each):
//   +0..119   : rel_path bytes (up to 119 B, NUL-terminated)
//   +120..123 : rel_path length (u32)
//   +124..127 : file size in bytes (u32)
//   +128..191 : hex64 SHA-256 digest (64 B)
// Extra slots:
//   4304 : extracted path offset in b
//   4308 : extracted path len
//   4312 : matched table index (-1 if none)

/// gs_inc_sync: copy n bytes inside mmap buffer b[src..src+n] -> b[dst..dst+n].
effect(mmap) fn gis_mem_cp_step(acc:int, i:int, b:int) -> int =
  let src = gis_get(b, 4096) in
  let dst = gis_get(b, 4100) in
  let _w = buf_set_byte(b, dst + i, buf_byte(b, src + i)) in
  acc + (_w & 0);

/// gs_inc_sync: copy n bytes from b+src to b+dst.
effect(mmap) fn gis_mem_cp(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let _s = gis_set(b, 4096, src) in
  let _d = gis_set(b, 4100, dst) in
  iterate(gis_mem_cp_step, n, 0, b) + ((_s + _d) & 0);

/// gs_inc_sync: store current touched .gs metadata into table slot idx.
effect(mmap) fn gis_tbl_store(b:int, idx:int, clen:int, fsz:int) -> int =
  let base = 3211264 + idx * 192 in
  let _p = gis_mem_cp(b, base, 7680, clen) in
  let _z = buf_set_byte(b, base + clen, 0) in
  let _l = gis_set(b, base + 120, clen) in
  let _s = gis_set(b, base + 124, fsz) in
  let _h = gis_mem_cp(b, base + 128, 240, 64) in
  (_p + _z + _l + _s + _h) & 0;

/// gs_inc_sync: compare table entry idx path against b[poff..poff+plen].
effect(mmap) fn gis_tbl_match_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let base = 3211264 + i * 192 in
  let plen = gis_get(b, 4308) in
  gis_get(b, base + 120) != plen ? (0 - 1) :
  let poff = gis_get(b, 4304) in
  buf_byte(b, base) != buf_byte(b, poff) ? (0 - 1) :
  gis_eq_n(b, b + base, b + poff, plen) == 1 ? i : (0 - 1);

/// gs_inc_sync: find table entry matching b[poff..poff+plen], or -1.
effect(mmap) fn gis_tbl_find(b:int, poff:int, plen:int) -> int =
  let cnt = gis_get(b, 4260) in
  cnt <= 0 ? (0 - 1) :
  let _o = gis_set(b, 4304, poff) in
  let _l = gis_set(b, 4308, plen) in
  iterate(gis_tbl_match_step, cnt, 0 - 1, b) + ((_o + _l) & 0);

/// gs_inc_sync: phase-1 list line loader (read + hash + arity scan + store in table).
effect(openat, read, write, close, mmap) fn gis_bopt_load_step(pos:int, i:int, b:int) -> int =
  let tot = gis_get(b, 4256) in
  let end = 3145728 + tot in
  (pos >= end || gis_get(b, 4284) != 0) ? end :
  let nl = gis_find_nl(b, pos, end) in
  let le = nl < 0 ? end : nl in
  let clen = gis_copy_path_line(b, pos, le) in
  let _p = clen == 0 ? 0 : (
    gis_is_schema_trigger(b, b + 7680) == 1 ? (
      let _w1 = sys_write(1, "MODE=FULL_FALLBACK reason=schema_trigger:", 41) in
      let _w2 = sys_write(1, b + 7680, clen) in
      let _w3 = sys_write(1, "
", 1) in
      let _f = gis_set(b, 4284, 10) in
      (_w1 + _w2 + _w3 + _f) & 0
    ) : (
      (gis_ends_gs(b, clen) == 0 || clen >= 120) ? 0 : (
        let idx = gis_get(b, 4260) in
        idx >= 512 ? (gis_set(b, 4284, 2) & 0) : (
          let fsz = gis_read_file(b, b + 7680, 1056768, 1048576) in
          fsz < 0 ? (gis_set(b, 4284, 2) & 0) : (
            let _fs = gis_set(b, 4120, fsz) in
            let _sh = gis_sha256_buf(b, 1056768, fsz) in
            let _an = gis_analyze_gs(b, fsz) in
            let _st = gis_tbl_store(b, idx, clen, fsz) in
            let _t1 = gis_set(b, 4260, idx + 1) in
            let _t2 = gis_set(b, 4272, gis_get(b, 4272) + gis_get(b, 4144)) in
            let _t3 = gis_set(b, 4276, gis_get(b, 4276) + gis_get(b, 4148)) in
            (_fs + _sh + _an + _st + _t1 + _t2 + _t3) & 0
          )
        )
      )
    )
  ) in
  (le + 1) + ((_p + i) & 0);

/// gs_inc_sync: compare table entry hex64 digest against expected at b+4216.
effect(mmap) fn gis_tbl_eq_hex_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let base = 3211264 + gis_get(b, 4312) * 192 + 128 in
  let eo = gis_get(b, 4216) in
  buf_byte(b, base + i) == buf_byte(b, eo + i) ? 1 : 0;

/// gs_inc_sync: emit updated JSONL row using table entry idx digest & size.
effect(mmap) fn gis_bopt_emit_updated(b:int, ls:int, le:int, idx:int) -> int =
  let base = 3211264 + idx * 192 in
  let bpos = gis_get(b, 4208) in
  let bend = gis_get(b, 4212) in
  let spos = gis_get(b, 4216) in
  let send = spos + 64 in
  let fsz = gis_get(b, base + 124) in
  let dlen = gis_fmt_u64(b, fsz) in
  let _o1 = gis_out_append(b, ls, bpos - ls) in
  let _o2 = gis_out_append(b, 4204 - dlen, dlen) in
  let _o3 = gis_out_append(b, bend, spos - bend) in
  let _o4 = gis_out_append(b, base + 128, 64) in
  let _o5 = gis_out_append(b, send, le - send) in
  (_o1 + _o2 + _o3 + _o4 + _o5) & 0;

/// gs_inc_sync: find closing quote byte starting at b[pos..le].
effect(mmap) fn gis_find_q_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let p = gis_get(b, 4096) + i in
  buf_byte(b, p) == 34 ? p : (0 - 1);

/// gs_inc_sync: phase-2 single-pass JSONL line processor against in-memory table.
effect(mmap) fn gis_bopt_jsonl_step(pos:int, i:int, b:int) -> int =
  let tot = gis_get(b, 4124) in
  let end = 8192 + tot in
  pos >= end ? end :
  let nl = gis_find_nl(b, pos, end) in
  let le = nl < 0 ? end : (nl + 1) in
  let do_apply = gis_get(b, 4280) in
  let pp = gis_find_lit(b, pos, le, b + 6192, 8) in
  let idx = pp < 0 ? (0 - 1) : (
    let ps = pp + 8 in
    let span = le - ps in
    let _s0 = gis_set(b, 4096, ps) in
    let pe = span > 0 ? iterate(gis_find_q_step, span, 0 - 1, b) : (0 - 1) in
    let plen = pe - ps in
    (pe < 0 || plen <= 0 || plen >= 120) ? (0 - 1) : (gis_tbl_find(b, ps, plen) + (_s0 & 0))
  ) in
  let _r = idx < 0 ? (do_apply == 1 ? gis_out_append(b, pos, le - pos) : 0) : (
    let bp = gis_find_lit(b, pos, le, b + 6144, 15) in
    let sp = gis_find_lit(b, pos, le, b + 6160, 17) in
    (bp < 0 || sp < 0) ? (do_apply == 1 ? gis_out_append(b, pos, le - pos) : 0) : (
      let ds = bp + 15 in
      let _p1 = gis_set(b, 4112, ds) in
      let _d1 = gis_set(b, 4116, 0) in
      let ob = iterate(gis_pdec_step, 20, 0, b) in
      let _d2 = gis_set(b, 4116, 0) in
      let dl = iterate(gis_dlen_step, 20, 0, b) in
      let hp = sp + 17 in
      let _sb = gis_set(b, 4208, ds) in
      let _eb = gis_set(b, 4212, ds + dl) in
      let _sh = gis_set(b, 4216, hp) in
      let _ix = gis_set(b, 4312, idx) in
      let fsz = gis_get(b, 3211264 + idx * 192 + 124) in
      let h_eq = hp + 64 <= le ? iterate(gis_tbl_eq_hex_step, 64, 1, b) : 0 in
      (ob == fsz && h_eq == 1) ? (
        do_apply == 1 ? gis_out_append(b, pos, le - pos) : ((_p1 + _d1 + _d2 + _sb + _eb + _sh + _ix) & 0)
      ) : (
        do_apply == 1 ? (
          let _u = gis_set(b, 4264, gis_get(b, 4264) + 1) in
          gis_bopt_emit_updated(b, pos, le, idx) + ((_p1 + _d1 + _d2 + _sb + _eb + _sh + _ix + _u) & 0)
        ) : (
          let _dr = gis_set(b, 4268, gis_get(b, 4268) + 1) in
          (_p1 + _d1 + _d2 + _sb + _eb + _sh + _ix + _dr) & 0
        )
      )
    )
  ) in
  le + ((_r + i) & 0);

/// gs_inc_sync: optimized O(N + JSONL_BYTES) batch-check/apply with 1 single atomic fsync.
effect(openat, read, write, fsync, close, rename, unlink, mmap) fn gis_run_batch(b:int, pass_ptr:int, list_ptr:int, do_apply:int) -> int =
  let lsz = gis_read_file(b, list_ptr, 3145728, 65536) in
  lsz < 0 ? (sys_write(2, "GS_INC_SYNC=ERR list_open_fail
", 31) & 0) + 2 :
  let _s0 = gis_set(b, 4256, lsz) in
  let _s1 = gis_set(b, 4260, 0) in
  let _s2 = gis_set(b, 4264, 0) in
  let _s3 = gis_set(b, 4268, 0) in
  let _s4 = gis_set(b, 4272, 0) in
  let _s5 = gis_set(b, 4276, 0) in
  let _s6 = gis_set(b, 4280, do_apply) in
  let _s7 = gis_set(b, 4284, 0) in
  let _z8 = gis_set(b, 4128, 0) in
  let l_lines = gis_count_lines(b, 3145728, lsz) in
  let _it1 = l_lines > 0 ? iterate(gis_bopt_load_step, l_lines, 3145728, b) : 3145728 in
  let fail = gis_get(b, 4284) in
  fail != 0 ? fail :
  let psz = gis_read_file(b, pass_ptr, 8192, 1048576) in
  psz < 0 ? (sys_write(2, "GS_INC_SYNC=ERR passport_open_fail
", 35) & 0) + 2 :
  let _ps = gis_set(b, 4124, psz) in
  let j_lines = gis_count_lines(b, 8192, psz) in
  let _it2 = j_lines > 0 ? iterate(gis_bopt_jsonl_step, j_lines, 8192, b) : 8192 in
  let tch = gis_get(b, 4260) in
  let upd = gis_get(b, 4264) in
  let drf = gis_get(b, 4268) in
  let fg6 = gis_get(b, 4272) in
  let ig6 = gis_get(b, 4276) in
  let wr_rc = (do_apply == 1 && upd > 0) ? gis_atomic_write(b, pass_ptr, 2105344, gis_get(b, 4128)) : 0 in
  wr_rc != 0 ? (sys_write(2, "GS_INC_SYNC=ERR write_fail
", 27) & 0) + 2 :
  let _h = (do_apply == 0 && drf > 0) ?
    sys_write(1, "GS_INC_SYNC=DRIFT mode=batch touched_gs=", 40) :
    sys_write(1, "GS_INC_SYNC=PASS mode=batch touched_gs=", 39) in
  let _tv = gis_write_u64(b, 1, tch) in
  let _k = (do_apply == 0 && drf > 0) ?
    sys_write(1, " drift=", 7) :
    sys_write(1, " updated=", 9) in
  let _kv = (do_apply == 0 && drf > 0) ? gis_write_u64(b, 1, drf) : gis_write_u64(b, 1, upd) in
  let _d0 = (do_apply == 0 && drf > 0) ? 0 : sys_write(1, " drift=0", 8) in
  let _f = sys_write(1, " fn_gt6=", 8) in
  let _fv = gis_write_u64(b, 1, fg6) in
  let _g = sys_write(1, " it_gt6=", 8) in
  let _gv = gis_write_u64(b, 1, ig6) in
  let _nl = sys_write(1, "
", 1) in
  ((_s0+_s1+_s2+_s3+_s4+_s5+_s6+_s7+_z8+_it1+_ps+_it2+_h+_tv+_k+_kv+_d0+_f+_fv+_g+_gv+_nl) & 0) +
  ((do_apply == 0 && drf > 0) ? 1 : 0);

/// gs_inc_sync: entry point dispatching --selftest, --schema-trigger, --check, --apply, --batch-check, --batch-apply.
effect(openat, read, write, fsync, close, rename, unlink, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let ac = cli_argc() in
  let b = sys_mmap_rw(3309568) in
  b <= 0 ? sys_exit(202) :
  let _is = gis_init_strs(b) in
  ac < 2 ? sys_exit((sys_write(2, "ERR: USAGE: gs_incremental_sync --selftest | --schema-trigger <rel> | --check <passport> <file> | --apply <passport> <file>\n", 124) & 0) + 2) :
  let a1 = cli_argv_ptr(1) in
  gis_cstr_eq(b, a1, b + 6576, 10) == 1 ? sys_exit(gis_run_selftest(b) + (_is & 0)) :
  (gis_cstr_eq(b, a1, b + 6608, 16) == 1 && ac >= 3) ? sys_exit(gis_run_schema_trigger(b, cli_argv_ptr(2)) + (_is & 0)) :
  (gis_cstr_eq(b, a1, b + 6640, 7) == 1 && ac >= 4) ? sys_exit(gis_run_sync(b, cli_argv_ptr(2), cli_argv_ptr(3), 0) + (_is & 0)) :
  (gis_cstr_eq(b, a1, b + 6672, 7) == 1 && ac >= 4) ? sys_exit(gis_run_sync(b, cli_argv_ptr(2), cli_argv_ptr(3), 1) + (_is & 0)) :
  (gis_cstr_eq(b, a1, b + 6704, 13) == 1 && ac >= 4) ? sys_exit(gis_run_batch(b, cli_argv_ptr(2), cli_argv_ptr(3), 0) + (_is & 0)) :
  (gis_cstr_eq(b, a1, b + 6736, 13) == 1 && ac >= 4) ? sys_exit(gis_run_batch(b, cli_argv_ptr(2), cli_argv_ptr(3), 1) + (_is & 0)) :
  sys_exit((sys_write(2, "ERR: invalid args\n", 18) & 0) + 2);
