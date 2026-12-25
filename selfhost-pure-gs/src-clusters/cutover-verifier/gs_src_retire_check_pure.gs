// Pure-GS Zero-Libc Core: gs_src_retire_check_pure
// Deterministic core mirroring selfhost-pure-gs/src-clusters/cutover-verifier/gs_src_retire_check.c
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..1023]    : Input A bytes (path / TSV header / TSV row / string)
//   s[1024..1535] : Input B bytes (prefix for op 3)
//   s[2048]       : magic 827606354 ("RET1")
//   s[2049]       : op
//                   1 = path_is_safe(A[0..lenA]) -> aux0=1/0
//                   2 = ends_with_mjs(A[0..lenA]) -> aux0=1/0
//                   3 = starts_with(A[0..lenA], B[0..lenB]) -> aux0=1/0
//                   4 = is_tsv_header(A[0..lenA]) -> aux0=1/0
//                   5 = classify_path(A[0..lenA]) -> aux0=0(other)/1(stdlib)/2(adapters)/3(root)
//                   6 = is_unblocked(A[0..lenA]) -> aux0=1/0 ("none")
//                   7 = parse_tsv_row_check(A[0..lenA]) -> aux0=1(ok)/0(bad), aux1=class_id|(unblocked<<4)
//                   8 = stat_mode_check(s[2053]=mode, s[2054]=want_dir) -> aux0=1/0
//                   9 = retire_verdict(dups,missing_src,missing_elf,unmapped,total,disk) -> aux0=1/0
//                  99 = selftest() -> ok=1, aux0=passed, aux1=total (12/12)
//   s[2050]       : lenA (0..1024)
//   s[2051]       : lenB (0..512)
//   s[2052]       : flags (must be 0)
//   s[2053..2058] : integer arguments for op 8/9
//   s[3968]       : ok (1=PASS, 0=FAIL)
//   s[3969]       : err_code (0=OK, 1=bad_magic, 2=bad_flags, 3=bad_len, 4=bad_op)
//   s[3970]       : out_len (0)
//   s[3971]       : aux0
//   s[3972]       : aux1
//   s[3980..3999] : scratch state words

fn ret_magic() -> int = 827606354;

fn ret_b(s:ints, off:int) -> int =
  ints_get(s, off, 0) & 255;

fn ret_set_hdr(s:ints, ok:int, err:int, olen:int, a0:int, a1:int) -> ints =
  let s0 = ints_set(s, 3968, ok) in
  let s1 = ints_set(s0, 3969, err) in
  let s2 = ints_set(s1, 3970, olen) in
  let s3 = ints_set(s2, 3971, a0) in
  ints_set(s3, 3972, a1);

fn ret_fail(s:ints, err:int) -> ints =
  ret_set_hdr(s, 0, err, 0, 0, 0);

// --- path_is_safe(base, len) ---
// Mirrors C: non-empty, len<=512, no NUL byte, no '..' path segment.
// Scratch: s[3980]=seg_len, s[3981]=seg_dots, s[3982]=ok
fn ret_safe_step(s:ints, i:int, base:int) -> ints =
  let c = ret_b(s, base + i) in
  let ok = ints_get(s, 3982, 1) in
  let sl = ints_get(s, 3980, 0) in
  let sd = ints_get(s, 3981, 0) in
  c == 0 ? ints_set(s, 3982, 0) :
  c == 47 ? (
    let bad = (sl == 2 && sd == 2) ? 1 : 0 in
    let s0 = ints_set(s, 3980, 0) in
    let s1 = ints_set(s0, 3981, 0) in
    bad == 1 ? ints_set(s1, 3982, 0) : s1
  ) : (
    let s0 = ints_set(s, 3980, sl + 1) in
    let s1 = c == 46 ? ints_set(s0, 3981, sd + 1) : s0 in
    ok == 0 ? ints_set(s1, 3982, 0) : s1
  );

fn ret_path_safe_calc(s:ints, base:int, len:int) -> ints =
  (len <= 0 || len > 512) ? ints_set(s, 3982, 0) :
  let s0 = ints_set(s, 3980, 0) in
  let s1 = ints_set(s0, 3981, 0) in
  let s2 = ints_set(s1, 3982, 1) in
  let s3 = iterate(ret_safe_step, len, s2, base) in
  let sl = ints_get(s3, 3980, 0) in
  let sd = ints_get(s3, 3981, 0) in
  (sl == 2 && sd == 2) ? ints_set(s3, 3982, 0) : s3;

