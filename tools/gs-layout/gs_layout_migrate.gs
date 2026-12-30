/// Pure-GS zero-libc zero-rodata canonical project migrator (v5.3 -> v5.5).
/// Usage: gs_layout_migrate <project_dir>
/// Exit: 0=MIGRATE_OK v55 (idempotent), 1=MIGRATE_FAIL <reason>.

/// Read one unsigned byte at arena offset off.
effect(mmap) fn lm_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte val into arena slot at byte offset off.
effect(mmap) fn lm_wr_u8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let old = buf_u64(b, a) in
  let mask = 255 << sh in
  let _w = buf_set_u64(b, a, (old & (0 - 1 - mask)) | ((val & 255) << sh)) in
  b;

/// Copy argv[idx] byte i into arena[dst..dst+lim] until NUL.
effect(mmap) fn lm_copy_arg_step(b: int, i: int) -> int =
  let done = buf_u64(b, 8) in
  done != 0 ? b :
  (let lim = buf_u64(b, 16) in
   i >= lim ? (let _d = buf_set_u64(b, 8, 1) in b) :
   (let idx = buf_u64(b, 24) in
    let dst = buf_u64(b, 32) in
    let c = cli_argv_byte(idx, i) & 255 in
    c == 0 ? (let _d = buf_set_u64(b, 8, 1) in b) :
    (let _w = lm_wr_u8(b, dst + i, c) in
     let _l = buf_set_u64(b, 0, i + 1) in
     b)));

/// Copy argv[idx] into arena at dst up to lim bytes. Returns length.
effect(mmap) fn lm_copy_arg(b: int, idx: int, dst: int, lim: int) -> int =
  let _l = buf_set_u64(b, 0, 0) in
  let _d = buf_set_u64(b, 8, 0) in
  let _m = buf_set_u64(b, 16, lim) in
  let _x = buf_set_u64(b, 24, idx) in
  let _t = buf_set_u64(b, 32, dst) in
  let b1 = iterate(lm_copy_arg_step, lim, b) in
  let n = buf_u64(b1, 0) in
  let _z = lm_wr_u8(b1, dst + n, 0) in
  n;

/// Copy byte i from dir path arena[256..] to path buffer arena[1024..].
effect(mmap) fn lm_cp_dir_step(b: int, i: int) -> int =
  lm_wr_u8(b, 1024 + i, lm_u8(b, 256 + i));

/// Copy byte i from needle buffer arena[2048..] to path buffer at slot 40.
effect(mmap) fn lm_cp_suf_step(b: int, i: int) -> int =
  let base = buf_u64(b, 40) in
  lm_wr_u8(b, base + i, lm_u8(b, 2048 + i));

/// Build full path in arena[1024..] from dir[256..] + needle[2048..].
effect(mmap) fn lm_mk_path(b: int, dlen: int, slen: int) -> int =
  let b1 = iterate(lm_cp_dir_step, dlen, b) in
  let _b = buf_set_u64(b1, 40, 1024 + dlen) in
  let b2 = iterate(lm_cp_suf_step, slen, b1) in
  let _z = lm_wr_u8(b2, 1024 + dlen + slen, 0) in
  b2;

/// Inner byte comparison step for substring search.
effect(mmap) fn lm_eq_step(b: int, j: int) -> int =
  buf_u64(b, 128) != 0 ? b :
  (let cur = buf_u64(b, 136) in
   let hoff = buf_u64(b, 48) in
   let noff = buf_u64(b, 64) in
   lm_u8(b, hoff + cur + j) == lm_u8(b, noff + j) ? b :
   (let _m = buf_set_u64(b, 128, 1) in b));

/// Outer step for substring search. Records match offset at slot 88.
effect(mmap) fn lm_find_step(b: int, i: int) -> int =
  buf_u64(b, 80) != 0 ? b :
  (let nlen = buf_u64(b, 72) in
   let _m = buf_set_u64(b, 128, 0) in
   let _c = buf_set_u64(b, 136, i) in
   let b1 = iterate(lm_eq_step, nlen, b) in
   buf_u64(b1, 128) == 0 ? (let _f = buf_set_u64(b1, 80, 1) in let _p = buf_set_u64(b1, 88, i) in b1) : b1);

/// Return 1 if needle[2048..2048+nlen] appears in arena[8192..8192+hlen], else 0.
effect(mmap) fn lm_contains(b: int, hlen: int, nlen: int) -> int =
  nlen <= 0 ? 1 :
  (hlen < nlen ? 0 :
   (let _h = buf_set_u64(b, 48, 8192) in
    let _n = buf_set_u64(b, 64, 2048) in
    let _nl = buf_set_u64(b, 72, nlen) in
    let _f = buf_set_u64(b, 80, 0) in
    let _p = buf_set_u64(b, 88, 0) in
    let b1 = iterate(lm_find_step, hlen - nlen + 1, b) in
    buf_u64(b1, 80)));

