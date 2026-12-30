/// Pure-GS zero-libc zero-rodata canonical v5.5 project layout verifier.
/// Usage: gs_layout_canon <project_dir>
/// Exit: 0=CANON_OK v55, 1=CANON_FAIL <reason>. fn params <= 6, iterate <= 6.

/// Read one unsigned byte at arena offset off.
effect(mmap) fn lc_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte val into arena slot at byte offset off.
effect(mmap) fn lc_wr_u8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let old = buf_u64(b, a) in
  let mask = 255 << sh in
  let _w = buf_set_u64(b, a, (old & (0 - 1 - mask)) | ((val & 255) << sh)) in
  b;

/// Copy argv[idx] byte i into arena[dst..dst+lim] until NUL.
effect(mmap) fn lc_copy_arg_step(b: int, i: int) -> int =
  let done = buf_u64(b, 8) in
  done != 0 ? b :
  (let lim = buf_u64(b, 16) in
   i >= lim ? (let _d = buf_set_u64(b, 8, 1) in b) :
   (let idx = buf_u64(b, 24) in
    let dst = buf_u64(b, 32) in
    let c = cli_argv_byte(idx, i) & 255 in
    c == 0 ? (let _d = buf_set_u64(b, 8, 1) in b) :
    (let _w = lc_wr_u8(b, dst + i, c) in
     let _l = buf_set_u64(b, 0, i + 1) in
     b)));

/// Copy argv[idx] into arena at dst up to lim bytes. Returns length.
effect(mmap) fn lc_copy_arg(b: int, idx: int, dst: int, lim: int) -> int =
  let _l = buf_set_u64(b, 0, 0) in
  let _d = buf_set_u64(b, 8, 0) in
  let _m = buf_set_u64(b, 16, lim) in
  let _x = buf_set_u64(b, 24, idx) in
  let _t = buf_set_u64(b, 32, dst) in
  let b1 = iterate(lc_copy_arg_step, lim, b) in
  let n = buf_u64(b1, 0) in
  let _z = lc_wr_u8(b1, dst + n, 0) in
  n;

/// Copy byte i from dir path arena[256..] to path buffer at arena[1024..].
effect(mmap) fn lc_cp_dir_step(b: int, i: int) -> int =
  lc_wr_u8(b, 1024 + i, lc_u8(b, 256 + i));

/// Copy byte i from needle buffer arena[2048..] to path buffer at 1024 + dlen.
effect(mmap) fn lc_cp_suf_step(b: int, i: int) -> int =
  let base = buf_u64(b, 40) in
  lc_wr_u8(b, base + i, lc_u8(b, 2048 + i));

/// Build full path in arena[1024..] from dir[256..256+dlen] + needle[2048..2048+slen].
effect(mmap) fn lc_mk_path(b: int, dlen: int, slen: int) -> int =
  let b1 = iterate(lc_cp_dir_step, dlen, b) in
  let _b = buf_set_u64(b1, 40, 1024 + dlen) in
  let b2 = iterate(lc_cp_suf_step, slen, b1) in
  let _z = lc_wr_u8(b2, 1024 + dlen + slen, 0) in
  b2;

/// Inner byte comparison step for substring search.
effect(mmap) fn lc_eq_step(b: int, j: int) -> int =
  buf_u64(b, 128) != 0 ? b :
  (let cur = buf_u64(b, 136) in
   let hoff = buf_u64(b, 48) in
   let noff = buf_u64(b, 64) in
   lc_u8(b, hoff + cur + j) == lc_u8(b, noff + j) ? b :
   (let _m = buf_set_u64(b, 128, 1) in b));

/// Outer step for substring search across haystack.
effect(mmap) fn lc_find_step(b: int, i: int) -> int =
  buf_u64(b, 80) != 0 ? b :
  (let nlen = buf_u64(b, 72) in
   let _m = buf_set_u64(b, 128, 0) in
   let _c = buf_set_u64(b, 136, i) in
   let b1 = iterate(lc_eq_step, nlen, b) in
   buf_u64(b1, 128) == 0 ? (let _f = buf_set_u64(b1, 80, 1) in b1) : b1);

/// Return 1 if needle[2048..2048+nlen] appears in arena[8192..8192+hlen], else 0.
effect(mmap) fn lc_contains(b: int, hlen: int, nlen: int) -> int =
  nlen <= 0 ? 1 :
  (hlen < nlen ? 0 :
   (let _h = buf_set_u64(b, 48, 8192) in
    let _hl = buf_set_u64(b, 56, hlen) in
    let _n = buf_set_u64(b, 64, 2048) in
    let _nl = buf_set_u64(b, 72, nlen) in
    let _f = buf_set_u64(b, 80, 0) in
    let b1 = iterate(lc_find_step, hlen - nlen + 1, b) in
    buf_u64(b1, 80)));

