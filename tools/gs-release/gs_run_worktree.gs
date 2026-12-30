/// Pure-GS zero-libc prototype of gs-run-worktree (81L Bash).
/// Rewrites CLI parsing, validation, dry-run formatting, and .git check.
/// Zero .rodata, zero libc, zero python, fn params <= 6, iterate() nargs <= 6.

/// Read one byte at arena offset off.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte val into arena at byte offset off (RMW u64).
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let m = 255 << sh in
  let old = buf_u64(b, a) in
  let _w = buf_set_u64(b, a, (old & (0 - 1 - m)) | ((val & 255) << sh)) in
  b;

/// Append one byte ch to output buffer at arena[65536 + cur], cursor at 4224.
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let cur = buf_u64(b, 4224) in
  let _w = wr_u8(b, 65536 + cur, ch) in
  let _n = buf_set_u64(b, 4224, cur + 1) in
  b;

/// Append byte i of packed qword at arena[4232].
effect(mmap) fn out_q_step(b: int, i: int) -> int =
  out_ch(b, (buf_u64(b, 4232) >> (i << 3)) & 255);

/// Append n bytes of packed little-endian qword qval to output buffer.
effect(mmap) fn out_q(b: int, qval: int, n: int) -> int =
  let _q = buf_set_u64(b, 4232, qval) in
  iterate(out_q_step, n, b);

/// Copy byte i of arena[arena[4240] + i] into output buffer.
effect(mmap) fn out_slice_step(b: int, i: int) -> int =
  out_ch(b, rd_u8(b, buf_u64(b, 4240) + i));

/// Append arena[off .. off + slen) to output buffer.
effect(mmap) fn out_slice(b: int, off: int, slen: int) -> int =
  slen <= 0 ? b :
  (let _s = buf_set_u64(b, 4240, off) in
   iterate(out_slice_step, slen, b));

/// Push decimal digit onto scratch stack at arena[4312..4471].
effect(mmap) fn dec_push(b: int, i: int) -> int =
  let v = buf_u64(b, 4248) in
  v == 0 ? b :
  (let d = v % 10 in
   let sp = buf_u64(b, 4256) in
   let _w = buf_set_u64(b, 4312 + (sp << 3), d + 48) in
   let _s = buf_set_u64(b, 4256, sp + 1) in
   let _v = buf_set_u64(b, 4248, v / 10) in
   b);

/// Pop decimal digit from scratch stack into output buffer.
effect(mmap) fn dec_pop(b: int, i: int) -> int =
  let sp = buf_u64(b, 4256) in
  let _s = buf_set_u64(b, 4256, sp - 1) in
  out_ch(b, buf_u64(b, 4312 + ((sp - 1) << 3)));

/// Emit signed integer val as ASCII base-10.
effect(mmap) fn out_dec(b: int, val: int) -> int =
  val == 0 ? out_ch(b, 48) :
  (let b0 = val < 0 ? out_ch(b, 45) : b in
   let x = val < 0 ? (0 - val) : val in
   let _v = buf_set_u64(b0, 4248, x) in
   let _s = buf_set_u64(b0, 4256, 0) in
   let b1 = iterate(dec_push, 20, b0) in
   let sp = buf_u64(b1, 4256) in
   iterate(dec_pop, sp, b1));

/// Copy byte i of cli_argv(arena[4192]) to arena[arena[4200] + i].
effect(mmap) fn argv_step(b: int, i: int) -> int =
  buf_u64(b, 4208) == 1 ? b :
  (let ch = cli_argv_byte(buf_u64(b, 4192), i) in
   ch <= 0 ? (let _d = buf_set_u64(b, 4208, 1) in b) :
   (let _w = wr_u8(b, buf_u64(b, 4200) + i, ch) in
    let _l = buf_set_u64(b, 4216, i + 1) in
    b));

/// Copy NUL-terminated cli_argv(idx) into arena[dst..dst+maxn], storing len at 4216.
effect(mmap) fn copy_argv(b: int, idx: int, dst: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 4192, idx) in
  let _d = buf_set_u64(b, 4200, dst) in
  let _f = buf_set_u64(b, 4208, 0) in
  let _l = buf_set_u64(b, 4216, 0) in
  let b1 = iterate(argv_step, maxn, b) in
  let ln = buf_u64(b1, 4216) in
  wr_u8(b1, dst + ln, 0);

