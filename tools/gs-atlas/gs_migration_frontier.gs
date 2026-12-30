/// Atlas Migration Assistant ("frontier mode") pure-GS zero-libc prototype (297370).
/// Scans repo caller edges and optional gs-host-edge/v1 external host edges for a
/// migrated target, classifies PURE_GS vs legacy (PY/SH/UNIT/HOST_EDGE), computes
/// the prioritized migration frontier, and emits the GS-privileges agent nudge block.
/// Usage:
///   gs_atlas_migration_frontier <target> <callers_tsv> [host_edges_jsonl_or_tsv]
/// Zero libc, zero .rodata, fn params <= 6, iterate() nargs <= 6.

/// Read one byte from arena offset off.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte val into arena offset off (preserving neighbors).
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let mask = 255 << sh in
  let old = buf_u64(b, a) in
  let nv = (old & (mask ^ (0 - 1))) | ((val & 255) << sh) in
  let _w = buf_set_u64(b, a, nv) in
  b;

/// Append one byte ch to stdout buffer at arena[16384 + cur] (cap 65000).
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let cur = buf_u64(b, 4096) in
  cur >= 65000 ? b :
  (let _w = wr_u8(b, 16384 + cur, ch) in
   let _n = buf_set_u64(b, 4096, cur + 1) in
   b);

/// Append byte i of packed LE qword at arena[4104].
effect(mmap) fn out_q_step(b: int, i: int) -> int =
  out_ch(b, (buf_u64(b, 4104) >> (i << 3)) & 255);

/// Append n bytes of packed LE qword qval to stdout buffer.
effect(mmap) fn out_q(b: int, qval: int, n: int) -> int =
  let _q = buf_set_u64(b, 4104, qval) in
  iterate(out_q_step, n, b);

/// Copy byte i from arena[src_base + i] to stdout buffer.
effect(mmap) fn out_slice_step(b: int, i: int) -> int =
  out_ch(b, rd_u8(b, buf_u64(b, 4176) + i));

/// Emit slice arena[base..base+ln] to stdout buffer.
effect(mmap) fn out_slice(b: int, base: int, ln: int) -> int =
  let _mb = buf_set_u64(b, 4176, base) in
  let cap = ln > 200 ? 200 : ln in
  iterate(out_slice_step, cap, b);

/// Extract one decimal digit step for unsigned integer formatting.
effect(mmap) fn uint_dig_step(b: int, i: int) -> int =
  let v = buf_u64(b, 4272) in
  let p = buf_u64(b, 4280) in
  (v == 0 && p > 0) ? b :
  (let d = v - ((v / 10) * 10) in
   let _w = wr_u8(b, 8192 + p, 48 + d) in
   let _v = buf_set_u64(b, 4272, v / 10) in
   let _p = buf_set_u64(b, 4280, p + 1) in
   b);

/// Emit reversed decimal digits from arena[8192..8192+pos].
effect(mmap) fn uint_emit_step(b: int, i: int) -> int =
  let p = buf_u64(b, 4280) in
  i >= p ? b : out_ch(b, rd_u8(b, 8192 + (p - 1 - i)));

/// Append non-negative integer val in base-10 ASCII to stdout buffer.
effect(mmap) fn out_uint(b: int, val: int) -> int =
  let _v = buf_set_u64(b, 4272, val) in
  let _p = buf_set_u64(b, 4280, 0) in
  let b1 = iterate(uint_dig_step, 16, b) in
  let p = buf_u64(b1, 4280) in
  iterate(uint_emit_step, p, b1);

/// Copy byte i of argv[arena[4128]] into arena[arena[4144]+i].
effect(mmap) fn copy_argv_step(b: int, i: int) -> int =
  buf_u64(b, 4112) != 0 ? b :
  (let c = cli_argv_byte(buf_u64(b, 4128), i) in
   (c == 0 || i >= buf_u64(b, 4136)) ?
     (let _s = buf_set_u64(b, 4112, 1) in b) :
     (let _w = wr_u8(b, buf_u64(b, 4144) + i, c) in
      let _l = buf_set_u64(b, 4120, i + 1) in
      b));