fn ret_path_is_safe_op(s:ints, la:int) -> ints =
  let s1 = ret_path_safe_calc(s, 0, la) in
  let ok = ints_get(s1, 3982, 0) in
  ret_set_hdr(s1, 1, 0, 0, ok, 0);

// --- ends_with_mjs(base, len) ---
// Mirrors C: len >= 5 && s[len-4..len-1] == ".mjs"
fn ret_ends_mjs_val(s:ints, base:int, len:int) -> int =
  len < 5 ? 0 :
  (ret_b(s, base + len - 4) == 46 &&
   ret_b(s, base + len - 3) == 109 &&
   ret_b(s, base + len - 2) == 106 &&
   ret_b(s, base + len - 1) == 115) ? 1 : 0;

// --- starts_with(baseA, lenA, baseB, lenB) ---
fn ret_pfx_step(s:ints, i:int, baseA:int, baseB:int) -> ints =
  ret_b(s, baseA + i) == ret_b(s, baseB + i) ? s : ints_set(s, 3982, 0);

fn ret_starts_with_calc(s:ints, baseA:int, lenA:int, baseB:int, lenB:int) -> ints =
  lenB > lenA ? ints_set(s, 3982, 0) :
  let s0 = ints_set(s, 3982, 1) in
  iterate(ret_pfx_step, lenB, s0, baseA, baseB);

// --- exact TSV header: "path\tcluster\treplacement_elf\tblockers" (37 bytes) ---
fn ret_tsv_hdr_char(i:int) -> int =
  i==0?112: i==1?97: i==2?116: i==3?104: i==4?9: i==5?99: i==6?108: i==7?117: i==8?115: i==9?116:
  i==10?101: i==11?114: i==12?9: i==13?114: i==14?101: i==15?112: i==16?108: i==17?97: i==18?99: i==19?101:
  i==20?109: i==21?101: i==22?110: i==23?116: i==24?95: i==25?101: i==26?108: i==27?102: i==28?9: i==29?98:
  i==30?108: i==31?111: i==32?99: i==33?107: i==34?101: i==35?114: 115;

fn ret_hdr_step(s:ints, i:int, base:int) -> ints =
  ret_b(s, base + i) == ret_tsv_hdr_char(i) ? s : ints_set(s, 3982, 0);

fn ret_is_tsv_hdr_calc(s:ints, base:int, len:int) -> ints =
  len != 37 ? ints_set(s, 3982, 0) :
  let s0 = ints_set(s, 3982, 1) in
  iterate(ret_hdr_step, 37, s0, base);

// --- classify_path: 1="src/stdlib/", 2="src/adapters/", 3="src/", 0=other ---
fn ret_is_src(s:ints, base:int, len:int) -> int =
  len < 4 ? 0 :
  (ret_b(s, base) == 115 && ret_b(s, base + 1) == 114 && ret_b(s, base + 2) == 99 && ret_b(s, base + 3) == 47) ? 1 : 0;

fn ret_is_stdlib(s:ints, base:int, len:int) -> int =
  len < 11 ? 0 :
  (ret_is_src(s, base, len) == 1 &&
   ret_b(s, base + 4) == 115 && ret_b(s, base + 5) == 116 && ret_b(s, base + 6) == 100 &&
   ret_b(s, base + 7) == 108 && ret_b(s, base + 8) == 105 && ret_b(s, base + 9) == 98 &&
   ret_b(s, base + 10) == 47) ? 1 : 0;

fn ret_is_adapters(s:ints, base:int, len:int) -> int =
  len < 13 ? 0 :
  (ret_is_src(s, base, len) == 1 &&
   ret_b(s, base + 4) == 97 && ret_b(s, base + 5) == 100 && ret_b(s, base + 6) == 97 &&
   ret_b(s, base + 7) == 112 && ret_b(s, base + 8) == 116 && ret_b(s, base + 9) == 101 &&
   ret_b(s, base + 10) == 114 && ret_b(s, base + 11) == 115 && ret_b(s, base + 12) == 47) ? 1 : 0;

fn ret_classify_val(s:ints, base:int, len:int) -> int =
  ret_is_stdlib(s, base, len) == 1 ? 1 :
  ret_is_adapters(s, base, len) == 1 ? 2 :
  ret_is_src(s, base, len) == 1 ? 3 : 0;

// --- is_unblocked ("none") ---
fn ret_is_none_val(s:ints, base:int, len:int) -> int =
  len != 4 ? 0 :
  (ret_b(s, base) == 110 && ret_b(s, base + 1) == 111 &&
   ret_b(s, base + 2) == 110 && ret_b(s, base + 3) == 101) ? 1 : 0;