/// Compare byte i at arena[arena[4272]+i] against byte i of qword at arena[4232].
effect(mmap) fn eq_q_step(b: int, i: int) -> int =
  buf_u64(b, 4264) == 0 ? b :
  (let b1 = rd_u8(b, buf_u64(b, 4272) + i) in
   let b2 = (buf_u64(b, 4232) >> (i << 3)) & 255 in
   b1 != b2 ? (let _z = buf_set_u64(b, 4264, 0) in b) : b);

/// Return 1 if arena[off..off+n) equals packed qword qval, else 0.
effect(mmap) fn eq_q(b: int, off: int, qval: int, n: int) -> int =
  let _o = buf_set_u64(b, 4272, off) in
  let _q = buf_set_u64(b, 4232, qval) in
  let _k = buf_set_u64(b, 4264, 1) in
  let b1 = iterate(eq_q_step, n, b) in
  buf_u64(b1, 4264);

/// Parse ASCII signed integer digit at offset arena[4272] + i.
effect(mmap) fn parse_int_step(b: int, i: int) -> int =
  buf_u64(b, 4288) != 0 ? b :
  (let ch = rd_u8(b, buf_u64(b, 4272) + i) in
   (i == 0 && ch == 45) ? (let _n = buf_set_u64(b, 4296, 1) in b) :
   ((ch < 48 || ch > 57) ? (let _e = buf_set_u64(b, 4288, 1) in b) :
    (let acc = buf_u64(b, 4280) in
     let _a = buf_set_u64(b, 4280, acc * 10 + (ch - 48)) in
     let _h = buf_set_u64(b, 4304, 1) in
     b)));

/// Parse decimal integer from arena[off..off+n); returns 999999 on error.
effect(mmap) fn parse_int(b: int, off: int, n: int) -> int =
  n <= 0 ? 999999 :
  (let _o = buf_set_u64(b, 4272, off) in
   let _v = buf_set_u64(b, 4280, 0) in
   let _e = buf_set_u64(b, 4288, 0) in
   let _n = buf_set_u64(b, 4296, 0) in
   let _h = buf_set_u64(b, 4304, 0) in
   let b1 = iterate(parse_int_step, n, b) in
   (buf_u64(b1, 4288) != 0 || buf_u64(b1, 4304) == 0) ? 999999 :
   (let v = buf_u64(b1, 4280) in
    buf_u64(b1, 4296) != 0 ? (0 - v) : v));

/// Match --repo (6 bytes) at arena[1664].
effect(mmap) fn is_opt_repo(b: int, n: int) -> int =
  n == 6 ? eq_q(b, 1664, 122528529001773, 6) : 0;

/// Match --ref (5 bytes) at arena[1664].
effect(mmap) fn is_opt_ref(b: int, n: int) -> int =
  n == 5 ? eq_q(b, 1664, 439788645677, 5) : 0;

/// Match --class (7 bytes) at arena[1664].
effect(mmap) fn is_opt_class(b: int, n: int) -> int =
  n == 7 ? eq_q(b, 1664, 32496484589186349, 7) : 0;

/// Match --slots (7 bytes) at arena[1664].
effect(mmap) fn is_opt_slots(b: int, n: int) -> int =
  n == 7 ? eq_q(b, 1664, 32497644231404845, 7) : 0;

/// Match --dry-run (9 bytes) at arena[1664].
effect(mmap) fn is_opt_dryrun(b: int, n: int) -> int =
  n != 9 ? 0 :
  (eq_q(b, 1664, 8462876649416043821, 8) == 0 ? 0 :
   eq_q(b, 1672, 110, 1));

/// Match --help (6 bytes) or -h (2 bytes) at arena[1664].
effect(mmap) fn is_opt_help(b: int, n: int) -> int =
  n == 2 ? eq_q(b, 1664, 26669, 2) :
  (n == 6 ? eq_q(b, 1664, 123610860105005, 6) : 0);

/// Match end-of-options -- (2 bytes) at arena[1664].
effect(mmap) fn is_opt_dd(b: int, n: int) -> int =
  n == 2 ? eq_q(b, 1664, 11565, 2) : 0;

/// Store default "HEAD" into ref slot and "gs" into class slot and "4" into slots.
effect(mmap) fn init_defaults(b: int) -> int =
  let _r0 = buf_set_u64(b, 512, 1145128264) in
  let _rl = buf_set_u64(b, 4104, 4) in
  let _c0 = buf_set_u64(b, 1024, 29543) in
  let _cl = buf_set_u64(b, 4112, 2) in
  let _s0 = buf_set_u64(b, 1536, 52) in
  let _sl = buf_set_u64(b, 4120, 1) in
  let _sv = buf_set_u64(b, 4128, 4) in
  b;