/// Copy NUL-terminated argv[idx] into arena[dst..dst+maxn]; return length.
effect(mmap) fn copy_argv_to(b: int, idx: int, dst: int, maxn: int) -> int =
  let _s = buf_set_u64(b, 4112, 0) in
  let _l = buf_set_u64(b, 4120, 0) in
  let _i = buf_set_u64(b, 4128, idx) in
  let _m = buf_set_u64(b, 4136, maxn) in
  let _d = buf_set_u64(b, 4144, dst) in
  let b1 = iterate(copy_argv_step, maxn, b) in
  let ln = buf_u64(b1, 4120) in
  let _z = wr_u8(b1, dst + ln, 0) in
  ln;

/// Reset pattern buffer length at arena[4160].
effect(mmap) fn pat_reset(b: int) -> int =
  let _z = buf_set_u64(b, 4160, 0) in
  b;

/// Append byte i of packed LE qword at arena[4104] to pattern buffer.
effect(mmap) fn pat_q_step(b: int, i: int) -> int =
  let pl = buf_u64(b, 4160) in
  let _w = wr_u8(b, 2048 + pl, (buf_u64(b, 4104) >> (i << 3)) & 255) in
  let _n = buf_set_u64(b, 4160, pl + 1) in
  b;

/// Append n bytes of packed LE qword qval to pattern buffer.
effect(mmap) fn pat_q(b: int, qval: int, n: int) -> int =
  let _q = buf_set_u64(b, 4104, qval) in
  iterate(pat_q_step, n, b);

/// Byte comparison step for substring match at arena[match_base + match_len].
effect(mmap) fn cmp_pat_step(b: int, i: int) -> int =
  buf_u64(b, 4168) == 0 ? b :
  (let cb = rd_u8(b, buf_u64(b, 4176) + i) in
   let cp = rd_u8(b, 2048 + i) in
   cb == cp ? b : (let _z = buf_set_u64(b, 4168, 0) in b));

/// Scan haystack position i for pattern at arena[2048..2048+pat_len].
effect(mmap) fn find_pat_step(b: int, i: int) -> int =
  buf_u64(b, 4168) == 2 ? b :
  (let pl = buf_u64(b, 4160) in
   let hl = buf_u64(b, 4184) in
   (i + pl > hl) ? b :
   (let _ok = buf_set_u64(b, 4168, 1) in
    let _mb = buf_set_u64(b, 4176, buf_u64(b, 4120) + i) in
    let b1 = iterate(cmp_pat_step, pl, b) in
    buf_u64(b1, 4168) == 1 ? (let _f = buf_set_u64(b1, 4168, 2) in b1) : b1));

/// Return 1 if pattern arena[2048..+pat_len] occurs in arena[base..+hlen], else 0.
effect(mmap) fn contains_pat(b: int, base: int, hlen: int) -> int =
  let pl = buf_u64(b, 4160) in
  (pl == 0 || pl > hlen) ? 0 :
  (let _f = buf_set_u64(b, 4168, 0) in
   let _hb = buf_set_u64(b, 4120, base) in
   let _hl = buf_set_u64(b, 4184, hlen) in
   let b1 = iterate(find_pat_step, hlen - pl + 1, b) in
   buf_u64(b1, 4168) == 2 ? 1 : 0);

/// Copy target string (arg1) into pattern buffer for line matching.
effect(mmap) fn pat_load_target_step(b: int, i: int) -> int =
  let _w = wr_u8(b, 2048 + i, rd_u8(b, i)) in
  let _n = buf_set_u64(b, 4160, i + 1) in
  b;