// --- parse_tsv_row_check(A[0..lenA]) ---
// Splits into 4 tab-separated columns.
// Scratch: s[3983]=col, s[3984]=c1_end, s[3985]=c2_start, s[3986]=c2_end,
//          s[3987]=c3_start, s[3988]=c3_end, s[3989]=c4_start, s[3990]=tab_cnt
fn ret_row_scan_step(s:ints, i:int, base:int) -> ints =
  let c = ret_b(s, base + i) in
  c != 9 ? s :
  let tc = ints_get(s, 3990, 0) in
  let s0 = ints_set(s, 3990, tc + 1) in
  tc == 0 ? ints_set(ints_set(s0, 3984, i), 3985, i + 1) :
  tc == 1 ? ints_set(ints_set(s0, 3986, i), 3987, i + 1) :
  tc == 2 ? ints_set(ints_set(s0, 3988, i), 3989, i + 1) :
  s0;

fn ret_row_check_op(s:ints, la:int) -> ints =
  la <= 0 ? ret_set_hdr(s, 1, 0, 0, 0, 0) :
  let s0 = ints_set(s, 3990, 0) in
  let s1 = iterate(ret_row_scan_step, la, s0, 0) in
  let tc = ints_get(s1, 3990, 0) in
  tc < 3 ? ret_set_hdr(s1, 1, 0, 0, 0, 0) :
  let c1_len = ints_get(s1, 3984, 0) in
  let c2_s = ints_get(s1, 3985, 0) in
  let c2_e = ints_get(s1, 3986, 0) in
  let c3_s = ints_get(s1, 3987, 0) in
  let c3_e = ints_get(s1, 3988, 0) in
  let c4_s = ints_get(s1, 3989, 0) in
  let c2_len = c2_e - c2_s in
  let c3_len = c3_e - c3_s in
  let c4_len = la - c4_s in
  (c1_len <= 0 || c2_len <= 0 || c3_len <= 0 || c4_len <= 0 || c1_len >= 128) ?
    ret_set_hdr(s1, 1, 0, 0, 0, 0) :
  let s2 = ret_path_safe_calc(s1, 0, c1_len) in
  let p1_ok = ints_get(s2, 3982, 0) in
  let s3 = ret_path_safe_calc(s2, c3_s, c3_len) in
  let p3_ok = ints_get(s3, 3982, 0) in
  (p1_ok == 0 || p3_ok == 0) ? ret_set_hdr(s3, 1, 0, 0, 0, 0) :
  let cls = ret_classify_val(s3, 0, c1_len) in
  let unblk = ret_is_none_val(s3, c4_s, c4_len) in
  ret_set_hdr(s3, 1, 0, 0, 1, cls + (unblk << 4));

// --- stat_mode_check: S_IFMT=61440 (0170000), S_IFREG=32768 (0100000), S_IFDIR=16384 (0040000) ---
fn ret_stat_mode_val(mode:int, want_dir:int) -> int =
  let fmt = mode & 61440 in
  want_dir != 0 ? (fmt == 16384 ? 1 : 0) : (fmt == 32768 ? 1 : 0);

// --- retire_verdict ---
fn ret_verdict_val(dups:int, miss_s:int, miss_e:int, unmap:int, total:int, disk:int) -> int =
  (dups == 0 && miss_s == 0 && miss_e == 0 && unmap == 0 && total == disk) ? 1 : 0;

// --- selftest (12/12 checks, covering C's 3/3 + all helpers) ---
fn ret_wr_b(s:ints, off:int, c:int) -> ints = ints_set(s, off, c);