/// Parse one argv element at index i+1.
effect(mmap) fn parse_argv_step(b: int, i: int) -> int =
  buf_u64(b, 4144) != 0 ? b :
  (buf_u64(b, 4152) > 0 ? (let _s = buf_set_u64(b, 4152, 0) in b) :
   (let argc = buf_u64(b, 4184) in
    let idx = i + 1 in
    idx >= argc ? b :
    (buf_u64(b, 4160) != 0 ?
      (let _c = buf_set_u64(b, 4168, buf_u64(b, 4168) + 1) in b) :
     (let b1 = copy_argv(b, idx, 1664, 500) in
      let alen = buf_u64(b1, 4216) in
      is_opt_dd(b1, alen) != 0 ? (let _d = buf_set_u64(b1, 4160, 1) in b1) :
      (is_opt_help(b1, alen) != 0 ? (let _h = buf_set_u64(b1, 4144, 1) in b1) :
       (is_opt_dryrun(b1, alen) != 0 ? (let _dr = buf_set_u64(b1, 4136, 1) in b1) :
        (is_opt_repo(b1, alen) != 0 ?
          (idx + 1 < argc ?
            (let b2 = copy_argv(b1, idx + 1, 0, 500) in
             let _l = buf_set_u64(b2, 4096, buf_u64(b2, 4216)) in
             let _k = buf_set_u64(b2, 4152, 1) in b2) : b1) :
         (is_opt_ref(b1, alen) != 0 ?
           (idx + 1 < argc ?
             (let b2 = copy_argv(b1, idx + 1, 512, 500) in
              let _l = buf_set_u64(b2, 4104, buf_u64(b2, 4216)) in
              let _k = buf_set_u64(b2, 4152, 1) in b2) : b1) :
          (is_opt_class(b1, alen) != 0 ?
            (idx + 1 < argc ?
              (let b2 = copy_argv(b1, idx + 1, 1024, 500) in
               let _l = buf_set_u64(b2, 4112, buf_u64(b2, 4216)) in
               let _k = buf_set_u64(b2, 4152, 1) in b2) : b1) :
           (is_opt_slots(b1, alen) != 0 ?
             (idx + 1 < argc ?
               (let b2 = copy_argv(b1, idx + 1, 1536, 120) in
                let sl = buf_u64(b2, 4216) in
                let _l = buf_set_u64(b2, 4120, sl) in
                let _v = buf_set_u64(b2, 4128, parse_int(b2, 1536, sl)) in
                let _k = buf_set_u64(b2, 4152, 1) in b2) : b1) :
            (let _u = buf_set_u64(b1, 4144, 2) in
             let _ul = buf_set_u64(b1, 4176, alen) in b1)))))))))));

/// Check if <repo>/.git exists and is a directory via sys_openat(O_RDONLY|O_DIRECTORY).
effect(mmap, openat, close) fn has_git_dir(b: int) -> int =
  let rlen = buf_u64(b, 4096) in
  rlen <= 0 ? 0 :
  (let _c0 = buf_set_u64(b, 4224, 0) in
   let b1 = out_slice(b, 0, rlen) in
   let b2 = out_q(b1, 499984576047, 5) in
   let b3 = out_ch(b2, 0) in
   let fd = sys_openat(0 - 100, b3 + 65536, 65536, 0) in
   fd < 0 ? 0 :
   (let _cl = sys_close(fd) in 1));

/// Emit exact gs-run-worktree usage line.
effect(mmap) fn emit_usage(b: int) -> int =
  let b1 = out_q(b, 7431003592361866069, 8) in
  let b2 = out_q(b1, 8031938412878638451, 8) in
  let b3 = out_q(b2, 3251710417347832690, 8) in
  let b4 = out_q(b3, 8087374693849723437, 8) in
  let b5 = out_q(b4, 3255358299702850657, 8) in
  let b6 = out_q(b5, 4918288444148835698, 8) in
  let b7 = out_q(b6, 7020094964849385565, 8) in
  let b8 = out_q(b7, 8386120816233837427, 8) in
  let b9 = out_q(b8, 8103798090646118764, 8) in
  let b10 = out_q(b9, 8026087911171783790, 8) in
  let b11 = out_q(b10, 7814639451243568504, 8) in
  let b12 = out_q(b11, 3759993527433655407, 8) in
  let b13 = out_q(b12, 8751167171131547741, 8) in
  let b14 = out_q(b13, 3255293691315974701, 8) in
  let b15 = out_q(b14, 3327648183540202528, 8) in
  out_q(b15, 2622, 2);