/// Compute NUL-terminated dirent name length starting at slot 144.
effect(mmap) fn lc_nlen_step(b: int, i: int) -> int =
  buf_u64(b, 152) != 0 ? b :
  (let base = buf_u64(b, 144) in
   lc_u8(b, base + i) == 0 ?
     (let _d = buf_set_u64(b, 152, 1) in let _l = buf_set_u64(b, 160, i) in b) : b);

/// Process one linux_dirent64 record from getdents64 buffer at arena[40960..].
effect(mmap) fn lc_dent_step(b: int, _idx: int) -> int =
  let pos = buf_u64(b, 88) in
  let nread = buf_u64(b, 96) in
  pos >= nread ? b :
  (let reclen = buf_u64(b, 40960 + pos + 16) & 65535 in
   reclen == 0 ? (let _p = buf_set_u64(b, 88, nread) in b) :
   (let nbase = 40960 + pos + 19 in
    let _nb = buf_set_u64(b, 144, nbase) in
    let _nd = buf_set_u64(b, 152, 0) in
    let _nl = buf_set_u64(b, 160, 0) in
    let b1 = iterate(lc_nlen_step, 255, b) in
    let l = buf_u64(b1, 160) in
    let is_py = l >= 3 ? ((lc_u8(b1, nbase + l - 3) == 46 && lc_u8(b1, nbase + l - 2) == 112 && lc_u8(b1, nbase + l - 1) == 121) ? 1 : 0) : 0 in
    let is_v53 = l == 24 ? ((buf_u64(b1, nbase) == 3275352116233728624 && buf_u64(b1, nbase + 8) == 8391162021251277165 && buf_u64(b1, nbase + 16) == 7957705966465742382) ? 1 : 0) : 0 in
    let _f = is_py != 0 ? buf_set_u64(b1, 104, 1) : 0 in
    let _v = is_v53 != 0 ? buf_set_u64(b1, 112, 1) : 0 in
    let _p2 = buf_set_u64(b1, 88, pos + reclen) in
    b1));

/// Scan <project_dir> for foreign .py files or legacy v5.3 manifest. 0=ok, 1=foreign, 2=legacy, 3=err.
effect(mmap, openat, getdents64, close) fn lc_scan_dir(b: int, dlen: int) -> int =
  let b1 = iterate(lc_cp_dir_step, dlen, b) in
  let _z = lc_wr_u8(b1, 1024 + dlen, 0) in
  let dfd = sys_openat(0 - 100, b1 + 1024, 196608, 0) in
  dfd < 0 ? 3 :
  (let nr = sys_getdents64(dfd, b1 + 40960, 16384) in
   let _cl = sys_close(dfd) in
   nr < 0 ? 3 :
   (let _p = buf_set_u64(b1, 88, 0) in
    let _n = buf_set_u64(b1, 96, nr) in
    let _f = buf_set_u64(b1, 104, 0) in
    let _v = buf_set_u64(b1, 112, 0) in
    let b2 = iterate(lc_dent_step, 512, b1) in
    buf_u64(b2, 104) != 0 ? 1 :
    (buf_u64(b2, 112) != 0 ? 2 : 0)));

/// Open and read <project_dir> + needle[2048..2048+slen] into arena[8192..]. Returns bytes read or -1.
effect(mmap, openat, read, close) fn lc_read_file(b: int, dlen: int, slen: int) -> int =
  let b1 = lc_mk_path(b, dlen, slen) in
  let fd = sys_openat(0 - 100, b1 + 1024, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let nr = sys_read(fd, b1 + 8192, 16384) in
   let _cl = sys_close(fd) in
   nr);

/// Write or emit packed constant buffer for lc_suf_proj.
effect(mmap) fn lc_suf_proj(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 8386658438904705071) in
  let _w1 = buf_set_u64(b, 2056, 474316237358) in
  13;
/// Write or emit packed constant buffer for lc_suf_rm.
effect(mmap) fn lc_suf_rm(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 8097873882887713327) in
  let _w1 = buf_set_u64(b, 2056, 119221572037166) in
  14;
/// Write or emit packed constant buffer for lc_suf_tk.
effect(mmap) fn lc_suf_tk(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 7651179722283512879) in
  let _w1 = buf_set_u64(b, 2056, 1819176819) in
  12;
/// Write or emit packed constant buffer for lc_suf_q.
effect(mmap) fn lc_suf_q(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 7651164371836825903) in
  let _w1 = buf_set_u64(b, 2056, 1819176819) in
  12;

/// Write or emit packed constant buffer for lc_nd_v55.
effect(mmap) fn lc_nd_v55(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 6872894788654560034) in
  let _w1 = buf_set_u64(b, 2056, 2481042943426848118) in
  let _w2 = buf_set_u64(b, 2064, 9628621789864506) in
  23;