/// Classify current line [lstart..lstart+llen] (stored at 4200, 4208).
/// Codes: 1=PURE_GS, 2=LEGACY_PY, 3=LEGACY_SH, 4=LEGACY_UNIT, 5=OTHER.
effect(mmap) fn classify_line(b: int, lstart: int, llen: int) -> int =
  let b_py_r = pat_reset(b) in
  let b_py = pat_q(b_py_r, 7958574, 3) in
  let has_py = contains_pat(b_py, lstart, llen) in
  has_py == 1 ? 2 :
  (
  let b_sh_r = pat_reset(b_py) in
  let b_sh = pat_q(b_sh_r, 6845230, 3) in
   let has_sh = contains_pat(b_sh, lstart, llen) in
   has_sh == 1 ? 3 :
   (
  let b_sv_r = pat_reset(b_sh) in
  let b_sv = pat_q(b_sv_r, 7305798977971385134, 8) in
    let has_sv = contains_pat(b_sv, lstart, llen) in
    has_sv == 1 ? 4 :
    (
  let b_tm_r = pat_reset(b_sv) in
  let b_tm = pat_q(b_tm_r, 125779952890926, 6) in
     let has_tm = contains_pat(b_tm, lstart, llen) in
     has_tm == 1 ? 4 :
     (
  let b_gs_r = pat_reset(b_tm) in
  let b_gs = pat_q(b_gs_r, 7563054, 3) in
      let has_gs = contains_pat(b_gs, lstart, llen) in
      has_gs == 1 ? 1 : 5))));

/// Process one complete line [lstart..lstart+llen].
effect(mmap) fn handle_line(b: int, lstart: int, llen: int) -> int =
  llen == 0 ? b :
  (let _p0 = pat_reset(b) in
   let tlen = buf_u64(b, 4152) in
   let b1 = iterate(pat_load_target_step, tlen, b) in
   let hit = contains_pat(b1, lstart, llen) in
   hit == 0 ? b1 :
   (let cls = classify_line(b1, lstart, llen) in
    let is_h = buf_u64(b1, 4216) in
    let _ct = buf_set_u64(b1, 4224, buf_u64(b1, 4224) + 1) in
    let _ch = is_h == 1 ? buf_set_u64(b1, 4264, buf_u64(b1, 4264) + 1) : 0 in
    let _cc = cls == 1 ? buf_set_u64(b1, 4232, buf_u64(b1, 4232) + 1) :
              cls == 2 ? buf_set_u64(b1, 4240, buf_u64(b1, 4240) + 1) :
              cls == 3 ? buf_set_u64(b1, 4248, buf_u64(b1, 4248) + 1) :
              cls == 4 ? buf_set_u64(b1, 4256, buf_u64(b1, 4256) + 1) : 0 in
    // Emit up to 40 frontier rows
    buf_u64(b1, 4320) >= 40 ? b1 :
    (let _ne = buf_set_u64(b1, 4320, buf_u64(b1, 4320) + 1) in
     let b2 = is_h == 1 ?
       (
  let bh_0 = out_q(b1, 6869206931628568656, 8) in
  let bh = out_q(bh_0, 127939648111685, 6) in
        bh) :
       (cls == 2 ?
         (
  let bp_0 = out_q(b1, 4846233036986986832, 8) in
  let bp = out_q(bp_0, 127939984252761, 6) in
          bp) :
        cls == 3 ?
         (
  let bs_0 = out_q(b1, 4846233036986987088, 8) in
  let bs = out_q(bs_0, 127939699236697, 6) in
          bs) :
        cls == 4 ?
         (
  let bu_0 = out_q(b1, 2329567508045968208, 8) in
  let bu = out_q(bu_0, 127939024789536, 6) in
          bu) :
        cls == 1 ?
         (
  let bg_0 = out_q(b1, 5932736454245371716, 8) in
  let bg = out_q(bg_0, 127939882999621, 6) in
          bg) :
         (
  let bo_0 = out_q(b1, 5928224011449218128, 8) in
  let bo = out_q(bo_0, 127939024789536, 6) in
          bo)) in
     let b3 = out_slice(b2, lstart, llen) in
     out_ch(b3, 10))));

/// Scan file buffer byte i, triggering handle_line on '\n'.
effect(mmap) fn scan_buf_step(b: int, i: int) -> int =
  let c = rd_u8(b, 131072 + i) in
  c != 10 ? b :
  (let ls = buf_u64(b, 4200) in
   let b1 = handle_line(b, 131072 + ls, i - ls) in
   let _ns = buf_set_u64(b1, 4200, i + 1) in
   b1);