/// Emit Unknown arg: prefix.
effect(mmap) fn emit_unk_pre(b: int) -> int =
  let b1 = out_q(b, 2336936577129475669, 8) in
  out_q(b1, 138418811489, 5);
/// Emit Invalid --slots ( prefix.
effect(mmap) fn emit_bad_slots_pre(b: int) -> int =
  let b1 = out_q(b, 2334106421097295433, 8) in
  let b2 = out_q(b1, 2338340653445098797, 8) in
  out_q(b2, 40, 1);
/// Emit ): expected 1..4 suffix.
effect(mmap) fn emit_bad_slots_suf(b: int) -> int =
  let b1 = out_q(b, 7162254444797639209, 8) in
  let b2 = out_q(b1, 3759993527432668532, 8) in
  out_q(b2, 10, 1);
/// Emit invalid --repo error.
effect(mmap) fn emit_err_repo(b: int) -> int =
  let b1 = out_q(b, 3251663194131952197, 8) in
  let b2 = out_q(b1, 8461454937898185261, 8) in
  let b3 = out_q(b2, 8389759083181274227, 8) in
  let b4 = out_q(b3, 7595074898111722528, 8) in
  let b5 = out_q(b4, 7598539524833157236, 8) in
  let b6 = out_q(b5, 8388366762314461044, 8) in
  out_q(b6, 2942745818570856, 7);
/// Emit missing command error.
effect(mmap) fn emit_err_cmd(b: int) -> int =
  let b1 = out_q(b, 7863349212559340101, 8) in
  let b2 = out_q(b1, 7142822732922844009, 8) in
  let b3 = out_q(b2, 6998704246177492335, 8) in
  out_q(b3, 733291931712713830, 8);
/// Emit DRY_RUN_OK class= prefix.
effect(mmap) fn emit_dry1_pre(b: int) -> int =
  let b1 = out_q(b, 6867520294061953604, 8) in
  let b2 = out_q(b1, 8319100054830861135, 8) in
  out_q(b2, 61, 1);
/// Emit repo= label.
effect(mmap) fn emit_dry1_repo(b: int) -> int =
  out_q(b, 67548836360736, 6);
/// Emit <unset> placeholder.
effect(mmap) fn emit_unset(b: int) -> int =
  out_q(b, 17579427633198396, 7);
/// Emit ref= label.
effect(mmap) fn emit_dry1_ref(b: int) -> int =
  out_q(b, 263710929440, 5);
/// Emit slots= label.
effect(mmap) fn emit_dry1_slots(b: int) -> int =
  out_q(b, 17296917502128928, 7);
/// Emit launcher suffix.
effect(mmap) fn emit_dry1_end(b: int) -> int =
  let b1 = out_q(b, 7307199721475501088, 8) in
  let b2 = out_q(b1, 7795575320214453618, 8) in
  let b3 = out_q(b2, 7955998172547998575, 8) in
  let b4 = out_q(b3, 3273683112394188591, 8) in
  let b5 = out_q(b4, 7234316338220462953, 8) in
  out_q(b5, 10, 1);
/// Emit DRY_RUN_WORKTREE prefix.
effect(mmap) fn emit_dry2_pre(b: int) -> int =
  let b1 = out_q(b, 6867520294061953604, 8) in
  let b2 = out_q(b1, 4991486284004478807, 8) in
  let b3 = out_q(b2, 8245940424014391101, 8) in
  let b4 = out_q(b3, 7233098096399512683, 8) in
  let b5 = out_q(b4, 7022349199906512996, 8) in
  let b6 = out_q(b5, 4922519416494647395, 8) in
  out_q(b6, 35684587885129, 6);
/// Emit DRY_RUN_CLEANUP prefix.
effect(mmap) fn emit_dry3_pre(b: int) -> int =
  let b1 = out_q(b, 6867520294061953604, 8) in
  let b2 = out_q(b1, 4418125029041327171, 8) in
  let b3 = out_q(b2, 7595082316861502068, 8) in
  out_q(b3, 37521961328756, 6);
/// Emit <repo> placeholder.
effect(mmap) fn emit_repo_ph(b: int) -> int =
  out_q(b, 68648347988540, 6);