fn ret_selftest_op(s:ints) -> ints =
  // 1. path_is_safe("src/a") == 1
  let s0 = ret_wr_b(ret_wr_b(ret_wr_b(ret_wr_b(ret_wr_b(s, 3000, 115), 3001, 114), 3002, 99), 3003, 47), 3004, 97) in
  let s1 = ret_path_safe_calc(s0, 3000, 5) in
  let c1 = ints_get(s1, 3982, 0) == 1 ? 1 : 0 in
  // 2. path_is_safe("..") == 0
  let s2 = ret_wr_b(ret_wr_b(s1, 3010, 46), 3011, 46) in
  let s3 = ret_path_safe_calc(s2, 3010, 2) in
  let c2 = ints_get(s3, 3982, 0) == 0 ? 1 : 0 in
  // 3. path_is_safe("a/../b") == 0
  let s4 = ret_wr_b(ret_wr_b(ret_wr_b(ret_wr_b(ret_wr_b(ret_wr_b(s3, 3020, 97), 3021, 47), 3022, 46), 3023, 46), 3024, 47), 3025, 98) in
  let s5 = ret_path_safe_calc(s4, 3020, 6) in
  let c3 = ints_get(s5, 3982, 0) == 0 ? 1 : 0 in
  // 4. ends_with_mjs("a.mjs") == 1
  let s6 = ret_wr_b(ret_wr_b(ret_wr_b(ret_wr_b(ret_wr_b(s5, 3030, 97), 3031, 46), 3032, 109), 3033, 106), 3034, 115) in
  let c4 = ret_ends_mjs_val(s6, 3030, 5) == 1 ? 1 : 0 in
  // 5. ends_with_mjs("a.js") == 0
  let c5 = ret_ends_mjs_val(s6, 3030, 4) == 0 ? 1 : 0 in
  // 6. classify("src/a") == 3
  let c6 = ret_classify_val(s6, 3000, 5) == 3 ? 1 : 0 in
  // 7. is_unblocked("none") == 1
  let s7 = ret_wr_b(ret_wr_b(ret_wr_b(ret_wr_b(s6, 3040, 110), 3041, 111), 3042, 110), 3043, 101) in
  let c7 = ret_is_none_val(s7, 3040, 4) == 1 ? 1 : 0 in
  // 8. is_unblocked("a.mjs") == 0
  let c8 = ret_is_none_val(s7, 3030, 5) == 0 ? 1 : 0 in
  // 9. stat_mode reg
  let c9 = ret_stat_mode_val(33188, 0) == 1 ? 1 : 0 in
  // 10. stat_mode dir
  let c10 = ret_stat_mode_val(16877, 1) == 1 ? 1 : 0 in
  // 11. verdict pass
  let c11 = ret_verdict_val(0, 0, 0, 0, 33, 33) == 1 ? 1 : 0 in
  // 12. verdict fail
  let c12 = ret_verdict_val(0, 0, 0, 1, 33, 34) == 0 ? 1 : 0 in
  let passed = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 in
  ret_set_hdr(s7, 1, 0, 0, passed, 12);

fn ret_dispatch(s:ints, op:int, la:int, lb:int) -> ints =
  op == 99 ? ret_selftest_op(s) :
  op == 1  ? ret_path_is_safe_op(s, la) :
  op == 2  ? ret_set_hdr(s, 1, 0, 0, ret_ends_mjs_val(s, 0, la), 0) :
  op == 3  ? (
    let s1 = ret_starts_with_calc(s, 0, la, 1024, lb) in
    ret_set_hdr(s1, 1, 0, 0, ints_get(s1, 3982, 0), 0)
  ) :
  op == 4  ? (
    let s1 = ret_is_tsv_hdr_calc(s, 0, la) in
    ret_set_hdr(s1, 1, 0, 0, ints_get(s1, 3982, 0), 0)
  ) :
  op == 5  ? ret_set_hdr(s, 1, 0, 0, ret_classify_val(s, 0, la), 0) :
  op == 6  ? ret_set_hdr(s, 1, 0, 0, ret_is_none_val(s, 0, la), 0) :
  op == 7  ? ret_row_check_op(s, la) :
  op == 8  ? ret_set_hdr(s, 1, 0, 0, ret_stat_mode_val(ints_get(s, 2053, 0), ints_get(s, 2054, 0)), 0) :
  op == 9  ? ret_set_hdr(s, 1, 0, 0, ret_verdict_val(
    ints_get(s, 2053, 0), ints_get(s, 2054, 0), ints_get(s, 2055, 0),
    ints_get(s, 2056, 0), ints_get(s, 2057, 0), ints_get(s, 2058, 0)
  ), 0) :
  ret_fail(s, 4);

fn main(s:ints) -> ints =
  let magic = ints_get(s, 2048, 0) in
  let op = ints_get(s, 2049, 0) in
  let la = ints_get(s, 2050, 0) in
  let lb = ints_get(s, 2051, 0) in
  let flags = ints_get(s, 2052, 0) in
  magic != ret_magic() ? ret_fail(s, 1) :
  flags != 0 ? ret_fail(s, 2) :
  (la < 0 || la > 1024 || lb < 0 || lb > 512) ? ret_fail(s, 3) :
  ret_dispatch(s, op, la, lb);