/// Open path at arena[path_off], read up to 384 KiB into arena[131072], scan lines.
effect(mmap, openat, read, close) fn scan_file(b: int, path_off: int, is_host: int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131072, 0) in
  fd < 0 ? 0 - 1 :
  (let n = sys_read(fd, b + 131072, 393000) in
   let _cl = sys_close(fd) in
   n < 0 ? 0 - 1 :
   (let _ih = buf_set_u64(b, 4216, is_host) in
    let _ls = buf_set_u64(b, 4200, 0) in
    let b1 = iterate(scan_buf_step, n, b) in
    let tail_s = buf_u64(b1, 4200) in
    let _b2 = tail_s < n ? handle_line(b1, 131072 + tail_s, n - tail_s) : b1 in
    0));

/// Emit summary header, counters, and GS-privileges agent nudge block.
effect(mmap, write) fn emit_report(b: int) -> int =
  let tot = buf_u64(b, 4224) in
  let pgs = buf_u64(b, 4232) in
  let lpy = buf_u64(b, 4240) in
  let lsh = buf_u64(b, 4248) in
  let lun = buf_u64(b, 4256) in
  let hed = buf_u64(b, 4264) in
  let pct = tot == 0 ? 0 : ((pgs * 100) / tot) in
  let s1_0 = out_q(b, 5928461406872366684, 8) in
  let s1_1 = out_q(s1_0, 6007610885472013903, 8) in
  let s1_2 = out_q(s1_1, 4404618645386120533, 8) in
  let s1_3 = out_q(s1_2, 4707474734556396861, 8) in
  let s1 = out_q(s1_3, 15692, 2) in
  let s2 = out_uint(s1, tot) in
  let s3_0 = out_q(s2, 6000869779833180192, 8) in
  let s3 = out_q(s3_0, 61, 1) in
  let s4 = out_uint(s3, pgs) in
  let s5_0 = out_q(s4, 6870596654178061344, 8) in
  let s5 = out_q(s5_0, 4020560, 3) in
  let s6 = out_uint(s5, lpy) in
  let s7_0 = out_q(s6, 6870596654178061344, 8) in
  let s7 = out_q(s7_0, 4016211, 3) in
  let s8 = out_uint(s7, lsh) in
  let s9_0 = out_q(s8, 6870596654178061344, 8) in
  let s9 = out_q(s9_0, 263407095381, 5) in
  let s10 = out_uint(s9, lun) in
  let s11_0 = out_q(s10, 4919442983751731232, 8) in
  let s11 = out_q(s11_0, 1028867399, 4) in
  let s12 = out_uint(s11, hed) in
  let s13_0 = out_q(s12, 6000869779833180192, 8) in
  let s13 = out_q(s13_0, 263406702687, 5) in
  let s14 = out_uint(s13, pct) in
  let s15_0 = out_q(s14, 4992030318685666570, 8) in
  let s15_1 = out_q(s15_0, 4992033845141263438, 8) in
  let s15_2 = out_q(s15_1, 4922237624111676704, 8) in
  let s15_3 = out_q(s15_2, 5641119535035727173, 8) in
  let s15_4 = out_q(s15_3, 5715172742845587275, 8) in
  let s15_5 = out_q(s15_4, 6869212386332136530, 8) in
  let s15_6 = out_q(s15_5, 6436850385285632592, 8) in
  let s15_7 = out_q(s15_6, 6076287494506172477, 8) in
  let s15_8 = out_q(s15_7, 5928232790126647135, 8) in
  let s15_9 = out_q(s15_8, 4993470752249364000, 8) in
  let s15_10 = out_q(s15_9, 2330982652590637383, 8) in
  let s15_11 = out_q(s15_10, 5135594921835634750, 8) in
  let s15_12 = out_q(s15_11, 4476657552525443905, 8) in
  let s15_13 = out_q(s15_12, 6073471701062209568, 8) in
  let s15_14 = out_q(s15_13, 5283922227824772106, 8) in
  let s15_15 = out_q(s15_14, 7596844060182922582, 8) in
  let s15_16 = out_q(s15_15, 7234313859907215726, 8) in
  let s15_17 = out_q(s15_16, 8583988907197361781, 8) in
  let s15_18 = out_q(s15_17, 3203029539994231154, 8) in
  let s15_19 = out_q(s15_18, 7165071359183516448, 8) in
  let s15_20 = out_q(s15_19, 7593465221678855013, 8) in
  let s15_21 = out_q(s15_20, 2334111870315426670, 8) in
  let s15_22 = out_q(s15_21, 8295763981359342956, 8) in
  let s15_23 = out_q(s15_22, 7024042483049394789, 8) in
  let s15_24 = out_q(s15_23, 8746390837877762420, 8) in
  let s15_25 = out_q(s15_24, 8027214857960125029, 8) in
  let s15_26 = out_q(s15_25, 7598824294228977010, 8) in
  let s15_27 = out_q(s15_26, 5791439210400343918, 8) in
  let s15_28 = out_q(s15_27, 4992034905913706834, 8) in
  let s15_29 = out_q(s15_28, 5787197398779715411, 8) in
  let s15_30 = out_q(s15_29, 3556471652721776972, 8) in
  let s15_31 = out_q(s15_30, 8386658473160745053, 8) in
  let s15_32 = out_q(s15_31, 8026308917588228640, 8) in
  let s15_33 = out_q(s15_32, 7017579609833109872, 8) in
  let s15_34 = out_q(s15_33, 7309464413356125292, 8) in
  let s15_35 = out_q(s15_34, 7233174017630560622, 8) in
  let s15_36 = out_q(s15_35, 7867618624699266863, 8) in
  let s15_37 = out_q(s15_36, 8243128971826323821, 8) in
  let s15_38 = out_q(s15_37, 732225688751054959, 8) in
  let s15_39 = out_q(s15_38, 7296992880895926304, 8) in
  let s15_40 = out_q(s15_39, 8316299586003166580, 8) in
  let s15_41 = out_q(s15_40, 2330716535462783348, 8) in
  let s15_42 = out_q(s15_41, 4981092747121549678, 8) in
  let s15_43 = out_q(s15_42, 4991158405813388876, 8) in
  let s15_44 = out_q(s15_43, 5773663316340784468, 8) in
  let s15_45 = out_q(s15_44, 3548067128731787092, 8) in
  let s15_46 = out_q(s15_45, 3184112304577978412, 8) in
  let s15_47 = out_q(s15_46, 8227549232285186592, 8) in
  let s15_48 = out_q(s15_47, 2308703257521906799, 8) in
  let s15_49 = out_q(s15_48, 8243093788020661024, 8) in
  let s15_50 = out_q(s15_49, 8102650230335938671, 8) in
  let s15_51 = out_q(s15_50, 8534075494590866802, 8) in
  let s15_52 = out_q(s15_51, 2891421330247807589, 8) in
  let s15_53 = out_q(s15_52, 7142835921759663475, 8) in
  let s15_54 = out_q(s15_53, 8241996830878231663, 8) in
  let s15_55 = out_q(s15_54, 2337212511794772852, 8) in
  let s15_56 = out_q(s15_55, 4769151955181533520, 8) in
  let s15_57 = out_q(s15_56, 8389772288868250465, 8) in
  let s15_58 = out_q(s15_57, 6566283484722457961, 8) in
  let s15_59 = out_q(s15_58, 7596850691543424308, 8) in
  let s15_60 = out_q(s15_59, 8388356080613204067, 8) in
  let s15_61 = out_q(s15_60, 7810974723560797801, 8) in
  let s15_62 = out_q(s15_61, 7882834404314932079, 8) in
  let s15_63 = out_q(s15_62, 7308604897068460912, 8) in
  let s15_64 = out_q(s15_63, 7146487383568293932, 8) in
  let s15_65 = out_q(s15_64, 4850975364202327916, 8) in
  let s15_66 = out_q(s15_65, 3844702028872364349, 8) in
  let s15_67 = out_q(s15_66, 7885642897234927709, 8) in
  let s15_68 = out_q(s15_67, 8315162673878688617, 8) in
  let s15_69 = out_q(s15_68, 7813572902505047913, 8) in
  let s15_70 = out_q(s15_69, 8248096862652883308, 8) in
  let s15_71 = out_q(s15_70, 7021159589398736993, 8) in
  let s15_72 = out_q(s15_71, 7809653157812073330, 8) in
  let s15_73 = out_q(s15_72, 7575180396256650345, 8) in
  let s15_74 = out_q(s15_73, 2334393405426070638, 8) in
  let s15_75 = out_q(s15_74, 732249946592274786, 8) in
  let s15_76 = out_q(s15_75, 5142904364003838035, 8) in
  let s15_77 = out_q(s15_76, 6000869809611493196, 8) in
  let s15_78 = out_q(s15_77, 5713190250349938271, 8) in
  let s15_79 = out_q(s15_78, 4995159731029889870, 8) in
  let s15_80 = out_q(s15_79, 6566283485005566805, 8) in
  let s15_81 = out_q(s15_80, 8317145136326794561, 8) in
  let s15_82 = out_q(s15_81, 7308327836378687279, 8) in
  let s15_83 = out_q(s15_82, 7160568819556381537, 8) in
  let s15_84 = out_q(s15_83, 7810493416455762785, 8) in
  let s15_85 = out_q(s15_84, 2891437847769476713, 8) in
  let s15_86 = out_q(s15_85, 4836975304254649441, 8) in
  let s15_87 = out_q(s15_86, 7810493416451625793, 8) in
  let s15_88 = out_q(s15_87, 7305999865101381225, 8) in
  let s15_89 = out_q(s15_88, 6566283484723180900, 8) in
  let s15_90 = out_q(s15_89, 8317145136326794562, 8) in
  let s15_91 = out_q(s15_90, 7308327836378687279, 8) in
  let s15_92 = out_q(s15_91, 7160568819556381537, 8) in
  let s15_93 = out_q(s15_92, 7810774882944249441, 8) in
  let s15_94 = out_q(s15_93, 8100128959828812133, 8) in
  let s15_95 = out_q(s15_94, 8315666250141887589, 8) in
  let s15_96 = out_q(s15_95, 2336927776522840096, 8) in
  let s15_97 = out_q(s15_96, 2334400003787682416, 8) in
  let s15_98 = out_q(s15_97, 7308895159548143984, 8) in
  let s15_99 = out_q(s15_98, 2332094240707840553, 8) in
  let s15_100 = out_q(s15_99, 8315667409749897076, 8) in
  let s15_101 = out_q(s15_100, 7310293708390625837, 8) in
  let s15_102 = out_q(s15_101, 8097303244909537071, 8) in
  let s15_103 = out_q(s15_102, 8529647770023063410, 8) in
  let s15_104 = out_q(s15_103, 8315666335907017317, 8) in
  let s15_105 = out_q(s15_104, 8243124573961594912, 8) in
  let s15_106 = out_q(s15_105, 8241904162665227881, 8) in
  let s15_107 = out_q(s15_106, 7018614164430612579, 8) in
  let s15_108 = out_q(s15_107, 6566283484723373428, 8) in
  let s15_109 = out_q(s15_108, 8317145136326794564, 8) in
  let s15_110 = out_q(s15_109, 7308327836378687279, 8) in
  let s15_111 = out_q(s15_110, 8241432730125300577, 8) in
  let s15_112 = out_q(s15_111, 8388924553977359989, 8) in
  let s15_113 = out_q(s15_112, 3107610629882865010, 8) in
  let s15_114 = out_q(s15_113, 6876562815129446176, 8) in
  let s15_115 = out_q(s15_114, 7234316338220462953, 8) in
  let s15_116 = out_q(s15_115, 3474298586440886062, 8) in
  let s15_117 = out_q(s15_116, 8386103207074013232, 8) in
  let s15_118 = out_q(s15_117, 6566283484723048297, 8) in
  let s15_119 = out_q(s15_118, 8317145136326794565, 8) in
  let s15_120 = out_q(s15_119, 7308327836378687279, 8) in
  let s15_121 = out_q(s15_120, 8097317542049444705, 8) in
  let s15_122 = out_q(s15_121, 6878248353855140705, 8) in
  let s15_123 = out_q(s15_122, 7434989360970425714, 8) in
  let s15_124 = out_q(s15_123, 8102947016900354163, 8) in
  let s15_125 = out_q(s15_124, 7310589492924281455, 8) in
  let s15_126 = out_q(s15_125, 8751374206927204967, 8) in
  let s15_127 = out_q(s15_126, 5069681127517152110, 8) in
  let s15_128 = out_q(s15_127, 3419195767971389533, 8) in
  let s15_129 = out_q(s15_128, 7018134777289864039, 8) in
  let s15_130 = out_q(s15_129, 7311417469316326771, 8) in
  let s15_131 = out_q(s15_130, 6876545167426548578, 8) in
  let s15_132 = out_q(s15_131, 2338326080503574371, 8) in
  let s15_133 = out_q(s15_132, 7596496628151056936, 8) in
  let s15_134 = out_q(s15_133, 8319100054830867298, 8) in
  let s15_135 = out_q(s15_134, 7597116768766223977, 8) in
  let s15_136 = out_q(s15_135, 2314861381380893044, 8) in
  let s15_137 = out_q(s15_136, 7813586423060973403, 8) in
  let s15_138 = out_q(s15_137, 7814978101232217971, 8) in
  let s15_139 = out_q(s15_138, 8386088930397614945, 8) in
  let s15_140 = out_q(s15_139, 3107610629883781484, 8) in
  let s15_141 = out_q(s15_140, 7020113880725808928, 8) in
  let s15_142 = out_q(s15_141, 6874015182295883635, 8) in
  let s15_143 = out_q(s15_142, 8315666314482708595, 8) in
  let s15_144 = out_q(s15_143, 7809631459536742432, 8) in
  let s15_145 = out_q(s15_144, 732248791296403744, 8) in
  let s15_146 = out_q(s15_145, 8031079620526415904, 8) in
  let s15_147 = out_q(s15_146, 7002379882645908591, 8) in
  let s15_148 = out_q(s15_147, 6877954509421767796, 8) in
  let s15_149 = out_q(s15_148, 7953764261055194470, 8) in
  let s15_150 = out_q(s15_149, 8315666314633900147, 8) in
  let s15_151 = out_q(s15_150, 3275088276526147616, 8) in
  let s15_152 = out_q(s15_151, 7234300666019278696, 8) in
  let s15_153 = out_q(s15_152, 8367798494561399397, 8) in
  let s15_154 = out_q(s15_153, 8390891584508289394, 8) in
  let s15 = out_q(s15_154, 2601, 2) in
  let _w = sys_write(1, s15 + 16384, buf_u64(s15, 4096)) in
  0;