/// Find index of last '}' (125) in arena[8192..8192+nr]. Stores in slot 96.
effect(mmap) fn lm_last_brace_step(b: int, i: int) -> int =
  lm_u8(b, 8192 + i) == 125 ? (let _p = buf_set_u64(b, 96, i) in b) : b;

/// Copy byte i from arena[24576..] (injected goals) to arena[dst_off + i].
effect(mmap) fn lm_cp_goals_step(b: int, i: int) -> int =
  let dst = buf_u64(b, 104) in
  lm_wr_u8(b, dst + i, lm_u8(b, 24576 + i));

/// Open and read <project_dir> + needle[2048..2048+slen] into arena[8192..].
effect(mmap, openat, read, close) fn lm_read_file(b: int, dlen: int, slen: int) -> int =
  let b1 = lm_mk_path(b, dlen, slen) in
  let fd = sys_openat(0 - 100, b1 + 1024, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let nr = sys_read(fd, b1 + 8192, 16384) in
   let _cl = sys_close(fd) in
   nr);

/// Write cnt bytes from arena[src_off..] to <project_dir> + needle[2048..2048+slen] (0600).
effect(mmap, openat, write, close) fn lm_write_file(b: int, dlen: int, slen: int, src_off: int, cnt: int) -> int =
  let b1 = lm_mk_path(b, dlen, slen) in
  let fd = sys_openat(0 - 100, b1 + 1024, 131649, 384) in
  fd < 0 ? (0 - 1) :
  (let nw = sys_write(fd, b1 + src_off, cnt) in
   let _cl = sys_close(fd) in
   nw == cnt ? 0 : (0 - 1));

/// Write or emit packed constant buffer for lm_suf_proj.
effect(mmap) fn lm_suf_proj(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 8386658438904705071) in
  let _w1 = buf_set_u64(b, 2056, 474316237358) in
  13;
/// Write or emit packed constant buffer for lm_suf_rm.
effect(mmap) fn lm_suf_rm(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 8097873882887713327) in
  let _w1 = buf_set_u64(b, 2056, 119221572037166) in
  14;
/// Write or emit packed constant buffer for lm_suf_tk.
effect(mmap) fn lm_suf_tk(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 7651179722283512879) in
  let _w1 = buf_set_u64(b, 2056, 1819176819) in
  12;
/// Write or emit packed constant buffer for lm_suf_q.
effect(mmap) fn lm_suf_q(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 7651164371836825903) in
  let _w1 = buf_set_u64(b, 2056, 1819176819) in
  12;

/// Write or emit packed constant buffer for lm_nd_v53.
effect(mmap) fn lm_nd_v53(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 6872894788654560034) in
  let _w1 = buf_set_u64(b, 2056, 2481042943426848118) in
  let _w2 = buf_set_u64(b, 2064, 9626422766608954) in
  23;
/// Write or emit packed constant buffer for lm_nd_v55.
effect(mmap) fn lm_nd_v55(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 6872894788654560034) in
  let _w1 = buf_set_u64(b, 2056, 2481042943426848118) in
  let _w2 = buf_set_u64(b, 2064, 9628621789864506) in
  23;
/// Write or emit packed constant buffer for lm_nd_goals.
effect(mmap) fn lm_nd_goals(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 6875977806491969314) in
  let _w1 = buf_set_u64(b, 2056, 6573604485235568487) in
  16;
/// Write or emit packed constant buffer for lm_wr_goals_inj.
effect(mmap) fn lm_wr_goals_inj(b: int) -> int =
  let _w0 = buf_set_u64(b, 24576, 7809631459536740908) in
  let _w1 = buf_set_u64(b, 24584, 4189037512736335711) in
  let _w2 = buf_set_u64(b, 24592, 8386109769616532059) in
  let _w3 = buf_set_u64(b, 24600, 2464927178206045285) in
  let _w4 = buf_set_u64(b, 24608, 687453) in
  35;
/// Write or emit packed constant buffer for lm_wr_qempty.
effect(mmap) fn lm_wr_qempty(b: int) -> int =
  let _w0 = buf_set_u64(b, 24576, 2482448102123446907) in
  let _w1 = buf_set_u64(b, 24584, 45052943162) in
  13;

/// Write or emit packed constant buffer for lm_em_ok.
effect(mmap, write) fn lm_em_ok(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 6864985846526200141) in
  let _w1 = buf_set_u64(b, 4104, 2873253498473295) in
  let _wr = sys_write(1, b + 4096, 15) in
  0;
/// Write or emit packed constant buffer for lm_em_noop.
effect(mmap, write) fn lm_em_noop(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 6864985846526200141) in
  let _w1 = buf_set_u64(b, 4104, 2891369464503225167) in
  let _w2 = buf_set_u64(b, 4112, 11173096288110) in
  let _wr = sys_write(1, b + 4096, 22) in
  0;
/// Write or emit packed constant buffer for lm_em_args.
effect(mmap, write) fn lm_em_args(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 6864985846526200141) in
  let _w1 = buf_set_u64(b, 4104, 5139241731757785414) in
  let _w2 = buf_set_u64(b, 4112, 2643) in
  let _wr = sys_write(1, b + 4096, 18) in
  0;