/// Write or emit packed constant buffer for lc_nd_goals.
effect(mmap) fn lc_nd_goals(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 6875977806491969314) in
  let _w1 = buf_set_u64(b, 2056, 6573604485235568487) in
  16;
/// Write or emit packed constant buffer for lc_nd_id.
effect(mmap) fn lc_nd_id(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 37633080453410) in
  6;
/// Write or emit packed constant buffer for lc_nd_tids.
effect(mmap) fn lc_nd_tids(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 7235419191449318434) in
  let _w1 = buf_set_u64(b, 2056, 1530536563) in
  12;
/// Write or emit packed constant buffer for lc_nd_rmid.
effect(mmap) fn lc_nd_rmid(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 8097873882887713314) in
  let _w1 = buf_set_u64(b, 2056, 37633080453471) in
  14;
/// Write or emit packed constant buffer for lc_nd_qempty.
effect(mmap) fn lc_nd_qempty(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 2482448102123446907) in
  let _w1 = buf_set_u64(b, 2056, 2103270202) in
  12;

/// Write or emit packed constant buffer for lc_nd_leak1.
effect(mmap) fn lc_nd_leak1(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 3275074807543131951) in
  let _w1 = buf_set_u64(b, 2056, 8532469911260524387) in
  let _w2 = buf_set_u64(b, 2064, 101) in
  17;
/// Write or emit packed constant buffer for lc_nd_leak2.
effect(mmap) fn lc_nd_leak2(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 7166464430932452708) in
  let _w1 = buf_set_u64(b, 2056, 28789) in
  10;
/// Write or emit packed constant buffer for lc_nd_leak3.
effect(mmap) fn lc_nd_leak3(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 7091318039309809199) in
  let _w1 = buf_set_u64(b, 2056, 1685284655) in
  12;

/// Write or emit packed constant buffer for lc_em_ok.
effect(mmap, write) fn lc_em_ok(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 5426660865947353411) in
  let _w1 = buf_set_u64(b, 4104, 43842369056) in
  let _wr = sys_write(1, b + 4096, 13) in
  0;
/// Write or emit packed constant buffer for lc_em_args.
effect(mmap, write) fn lc_em_args(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 4703551650777678147) in
  let _w1 = buf_set_u64(b, 4104, 744016782051789897) in
  let _wr = sys_write(1, b + 4096, 16) in
  0;
/// Write or emit packed constant buffer for lc_em_file.
effect(mmap, write) fn lc_em_file(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 4703551650777678147) in
  let _w1 = buf_set_u64(b, 4104, 740081591365160009) in
  let _wr = sys_write(1, b + 4096, 16) in
  0;
/// Write or emit packed constant buffer for lc_em_legacy.
effect(mmap, write) fn lc_em_legacy(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 4703551650777678147) in
  let _w1 = buf_set_u64(b, 4104, 4846233036982864969) in
  let _w2 = buf_set_u64(b, 4112, 2649) in
  let _wr = sys_write(1, b + 4096, 18) in
  0;
/// Write or emit packed constant buffer for lc_em_goals.
effect(mmap, write) fn lc_em_goals(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 4703551650777678147) in
  let _w1 = buf_set_u64(b, 4104, 6002244212129549385) in
  let _w2 = buf_set_u64(b, 4112, 10) in
  let _wr = sys_write(1, b + 4096, 17) in
  0;
/// Write or emit packed constant buffer for lc_em_link.
effect(mmap, write) fn lc_em_link(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 4703551650777678147) in
  let _w1 = buf_set_u64(b, 4104, 741772640349342793) in
  let _wr = sys_write(1, b + 4096, 16) in
  0;
/// Write or emit packed constant buffer for lc_em_queue.
effect(mmap, write) fn lc_em_queue(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 4703551650777678147) in
  let _w1 = buf_set_u64(b, 4104, 4995975594373041225) in
  let _w2 = buf_set_u64(b, 4112, 10) in
  let _wr = sys_write(1, b + 4096, 17) in
  0;
/// Write or emit packed constant buffer for lc_em_leak.
effect(mmap, write) fn lc_em_leak(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 4703551650777678147) in
  let _w1 = buf_set_u64(b, 4104, 741758329518312521) in
  let _wr = sys_write(1, b + 4096, 16) in
  0;
/// Write or emit packed constant buffer for lc_em_foreign.
effect(mmap, write) fn lc_em_foreign(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 4703551650777678147) in
  let _w1 = buf_set_u64(b, 4104, 5279716638594190409) in
  let _w2 = buf_set_u64(b, 4112, 675399) in
  let _wr = sys_write(1, b + 4096, 19) in
  0;