/// Entrypoint: gs_atlas_migration_frontier <target> <callers_tsv> [host_edges_file]
effect(mmap, openat, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  argc < 3 ? 1 :
  (let b0 = sys_mmap_rw(1048576) in
   let tlen = copy_argv_to(b0, 1, 0, 500) in
   let _tl = buf_set_u64(b0, 4152, tlen) in
   let _cl = copy_argv_to(b0, 2, 512, 500) in
   tlen == 0 ? 1 :
   (
  let h1_0 = out_q(b0, 4705228349385817405, 8) in
  let h1_1 = out_q(h1_0, 6071224238798102355, 8) in
  let h1_2 = out_q(h1_1, 5642819320318676809, 8) in
  let h1_3 = out_q(h1_2, 4412750418921474388, 8) in
  let h1_4 = out_q(h1_3, 6072338091187924572, 8) in
  let h1 = out_q(h1_4, 61, 1) in
    let h2 = out_slice(h1, 0, tlen) in
    let h3 = out_ch(h2, 10) in
    let rc1 = scan_file(h3, 512, 0) in
    rc1 < 0 ? 1 :
    (let rc2 = argc >= 4 ?
       (let _hl = copy_argv_to(h3, 3, 1024, 500) in
        scan_file(h3, 1024, 1)) : 0 in
     rc2 < 0 ? 1 :
     emit_report(h3))));