/// Write or emit packed constant buffer for lm_em_file.
effect(mmap, write) fn lm_em_file(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 6864985846526200141) in
  let _w1 = buf_set_u64(b, 4104, 5497001924715168070) in
  let _w2 = buf_set_u64(b, 4112, 2629) in
  let _wr = sys_write(1, b + 4096, 18) in
  0;
/// Write or emit packed constant buffer for lm_em_schema.
effect(mmap, write) fn lm_em_schema(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 6864985846526200141) in
  let _w1 = buf_set_u64(b, 4104, 5207096992354353478) in
  let _w2 = buf_set_u64(b, 4112, 172051781) in
  let _wr = sys_write(1, b + 4096, 20) in
  0;
/// Write or emit packed constant buffer for lm_em_corrupt.
effect(mmap, write) fn lm_em_corrupt(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 6864985846526200141) in
  let _w1 = buf_set_u64(b, 4104, 5931033040268116294) in
  let _w2 = buf_set_u64(b, 4112, 44364223826) in
  let _wr = sys_write(1, b + 4096, 21) in
  0;
/// Write or emit packed constant buffer for lm_em_write.
effect(mmap, write) fn lm_em_write(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 6864985846526200141) in
  let _w1 = buf_set_u64(b, 4104, 5283381109089452358) in
  let _w2 = buf_set_u64(b, 4112, 673108) in
  let _wr = sys_write(1, b + 4096, 19) in
  0;

/// Verify file at suffix starts with '{' and is non-empty.
effect(mmap, openat, read, close) fn lm_chk_json_exists(b: int, dlen: int, slen: int) -> int =
  let nr = lm_read_file(b, dlen, slen) in
  (nr > 0 && lm_u8(b, 8192) == 123) ? 0 : 1;

/// Ensure queue.jsonl exists with canonical empty template if missing.
effect(mmap, openat, read, write, close) fn lm_ensure_queue(b: int, dlen: int) -> int =
  let sl = lm_suf_q(b) in
  let nr = lm_read_file(b, dlen, sl) in
  nr >= 0 ? 0 :
  (let ql = lm_wr_qempty(b) in
   let _s = lm_suf_q(b) in
   lm_write_file(b, dlen, sl, 24576, ql));

/// Perform in-place v5.3 -> v5.5 rewrite on project.json already loaded at 8192..8192+nr.
effect(mmap, openat, write, close) fn lm_rewrite_proj(b: int, dlen: int, nr: int, v53_off: int) -> int =
  let _p = lm_wr_u8(b, 8192 + v53_off + 21, 53) in
  let lg = lm_nd_goals(b) in
  let has_g = lm_contains(b, nr, lg) in
  let final_len = has_g != 0 ? nr :
    (let _z = buf_set_u64(b, 96, 0) in
     let b1 = iterate(lm_last_brace_step, nr, b) in
     let bp = buf_u64(b1, 96) in
     bp <= 0 ? (0 - 1) :
     (let gl = lm_wr_goals_inj(b1) in
      let _d = buf_set_u64(b1, 104, 8192 + bp) in
      let _b2 = iterate(lm_cp_goals_step, gl, b1) in
      bp + gl)) in
  final_len <= 0 ? (0 - 1) :
  (let sl = lm_suf_proj(b) in
   lm_write_file(b, dlen, sl, 8192, final_len));

/// Entrypoint: transparently migrate legacy v5.3 layout into canonical v5.5.
effect(mmap, openat, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  let b0 = sys_mmap_rw(65536) in
  argc != 2 ? (let _e = lm_em_args(b0) in 1) :
  (let dlen = lm_copy_arg(b0, 1, 256, 480) in
   dlen < 1 ? (let _e = lm_em_args(b0) in 1) :
   (let sr = lm_suf_rm(b0) in
    lm_chk_json_exists(b0, dlen, sr) != 0 ? (let _e = lm_em_corrupt(b0) in 1) :
    (let st = lm_suf_tk(b0) in
     lm_chk_json_exists(b0, dlen, st) != 0 ? (let _e = lm_em_corrupt(b0) in 1) :
     (let sp = lm_suf_proj(b0) in
      let nr = lm_read_file(b0, dlen, sp) in
      (nr <= 0 || lm_u8(b0, 8192) != 123) ? (let _e = lm_em_file(b0) in 1) :
      (let lv5 = lm_nd_v55(b0) in
       lm_contains(b0, nr, lv5) != 0 ? (let _e = lm_em_noop(b0) in 0) :
       (let lv3 = lm_nd_v53(b0) in
        lm_contains(b0, nr, lv3) == 0 ? (let _e = lm_em_schema(b0) in 1) :
        (let v53_off = buf_u64(b0, 88) in
         lm_rewrite_proj(b0, dlen, nr, v53_off) != 0 ? (let _e = lm_em_write(b0) in 1) :
         (lm_ensure_queue(b0, dlen) != 0 ? (let _e = lm_em_write(b0) in 1) :
          (let _e = lm_em_ok(b0) in 0)))))))));