/// Check arena[8192..8192+nr] for internal fleet leak tokens. 1=leak, 0=clean.
effect(mmap) fn lc_has_leak(b: int, nr: int) -> int =
  let l1 = lc_nd_leak1(b) in
  lc_contains(b, nr, l1) != 0 ? 1 :
  (let l2 = lc_nd_leak2(b) in
   lc_contains(b, nr, l2) != 0 ? 1 :
   (let l3 = lc_nd_leak3(b) in
    lc_contains(b, nr, l3)));

/// Validate project.json shape (v5.5 + global_goals + leak-free).
effect(mmap, openat, read, write, close) fn lc_chk_proj(b: int, dlen: int) -> int =
  let sl = lc_suf_proj(b) in
  let nr = lc_read_file(b, dlen, sl) in
  (nr <= 0 || lc_u8(b, 8192) != 123) ? (let _e = lc_em_file(b) in 1) :
  (let lv = lc_nd_v55(b) in
   lc_contains(b, nr, lv) == 0 ? (let _e = lc_em_legacy(b) in 1) :
   (let lg = lc_nd_goals(b) in
    lc_contains(b, nr, lg) == 0 ? (let _e = lc_em_goals(b) in 1) :
    (lc_has_leak(b, nr) != 0 ? (let _e = lc_em_leak(b) in 1) : 0)));

/// Validate roadmap.jsonl shape (id + task_ids link + leak-free).
effect(mmap, openat, read, write, close) fn lc_chk_rm(b: int, dlen: int) -> int =
  let sl = lc_suf_rm(b) in
  let nr = lc_read_file(b, dlen, sl) in
  (nr <= 0 || lc_u8(b, 8192) != 123) ? (let _e = lc_em_file(b) in 1) :
  (let li = lc_nd_id(b) in
   lc_contains(b, nr, li) == 0 ? (let _e = lc_em_link(b) in 1) :
   (let lt = lc_nd_tids(b) in
    lc_contains(b, nr, lt) == 0 ? (let _e = lc_em_link(b) in 1) :
    (lc_has_leak(b, nr) != 0 ? (let _e = lc_em_leak(b) in 1) : 0)));

/// Validate tasks.jsonl shape (id + roadmap_id link + leak-free).
effect(mmap, openat, read, write, close) fn lc_chk_tk(b: int, dlen: int) -> int =
  let sl = lc_suf_tk(b) in
  let nr = lc_read_file(b, dlen, sl) in
  (nr <= 0 || lc_u8(b, 8192) != 123) ? (let _e = lc_em_file(b) in 1) :
  (let li = lc_nd_id(b) in
   lc_contains(b, nr, li) == 0 ? (let _e = lc_em_link(b) in 1) :
   (let lr = lc_nd_rmid(b) in
    lc_contains(b, nr, lr) == 0 ? (let _e = lc_em_link(b) in 1) :
    (lc_has_leak(b, nr) != 0 ? (let _e = lc_em_leak(b) in 1) : 0)));

/// Validate clean empty local queue.jsonl template.
effect(mmap, openat, read, write, close) fn lc_chk_q(b: int, dlen: int) -> int =
  let sl = lc_suf_q(b) in
  let nr = lc_read_file(b, dlen, sl) in
  nr < 0 ? (let _e = lc_em_file(b) in 1) :
  (nr == 0 ? 0 :
   (lc_has_leak(b, nr) != 0 ? (let _e = lc_em_leak(b) in 1) :
    (nr > 16 ? (let _e = lc_em_queue(b) in 1) :
     (let lq = lc_nd_qempty(b) in
      lc_contains(b, nr, lq) == 0 ? (let _e = lc_em_queue(b) in 1) : 0))));

/// Entrypoint: validate canonical single-shape v5.5 project layout.
effect(mmap, openat, read, write, close, getdents64) fn main() -> int =
  let argc = cli_argc() in
  let b0 = sys_mmap_rw(65536) in
  argc != 2 ? (let _e = lc_em_args(b0) in 1) :
  (let dlen = lc_copy_arg(b0, 1, 256, 480) in
   dlen < 1 ? (let _e = lc_em_args(b0) in 1) :
   (let sd = lc_scan_dir(b0, dlen) in
    sd == 1 ? (let _e = lc_em_foreign(b0) in 1) :
    (sd == 2 ? (let _e = lc_em_legacy(b0) in 1) :
     (sd != 0 ? (let _e = lc_em_file(b0) in 1) :
      (lc_chk_proj(b0, dlen) != 0 ? 1 :
       (lc_chk_rm(b0, dlen) != 0 ? 1 :
        (lc_chk_tk(b0, dlen) != 0 ? 1 :
         (lc_chk_q(b0, dlen) != 0 ? 1 :
          (let _e = lc_em_ok(b0) in 0)))))))));