/// Emit DRY_RUN_CLEANUP suffix.
effect(mmap) fn emit_dry3_suf(b: int) -> int =
  let b1 = out_q(b, 8247334956862742562, 8) in
  let b2 = out_q(b1, 8534160101364229477, 8) in
  let b3 = out_q(b2, 7165912441735159909, 8) in
  let b4 = out_q(b3, 4922519416494760037, 8) in
  let b5 = out_q(b4, 2316858416916550217, 8) in
  let b6 = out_q(b5, 6074873350571251781, 8) in
  out_q(b6, 11327209034784, 6);
/// Emit live validate ok prefix.
effect(mmap) fn emit_ok_pre(b: int) -> int =
  let b1 = out_q(b, 6295836932448408391, 8) in
  let b2 = out_q(b1, 6864969426900046415, 8) in
  let b3 = out_q(b2, 5426660822896886102, 8) in
  out_q(b3, 17296912972276512, 7);
/// Emit ref= label for valid ok.
effect(mmap) fn emit_ok_ref(b: int) -> int =
  out_q(b, 263710929440, 5);
/// Emit slots= label for valid ok.
effect(mmap) fn emit_ok_slots(b: int) -> int =
  out_q(b, 17296917502128928, 7);

/// Flush output buffer [65536..65536+cur) to fd and return rc.
effect(mmap, write) fn flush_rc(b: int, fd: int, rc: int) -> int =
  let _w = sys_write(fd, b + 65536, buf_u64(b, 4224)) in
  rc;

/// Emit dry-run output matching /usr/local/bin/gs-run-worktree byte-for-byte.
effect(mmap, write) fn finish_dry_run(b: int) -> int =
  let _c0 = buf_set_u64(b, 4224, 0) in
  let rlen = buf_u64(b, 4096) in
  let rl = buf_u64(b, 4104) in
  let cl = buf_u64(b, 4112) in
  let sv = buf_u64(b, 4128) in
  let b1 = out_slice(emit_dry1_pre(b), 1024, cl) in
  let b2 = emit_dry1_repo(b1) in
  let b3 = rlen > 0 ? out_slice(b2, 0, rlen) : emit_unset(b2) in
  let b4 = out_slice(emit_dry1_ref(b3), 512, rl) in
  let b5 = emit_dry1_end(out_dec(emit_dry1_slots(b4), sv)) in
  let b6 = out_ch(out_slice(emit_dry2_pre(b5), 512, rl), 10) in
  let b7 = emit_dry3_pre(b6) in
  let b8 = rlen > 0 ? out_slice(b7, 0, rlen) : emit_repo_ph(b7) in
  let b9 = emit_dry3_suf(b8) in
  flush_rc(b9, 1, 0);

/// Entrypoint: pure zero-libc gs-run-worktree CLI parser, validator, and dry-run.
effect(mmap, openat, write, close) fn main() -> int =
  let argc = cli_argc() in
  let b0 = init_defaults(sys_mmap_rw(1048576)) in
  let _ac = buf_set_u64(b0, 4184, argc) in
  let b1 = argc > 1 ? iterate(parse_argv_step, argc - 1, b0) : b0 in
  let st = buf_u64(b1, 4144) in
  st == 1 ?
    (let _c0 = buf_set_u64(b1, 4224, 0) in
     flush_rc(emit_usage(b1), 1, 0)) :
  (st == 2 ?
    (let _c0 = buf_set_u64(b1, 4224, 0) in
     flush_rc(out_ch(out_slice(emit_unk_pre(b1), 1664, buf_u64(b1, 4176)), 10), 2, 2)) :
   (let sv = buf_u64(b1, 4128) in
    (sv < 1 || sv > 4) ?
      (let _c0 = buf_set_u64(b1, 4224, 0) in
       flush_rc(emit_bad_slots_suf(out_slice(emit_bad_slots_pre(b1), 1536, buf_u64(b1, 4120))), 2, 2)) :
    (buf_u64(b1, 4136) == 1 ? finish_dry_run(b1) :
     (has_git_dir(b1) == 0 ?
       (let _c0 = buf_set_u64(b1, 4224, 0) in
        flush_rc(emit_err_repo(b1), 2, 2)) :
      (buf_u64(b1, 4168) == 0 ?
        (let _c0 = buf_set_u64(b1, 4224, 0) in
         flush_rc(emit_err_cmd(b1), 2, 2)) :
       (let _c0 = buf_set_u64(b1, 4224, 0) in
        let b2 = out_slice(emit_ok_pre(b1), 1024, buf_u64(b1, 4112)) in
        let b3 = out_slice(emit_ok_ref(b2), 512, buf_u64(b1, 4104)) in
        let b4 = out_ch(out_dec(emit_ok_slots(b3), sv), 10) in
        flush_rc(b4, 1, 0)))))));
