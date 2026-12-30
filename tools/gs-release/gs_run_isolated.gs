/// Pure-GS zero-libc rewrite of /usr/local/bin/gs-run-isolated (Goal #4 Wave 2 parity, salt 297710).
/// Usage: gs-run-isolated <atlas|gs|myvpn|sandbox> [--dry-run] [--ttl <seconds>] -- <command...>
/// Closes all 4 swap-check gaps from 297600:
///   1. Full caller envp passthrough via /proc/self/environ (overriding TMPDIR/TEMP/TMP, preserving PATH).
///   2. Iterative recursive directory cleanup via sys_getdents64 + sys_unlinkat (zero shell rm).
///   3. Parent SIGINT/SIGTERM trap safety (SIG_IGN installed before fork, restored in child before exec) so cleanup runs.
///   4. Reject trailing bare --ttl without value with rc=1 (matching live Bash shift 2 under set -e).
/// Zero libc, strict W^X ELF64, DET=2/2, fn params <= 6, iterate() nargs <= 6.

// Arena layout (262144 bytes):
//   0..255        : loop scratch state slots (u64)
//   256..319      : itoa reverse buffer
//   320..351      : clock_gettime timespec (sec, nsec)
//   352..383      : wait4 status
//   384..511      : sigaction structs (act=384, old_int=416, old_term=448)
//   512..639      : class string
//   640..767      : class_dir (/var/tmp/gs-runs/<class>)
//   768..895      : session_dir (<class_dir>/run-<hex6>)
//   896..1023     : owner_path (<session_dir>/.owner.json)
//   1024..1535    : scratch literal buffer
//   1536..2047    : .owner.json / dryrun output buffer
//   2048..2559    : resolved exec path buffer
//   2560..3071    : TMPDIR=<session_dir>
//   3072..3583    : TEMP=<session_dir>
//   3584..4095    : TMP=<session_dir>
//   4096..4607    : default PATH=...
//   4608..8191    : envp pointer array (up to 440 entries + NULL)
//   8192..8703    : argv pointer array (up to 63 args + NULL)
//   8704..41471   : copied argv strings (64 slots x 512 bytes)
//   41472..41983  : rm_child scratch path
//   65536..196607 : /proc/self/environ buffer (128 KiB)
//   196608..212991: getdents64 buffer (16 KiB)
//   212992..262143: recursive cleanup dir stack (up to 96 entries x 512 bytes, top@slot 24)

/// Read one unsigned byte from arena[off].
effect(mmap) fn ri_rd8(b: int, off: int) -> int =
  (buf_u64(b, off & (0 - 8)) >> ((off & 7) * 8)) & 255;

/// Read one unsigned 16-bit LE integer from arena[off].
effect(mmap) fn ri_rd16(b: int, off: int) -> int =
  ri_rd8(b, off) | (ri_rd8(b, off + 1) << 8);

/// Overwrite one byte at arena[off] via masked 8-byte RMW.
effect(mmap) fn ri_wr8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) * 8 in
  let m = (0 - 1) ^ (255 << sh) in
  let cur = buf_u64(b, a) in
  let _p = buf_set_u64(b, a, (cur & m) | ((val & 255) << sh)) in
  b;

/// Write one 64-bit word at arena[off] and return arena base.
effect(mmap) fn ri_put64(b: int, off: int, v: int) -> int =
  let _p = buf_set_u64(b, off, v) in b;

/// Copy one byte of cli_argv(idx) into arena[dst+i], stopping at NUL.
effect(mmap) fn ri_argv_step(b: int, i: int) -> int =
  let idx = buf_u64(b, 0) in
  let dst = buf_u64(b, 8) in
  let done = buf_u64(b, 16) in
  done != 0 ? b :
  (let c = cli_argv_byte(idx, i) in
   c == 0 ?
     (let _w = ri_wr8(b, dst + i, 0) in
      let _d = ri_put64(b, 16, 1) in
      ri_put64(b, 24, i)) :
     (let _w = ri_wr8(b, dst + i, c) in
      ri_put64(b, 24, i + 1)));

/// Copy NUL-terminated cli_argv(idx) into arena[dst..dst+maxn), returning length.
effect(mmap) fn ri_copy_argv(b: int, idx: int, dst: int, maxn: int) -> int =
  let _p0 = ri_put64(b, 0, idx) in
  let _p1 = ri_put64(b, 8, dst) in
  let _p2 = ri_put64(b, 16, 0) in
  let _p3 = ri_put64(b, 24, 0) in
  let _it = iterate(ri_argv_step, maxn, b) in
  let _z = ri_wr8(b, dst + buf_u64(b, 24), 0) in
  buf_u64(b, 24);

/// Copy one byte from arena[src+i] to arena[dst+i].
effect(mmap) fn ri_copy_step(b: int, i: int) -> int =
  ri_wr8(b, buf_u64(b, 40) + i, ri_rd8(b, buf_u64(b, 32) + i));

/// Copy n bytes from arena[src..src+n) to arena[dst..dst+n).
effect(mmap) fn ri_copy_mem(b: int, src: int, dst: int, n: int) -> int =
  let _p0 = ri_put64(b, 32, src) in
  let _p1 = ri_put64(b, 40, dst) in
  let _it = iterate(ri_copy_step, n, b) in
  b;

/// Measure NUL-terminated string length step.
effect(mmap) fn ri_slen_step(b: int, i: int) -> int =
  let off = buf_u64(b, 48) in
  let done = buf_u64(b, 56) in
  done != 0 ? b :
  (ri_rd8(b, off + i) == 0 ?
     (let _d = ri_put64(b, 56, 1) in ri_put64(b, 64, i)) :
     ri_put64(b, 64, i + 1));

/// Return length of NUL-terminated string at arena[off].
effect(mmap) fn ri_slen(b: int, off: int, maxn: int) -> int =
  let _p0 = ri_put64(b, 48, off) in
  let _p1 = ri_put64(b, 56, 0) in
  let _p2 = ri_put64(b, 64, 0) in
  let _it = iterate(ri_slen_step, maxn, b) in
  buf_u64(b, 64);

/// Compare two NUL-terminated strings step.
effect(mmap) fn ri_streq_step(b: int, i: int) -> int =
  buf_u64(b, 88) != 0 ? b :
  (let c1 = ri_rd8(b, buf_u64(b, 72) + i) in
   let c2 = ri_rd8(b, buf_u64(b, 80) + i) in
   c1 != c2 ? (let _f = ri_put64(b, 96, 0) in ri_put64(b, 88, 1)) :
   (c1 == 0 ? ri_put64(b, 88, 1) : b));

/// Return 1 if NUL-terminated strings at arena[a] and arena[c] are equal.
effect(mmap) fn ri_streq(b: int, a: int, c: int) -> int =
  let _p0 = ri_put64(b, 72, a) in
  let _p1 = ri_put64(b, 80, c) in
  let _p2 = ri_put64(b, 88, 0) in
  let _p3 = ri_put64(b, 96, 1) in
  let _it = iterate(ri_streq_step, 128, b) in
  buf_u64(b, 96);

/// Parse decimal ASCII digit step.
effect(mmap) fn ri_atoi_step(b: int, i: int) -> int =
  let c = ri_rd8(b, buf_u64(b, 104) + i) in
  (c < 48 || c > 57) ? ri_put64(b, 120, 1) :
  ri_put64(b, 112, buf_u64(b, 112) * 10 + (c - 48));

/// Parse decimal uint at arena[off], returning def_val if empty or non-digit.
effect(mmap) fn ri_parse_u64(b: int, off: int, def_val: int) -> int =
  let n = ri_slen(b, off, 32) in
  n == 0 ? def_val :
  (let _p0 = ri_put64(b, 104, off) in
   let _p1 = ri_put64(b, 112, 0) in
   let _p2 = ri_put64(b, 120, 0) in
   let _it = iterate(ri_atoi_step, n, b) in
   buf_u64(b, 120) != 0 ? def_val : buf_u64(b, 112));

/// Format unsigned integer digit step (reverse buffer).
effect(mmap) fn ri_itoa_rev(b: int, i: int) -> int =
  let v = buf_u64(b, 128) in
  let cnt = buf_u64(b, 136) in
  (v == 0 && cnt > 0) ? b :
  (let _w = ri_wr8(b, 256 + cnt, 48 + (v % 10)) in
   let _nv = ri_put64(b, 128, v / 10) in
   ri_put64(b, 136, cnt + 1));

/// Reverse formatted digits into dst.
effect(mmap) fn ri_itoa_flip(b: int, i: int) -> int =
  let cnt = buf_u64(b, 136) in
  let dst = buf_u64(b, 144) in
  ri_wr8(b, dst + i, ri_rd8(b, 256 + (cnt - 1 - i)));

/// Format unsigned integer val into NUL-terminated string at arena[dst], returning length.
effect(mmap) fn ri_itoa(b: int, val: int, dst: int) -> int =
  let _p0 = ri_put64(b, 128, val) in
  let _p1 = ri_put64(b, 136, 0) in
  let _p2 = ri_put64(b, 144, dst) in
  let _r = iterate(ri_itoa_rev, 20, b) in
  let cnt = buf_u64(b, 136) in
  let _f = iterate(ri_itoa_flip, cnt, b) in
  let _z = ri_wr8(b, dst + cnt, 0) in
  cnt;

/// Write 2-digit zero-padded decimal number at arena[dst].
effect(mmap) fn ri_put2(b: int, dst: int, v: int) -> int =
  let _w0 = ri_wr8(b, dst, 48 + ((v / 10) % 10)) in
  let _w1 = ri_wr8(b, dst + 1, 48 + (v % 10)) in
  b;

/// Write 4-digit zero-padded decimal number at arena[dst].
effect(mmap) fn ri_put4(b: int, dst: int, v: int) -> int =
  let _w0 = ri_wr8(b, dst, 48 + ((v / 1000) % 10)) in
  let _w1 = ri_wr8(b, dst + 1, 48 + ((v / 100) % 10)) in
  let _w2 = ri_wr8(b, dst + 2, 48 + ((v / 10) % 10)) in
  let _w3 = ri_wr8(b, dst + 3, 48 + (v % 10)) in
  b;

/// Write 6 lowercase hex chars of val into arena[dst..dst+6).
effect(mmap) fn ri_hex6_step(b: int, i: int) -> int =
  let val = buf_u64(b, 152) in
  let dst = buf_u64(b, 160) in
  let nib = (val >> ((5 - i) * 4)) & 15 in
  let ch = nib < 10 ? (48 + nib) : (87 + nib) in
  ri_wr8(b, dst + i, ch);

/// Write 6-char hex suffix at arena[dst].
effect(mmap) fn ri_put_hex6(b: int, dst: int, val: int) -> int =
  let _p0 = ri_put64(b, 152, val) in
  let _p1 = ri_put64(b, 160, dst) in
  iterate(ri_hex6_step, 6, b);

/// Append arena[src..src+n) to arena[buf_off] at cursor stored in arena[cur_slot].
effect(mmap) fn ri_append(b: int, buf_off: int, cur_slot: int, src: int, n: int) -> int =
  let cur = buf_u64(b, cur_slot) in
  let _c = ri_copy_mem(b, src, buf_off + cur, n) in
  let _z = ri_wr8(b, buf_off + cur + n, 0) in
  ri_put64(b, cur_slot, cur + n);

/// Append single byte ch to arena[buf_off] at cursor stored in arena[cur_slot].
effect(mmap) fn ri_append_ch(b: int, buf_off: int, cur_slot: int, ch: int) -> int =
  let cur = buf_u64(b, cur_slot) in
  let _w = ri_wr8(b, buf_off + cur, ch) in
  let _z = ri_wr8(b, buf_off + cur + 1, 0) in
  ri_put64(b, cur_slot, cur + 1);

/// Check if NUL-terminated string at arena[off] contains '/' (47).
effect(mmap) fn ri_has_slash_step(b: int, i: int) -> int =
  let c = ri_rd8(b, buf_u64(b, 168) + i) in
  c == 0 ? b : (c == 47 ? ri_put64(b, 176, 1) : b);

/// Return 1 if arena[off] contains '/'.
effect(mmap) fn ri_has_slash(b: int, off: int, maxn: int) -> int =
  let _p0 = ri_put64(b, 168, off) in
  let _p1 = ri_put64(b, 176, 0) in
  let _it = iterate(ri_has_slash_step, maxn, b) in
  buf_u64(b, 176);

/// Write exact literal 'Usage: gs-run-isolated <atlas|gs|myvpn|sandbox> [--dry-run] [--ttl <seconds>] -- <command...>\n' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_usage(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 7431003592361866069) in
  let _w1 = ri_put64(b, off + 8, 8316228139356401011) in
  let _w2 = ri_put64(b, off + 16, 4332573228437433455) in
  let _w3 = ri_put64(b, off + 24, 8315752071960491105) in
  let _w4 = ri_put64(b, off + 32, 8321647640776895868) in
  let _w5 = ri_put64(b, off + 40, 2323426877557206625) in
  let _w6 = ri_put64(b, off + 48, 8227365626489679195) in
  let _w7 = ri_put64(b, off + 56, 8371397151759887989) in
  let _w8 = ri_put64(b, off + 64, 8026370506508758132) in
  let _w9 = ri_put64(b, off + 72, 3255293690510533742) in
  let _w10 = ri_put64(b, off + 80, 7953758733700643872) in
  let _w11 = ri_put64(b, off + 88, 11262179028580) in
  b;

/// Write exact literal 'ERROR: command required after -- (or use --dry-run)\n' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_err_nocmd(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 7142773134202131013) in
  let _w1 = ri_put64(b, off + 8, 8223683344822267247) in
  let _w2 = ri_put64(b, off + 16, 2334102048954741093) in
  let _w3 = ri_put64(b, off + 24, 3255293781359224417) in
  let _w4 = ri_put64(b, off + 32, 7310315402371737632) in
  let _w5 = ri_put64(b, off + 40, 8227365626489679136) in
  let _w6 = ri_put64(b, off + 48, 170487413) in
  b;

/// Write exact literal 'ERROR: failed to create isolated session dir\n' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_err_mkdir(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 7358945916315914821) in
  let _w1 = ri_put64(b, off + 8, 8031079651078859105) in
  let _w2 = ri_put64(b, off + 16, 2334399943524115232) in
  let _w3 = ri_put64(b, off + 24, 7234316338220462953) in
  let _w4 = ri_put64(b, off + 32, 7957695011165139744) in
  let _w5 = ri_put64(b, off + 40, 44869182496) in
  b;

/// Write exact literal '/var/tmp/gs-runs' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_base(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 8101259051840665135) in
  let _w1 = ri_put64(b, off + 8, 8317714695049144111) in
  let _w2 = ri_put64(b, off + 16, 0) in
  b;

/// Write exact literal 'atlas' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_atlas(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 495555736673) in
  b;

/// Write exact literal 'gs' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_gs(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 29543) in
  b;

/// Write exact literal 'myvpn' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_myvpn(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 474333215085) in
  b;

/// Write exact literal 'sandbox' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_sandbox(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 33899465587712371) in
  b;

/// Write exact literal '--dry-run' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_flag_dry(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 8462876649416043821) in
  let _w1 = ri_put64(b, off + 8, 110) in
  b;

/// Write exact literal '--ttl' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_flag_ttl(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 465810238765) in
  b;

/// Write exact literal '--' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_flag_end(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 11565) in
  b;

/// Write exact literal 'DRYRUN class=' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_dry_p1(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 7142795137370378820) in
  let _w1 = ri_put64(b, off + 8, 263929946476) in
  b;

/// Write exact literal ' root=' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_dry_p2(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 67570295075360) in
  b;

/// Write exact literal ' ttl_s=' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_dry_p3(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 17296827258008608) in
  b;

/// Write exact literal ' cmd_args=' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_dry_p4(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 7454127395586269984) in
  let _w1 = ri_put64(b, off + 8, 15731) in
  b;

/// Write exact literal '/run-' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_run_pfx(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 195126719023) in
  b;

/// Write exact literal '/.owner.json' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_owner(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 3346848998214282799) in
  let _w1 = ri_put64(b, off + 8, 1852797802) in
  b;

/// Write exact literal '{"class":"' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_json_p1(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 2482454681878733435) in
  let _w1 = ri_put64(b, off + 8, 8762) in
  b;

/// Write exact literal '","pid":' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_json_p2(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 4189021007423613986) in
  let _w1 = ri_put64(b, off + 8, 0) in
  b;

/// Write exact literal ',"created_at":"' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_json_p3(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 7310575183467848236) in
  let _w1 = ri_put64(b, off + 8, 9634068863999844) in
  b;

/// Write exact literal '","ttl_s":' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_json_p4(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 8313482684569627682) in
  let _w1 = ri_put64(b, off + 8, 14882) in
  b;

/// Write exact literal 'TMPDIR=' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_env_tmpdir(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 17260448211553620) in
  b;

/// Write exact literal 'TEMP=' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_env_temp(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 263340246356) in
  b;

/// Write exact literal 'TMP=' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_env_tmp(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 1028672852) in
  b;

/// Write exact literal 'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_env_path(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 8319607826889851216) in
  let _w1 = ri_put64(b, off + 8, 3417213296966381426) in
  let _w2 = ri_put64(b, off + 16, 8319607814643868275) in
  let _w3 = ri_put64(b, off + 24, 3417213296966381426) in
  let _w4 = ri_put64(b, off + 32, 8247064188349737314) in
  let _w5 = ri_put64(b, off + 40, 8444032072231842607) in
  let _w6 = ri_put64(b, off + 48, 3403153867329729139) in
  let _w7 = ri_put64(b, off + 56, 7593683849707086451) in
  let _w8 = ri_put64(b, off + 64, 110) in
  b;

/// Write exact literal '/proc/self/environ' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_proc_env(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 7310238724270485551) in
  let _w1 = ri_put64(b, off + 8, 8244250809394488940) in
  let _w2 = ri_put64(b, off + 16, 28271) in
  b;

/// Write exact literal '/usr/bin/' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_pfx_usrbin(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 7955998172649846063) in
  let _w1 = ri_put64(b, off + 8, 47) in
  b;

/// Write exact literal '/bin/' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_pfx_bin(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 203715863087) in
  b;

/// Write exact literal '/usr/local/bin/' (NUL-terminated) at arena[off].
effect(mmap) fn ri_str_pfx_ulb(b: int, off: int) -> int =
  let _w0 = ri_put64(b, off + 0, 7165064483209180463) in
  let _w1 = ri_put64(b, off + 8, 13350722803297377) in
  b;


/// Return 1 if class string at arena[off] is one of atlas|gs|myvpn|sandbox.
effect(mmap) fn ri_valid_class(b: int, off: int) -> int =
  let _a = ri_str_atlas(b, 1024) in
  ri_streq(b, off, 1024) != 0 ? 1 :
  (let _g = ri_str_gs(b, 1024) in
   ri_streq(b, off, 1024) != 0 ? 1 :
   (let _m = ri_str_myvpn(b, 1024) in
    ri_streq(b, off, 1024) != 0 ? 1 :
    (let _s = ri_str_sandbox(b, 1024) in
     ri_streq(b, off, 1024))));

/// Write usage line to stderr (fd 2) and return 2.
effect(mmap, write) fn ri_emit_usage(b: int) -> int =
  let _s = ri_str_usage(b, 1024) in
  let _w = sys_write(2, b + 1024, 94) in
  2;

/// Write missing-command error to stderr (fd 2) and return 2.
effect(mmap, write) fn ri_emit_nocmd(b: int) -> int =
  let _s = ri_str_err_nocmd(b, 1024) in
  let _w = sys_write(2, b + 1024, 52) in
  2;

/// Write mkdir error to stderr (fd 2) and return 1.
effect(mmap, write) fn ri_emit_mkdir_err(b: int) -> int =
  let _s = ri_str_err_mkdir(b, 1024) in
  let _w = sys_write(2, b + 1024, 45) in
  1;

/// Build CLASS_DIR = /var/tmp/gs-runs/<class> at arena[640], returning length.
effect(mmap) fn ri_build_class_dir(b: int) -> int =
  let _p = ri_put64(b, 184, 0) in
  let _b = ri_str_base(b, 1024) in
  let _a1 = ri_append(b, 640, 184, 1024, 16) in
  let _a2 = ri_append_ch(b, 640, 184, 47) in
  let cl = ri_slen(b, 512, 32) in
  let _a3 = ri_append(b, 640, 184, 512, cl) in
  buf_u64(b, 184);

/// Emit exact DRYRUN line to stdout (fd 1) and return 0.
effect(mmap, write) fn ri_emit_dryrun(b: int, ttl_s: int, cmd_args: int) -> int =
  let out = 1536 in
  let _p = ri_put64(b, 184, 0) in
  let _s1 = ri_str_dry_p1(b, 1024) in
  let _a1 = ri_append(b, out, 184, 1024, 13) in
  let cl = ri_slen(b, 512, 32) in
  let _a2 = ri_append(b, out, 184, 512, cl) in
  let _s2 = ri_str_dry_p2(b, 1024) in
  let _a3 = ri_append(b, out, 184, 1024, 6) in
  let dl = ri_slen(b, 640, 128) in
  let _a4 = ri_append(b, out, 184, 640, dl) in
  let _s3 = ri_str_dry_p3(b, 1024) in
  let _a5 = ri_append(b, out, 184, 1024, 7) in
  let tl = ri_itoa(b, ttl_s, 1024) in
  let _a6 = ri_append(b, out, 184, 1024, tl) in
  let _s4 = ri_str_dry_p4(b, 1024) in
  let _a7 = ri_append(b, out, 184, 1024, 10) in
  let nl = ri_itoa(b, cmd_args, 1024) in
  let _a8 = ri_append(b, out, 184, 1024, nl) in
  let _an = ri_append_ch(b, out, 184, 10) in
  let _w = sys_write(1, b + out, buf_u64(b, 184)) in
  0;

/// Format Unix epoch seconds into YYYY-MM-DDTHH:MM:SSZ at arena[dst] (Howard Hinnant algorithm).
effect(mmap) fn ri_fmt_utc(b: int, epoch: int, dst: int) -> int =
  let z0 = (epoch / 86400) + 719468 in
  let rem = epoch % 86400 in
  let hh = rem / 3600 in
  let mm = (rem % 3600) / 60 in
  let ss = rem % 60 in
  let era = (z0 >= 0 ? z0 : (z0 - 146096)) / 146097 in
  let doe = z0 - era * 146097 in
  let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in
  let y0 = yoe + era * 400 in
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in
  let mp = (5 * doy + 2) / 153 in
  let dd = doy - (153 * mp + 2) / 5 + 1 in
  let mo = mp + (mp < 10 ? 3 : (0 - 9)) in
  let yy = y0 + (mo <= 2 ? 1 : 0) in
  let _y = ri_put4(b, dst + 0, yy) in
  let _d1 = ri_wr8(b, dst + 4, 45) in
  let _mo = ri_put2(b, dst + 5, mo) in
  let _d2 = ri_wr8(b, dst + 7, 45) in
  let _dd = ri_put2(b, dst + 8, dd) in
  let _dt = ri_wr8(b, dst + 10, 84) in
  let _hh = ri_put2(b, dst + 11, hh) in
  let _c1 = ri_wr8(b, dst + 13, 58) in
  let _mm = ri_put2(b, dst + 14, mm) in
  let _c2 = ri_wr8(b, dst + 16, 58) in
  let _ss = ri_put2(b, dst + 17, ss) in
  let _dz = ri_wr8(b, dst + 19, 90) in
  let _dn = ri_wr8(b, dst + 20, 0) in
  20;

/// Create unique session dir <class_dir>/run-<hex6> (0700), retrying on EEXIST.
effect(mmap, mkdirat) fn ri_mk_session_step(b: int, i: int) -> int =
  buf_u64(b, 192) != 0 ? b :
  (let seed = buf_u64(b, 200) + i * 2654435761 in
   let _p = ri_put64(b, 184, 0) in
   let dl = ri_slen(b, 640, 128) in
   let _a1 = ri_append(b, 768, 184, 640, dl) in
   let _s1 = ri_str_run_pfx(b, 1024) in
   let _a2 = ri_append(b, 768, 184, 1024, 5) in
   let _hx = ri_put_hex6(b, 768 + buf_u64(b, 184), seed & 16777215) in
   let _z = ri_wr8(b, 768 + buf_u64(b, 184) + 6, 0) in
   let rc = sys_mkdirat(0 - 100, b + 768, 448) in
   rc == 0 ? ri_put64(b, 192, 1) : b);

/// Write .owner.json inside session_dir with class, pid, created_at (UTC), ttl_s.
effect(mmap, openat, write, close) fn ri_write_owner(b: int, pid: int, epoch: int, ttl_s: int) -> int =
  let _p0 = ri_put64(b, 184, 0) in
  let sl = ri_slen(b, 768, 128) in
  let _a1 = ri_append(b, 896, 184, 768, sl) in
  let _so = ri_str_owner(b, 1024) in
  let _a2 = ri_append(b, 896, 184, 1024, 12) in
  let out = 1536 in
  let _p1 = ri_put64(b, 184, 0) in
  let _j1 = ri_str_json_p1(b, 1024) in
  let _o1 = ri_append(b, out, 184, 1024, 10) in
  let cl = ri_slen(b, 512, 32) in
  let _o2 = ri_append(b, out, 184, 512, cl) in
  let _j2 = ri_str_json_p2(b, 1024) in
  let _o3 = ri_append(b, out, 184, 1024, 8) in
  let pl = ri_itoa(b, pid, 1024) in
  let _o4 = ri_append(b, out, 184, 1024, pl) in
  let _j3 = ri_str_json_p3(b, 1024) in
  let _o5 = ri_append(b, out, 184, 1024, 15) in
  let _ts = ri_fmt_utc(b, epoch, 1024) in
  let _o6 = ri_append(b, out, 184, 1024, 20) in
  let _j4 = ri_str_json_p4(b, 1024) in
  let _o7 = ri_append(b, out, 184, 1024, 10) in
  let tl = ri_itoa(b, ttl_s, 1024) in
  let _o8 = ri_append(b, out, 184, 1024, tl) in
  let _oc = ri_append_ch(b, out, 184, 125) in
  let _on = ri_append_ch(b, out, 184, 10) in
  let fd = sys_openat(0 - 100, b + 896, 131649, 384) in
  fd < 0 ? fd :
  (let _w = sys_write(fd, b + out, buf_u64(b, 184)) in
   let _c = sys_close(fd) in
   0);

/// Return 1 if env entry at arena[off] starts with "TMPDIR=", "TEMP=", or "TMP=".
effect(mmap) fn ri_is_tmp_env(b: int, off: int) -> int =
  let c0 = ri_rd8(b, off) in
  let c1 = ri_rd8(b, off + 1) in
  let c2 = ri_rd8(b, off + 2) in
  let c3 = ri_rd8(b, off + 3) in
  let c4 = ri_rd8(b, off + 4) in
  let c5 = ri_rd8(b, off + 5) in
  let c6 = ri_rd8(b, off + 6) in
  (c0 == 84 && c1 == 77 && c2 == 80 && c3 == 61) ? 1 :
  ((c0 == 84 && c1 == 69 && c2 == 77 && c3 == 80 && c4 == 61) ? 1 :
   ((c0 == 84 && c1 == 77 && c2 == 80 && c3 == 68 && c4 == 73 && c5 == 82 && c6 == 61) ? 1 : 0));

/// Return 1 if env entry at arena[off] starts with "PATH=".
effect(mmap) fn ri_is_path_env(b: int, off: int) -> int =
  (ri_rd8(b, off) == 80 && ri_rd8(b, off + 1) == 65 && ri_rd8(b, off + 2) == 84 &&
   ri_rd8(b, off + 3) == 72 && ri_rd8(b, off + 4) == 61) ? 1 : 0;

/// Read a chunk of /proc/self/environ into arena[65536..196608].
effect(mmap, read) fn ri_read_env_step(b: int, i: int) -> int =
  let fd = buf_u64(b, 220) in
  let cur = buf_u64(b, 228) in
  let rem = 131070 - cur in
  (fd < 0 || rem <= 0 || buf_u64(b, 236) != 0) ? b :
  (let n = sys_read(fd, b + 65536 + cur, rem) in
   n <= 0 ? ri_put64(b, 236, 1) : ri_put64(b, 228, cur + n));

/// Scan one NUL-terminated caller env entry into envp array at arena[4608..].
effect(mmap) fn ri_env_scan_step(b: int, i: int) -> int =
  let pos = buf_u64(b, 208) in
  let total = buf_u64(b, 228) in
  let cnt = buf_u64(b, 216) in
  (pos >= total || cnt >= 435) ? b :
  (let off = 65536 + pos in
   let len = ri_slen(b, off, total - pos) in
   let skip = ri_is_tmp_env(b, off) in
   let _hp = ri_is_path_env(b, off) != 0 ? ri_put64(b, 244, 1) : b in
   let _add = (len > 0 && skip == 0) ?
     (let _q = ri_put64(b, 4608 + cnt * 8, b + off) in ri_put64(b, 216, cnt + 1)) : b in
   ri_put64(b, 208, pos + len + 1));

/// Build full caller envp array overriding TMPDIR, TEMP, TMP and preserving/defaulting PATH.
effect(mmap, openat, read, close) fn ri_build_envp(b: int) -> int =
  let sl = ri_slen(b, 768, 128) in
  let _p0 = ri_put64(b, 184, 0) in
  let _e1 = ri_str_env_tmpdir(b, 1024) in
  let _a1 = ri_append(b, 2560, 184, 1024, 7) in
  let _a2 = ri_append(b, 2560, 184, 768, sl) in
  let _p1 = ri_put64(b, 184, 0) in
  let _e2 = ri_str_env_temp(b, 1024) in
  let _b1 = ri_append(b, 3072, 184, 1024, 5) in
  let _b2 = ri_append(b, 3072, 184, 768, sl) in
  let _p2 = ri_put64(b, 184, 0) in
  let _e3 = ri_str_env_tmp(b, 1024) in
  let _c1 = ri_append(b, 3584, 184, 1024, 4) in
  let _c2 = ri_append(b, 3584, 184, 768, sl) in
  let _e4 = ri_str_env_path(b, 4096) in
  let _pe = ri_str_proc_env(b, 1024) in
  let fd = sys_openat(0 - 100, b + 1024, 131072, 0) in
  let _r0 = ri_put64(b, 220, fd) in
  let _r1 = ri_put64(b, 228, 0) in
  let _r2 = ri_put64(b, 236, 0) in
  let _r3 = fd >= 0 ? iterate(ri_read_env_step, 16, b) : b in
  let _cl = fd >= 0 ? sys_close(fd) : 0 in
  let _z0 = ri_wr8(b, 65536 + buf_u64(b, 228), 0) in
  let _s0 = ri_put64(b, 208, 0) in
  let _s1 = ri_put64(b, 216, 0) in
  let _s2 = ri_put64(b, 244, 0) in
  let _sc = iterate(ri_env_scan_step, 440, b) in
  let c0 = buf_u64(b, 216) in
  let _q0 = ri_put64(b, 4608 + (c0 + 0) * 8, b + 2560) in
  let _q1 = ri_put64(b, 4608 + (c0 + 1) * 8, b + 3072) in
  let _q2 = ri_put64(b, 4608 + (c0 + 2) * 8, b + 3584) in
  let c1 = buf_u64(b, 244) == 0 ?
    (let _qp = ri_put64(b, 4608 + (c0 + 3) * 8, b + 4096) in c0 + 4) : (c0 + 3) in
  let _qn = ri_put64(b, 4608 + c1 * 8, 0) in
  b + 4608;

/// Copy command argv starting at cli index start_idx into arena[8704..] and ptr array arena[8192..].
effect(mmap) fn ri_copy_cmd_step(b: int, i: int) -> int =
  let start = buf_u64(b, 208) in
  let dst = 8704 + i * 512 in
  let _l = ri_copy_argv(b, start + i, dst, 500) in
  ri_put64(b, 8192 + i * 8, b + dst);

/// Parse flags (--dry-run, --ttl <N>, --) step across cli_argv[2..argc); bare --ttl sets err=1.
effect(mmap) fn ri_parse_flag_step(b: int, i: int) -> int =
  buf_u64(b, 216) != 0 ? b :
  (let idx = buf_u64(b, 224) in
   let argc = buf_u64(b, 232) in
   idx >= argc ? ri_put64(b, 216, 1) :
   (let _l = ri_copy_argv(b, idx, 1024, 64) in
    let _fd = ri_str_flag_dry(b, 1280) in
    ri_streq(b, 1024, 1280) != 0 ?
      (let _d = ri_put64(b, 240, 1) in ri_put64(b, 224, idx + 1)) :
    (let _ft = ri_str_flag_ttl(b, 1280) in
     ri_streq(b, 1024, 1280) != 0 ?
       (idx + 1 >= argc ?
          (let _e = ri_put64(b, 252, 1) in ri_put64(b, 216, 1)) :
          (let _n = ri_copy_argv(b, idx + 1, 1024, 32) in
           let tval = ri_parse_u64(b, 1024, 7200) in
           let _t = ri_put64(b, 248, tval) in
           ri_put64(b, 224, idx + 2))) :
     (let _fe = ri_str_flag_end(b, 1280) in
      ri_streq(b, 1024, 1280) != 0 ?
        (let _ni = ri_put64(b, 224, idx + 1) in ri_put64(b, 216, 1)) :
      ri_put64(b, 216, 1)))));

/// Return 1 if dirent name at arena[off] is "." or "..".
effect(mmap) fn ri_is_dot(b: int, off: int) -> int =
  let c0 = ri_rd8(b, off) in
  let c1 = ri_rd8(b, off + 1) in
  let c2 = ri_rd8(b, off + 2) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

/// Build child path "<dir>/<name>" at arena[41472].
effect(mmap) fn ri_join_child(b: int, dir_off: int, name_off: int) -> int =
  let _p = ri_put64(b, 184, 0) in
  let dl = ri_slen(b, dir_off, 480) in
  let _a1 = ri_append(b, 41472, 184, dir_off, dl) in
  let _a2 = ri_append_ch(b, 41472, 184, 47) in
  let nl = ri_slen(b, name_off, 255) in
  let _a3 = ri_append(b, 41472, 184, name_off, nl) in
  buf_u64(b, 184);

/// Push directory path at arena[path_off] onto cleanup stack (arena[212992..]).
effect(mmap) fn ri_rm_push(b: int, path_off: int) -> int =
  let top = buf_u64(b, 24) in
  top >= 96 ? b :
  (let pl = ri_slen(b, path_off, 500) in
   let dst = 212992 + top * 512 in
   let _c = ri_copy_mem(b, path_off, dst, pl) in
   let _z = ri_wr8(b, dst + pl, 0) in
   ri_put64(b, 24, top + 1));

/// Process one linux_dirent64 entry inside current directory buffer (arena[196608..]).
effect(mmap, unlinkat) fn ri_dent_step(b: int, i: int) -> int =
  let pos = buf_u64(b, 208) in
  let nread = buf_u64(b, 216) in
  pos >= nread ? b :
  (let ent = 196608 + pos in
   let reclen = ri_rd16(b, ent + 16) in
   let dtype = ri_rd8(b, ent + 18) in
   let name_off = ent + 19 in
   let _np = ri_put64(b, 208, reclen > 0 ? (pos + reclen) : nread) in
   ri_is_dot(b, name_off) != 0 ? b :
   (let dir_off = buf_u64(b, 224) in
    let _jp = ri_join_child(b, dir_off, name_off) in
    dtype == 4 ?
      (let _pu = ri_rm_push(b, 41472) in ri_put64(b, 232, 1)) :
      (let urc = sys_unlinkat(0 - 100, b + 41472, 0) in
       urc < 0 ? (let _pu = ri_rm_push(b, 41472) in ri_put64(b, 232, 1)) : b)));

/// One DFS step: peek top dir on stack, unlink files or push subdirs; rmdir when empty.
effect(mmap, openat, close, unlinkat) fn ri_rm_tree_step(b: int, i: int) -> int =
  let top = buf_u64(b, 24) in
  top <= 0 ? b :
  (let dir_off = 212992 + (top - 1) * 512 in
   let fd = sys_openat(0 - 100, b + dir_off, 196608, 0) in
   fd < 0 ? ri_put64(b, 24, top - 1) :
   (let nread = sys_getdents64(fd, b + 196608, 16384) in
    let _cl = sys_close(fd) in
    nread <= 0 ?
      (let _rm = sys_unlinkat(0 - 100, b + dir_off, 512) in
       ri_put64(b, 24, top - 1)) :
      (let _p0 = ri_put64(b, 208, 0) in
       let _p1 = ri_put64(b, 216, nread) in
       let _p2 = ri_put64(b, 224, dir_off) in
       let _p3 = ri_put64(b, 232, 0) in
       let _ds = iterate(ri_dent_step, 512, b) in
       buf_u64(b, 232) == 0 ?
         (let _rm = sys_unlinkat(0 - 100, b + dir_off, 512) in
          ri_put64(b, 24, top - 1)) : b)));

/// Recursively remove session_dir (arena[768]) using iterative DFS (zero shell rm).
effect(mmap, openat, close, unlinkat) fn ri_cleanup_session(b: int) -> int =
  let _t0 = ri_put64(b, 24, 0) in
  let _pu = ri_rm_push(b, 768) in
  let _it = iterate(ri_rm_tree_step, 512, b) in
  0;

/// Attempt execve with explicit path or /usr/bin, /bin, /usr/local/bin fallback.
effect(mmap, execve, exit_group) fn ri_exec_cmd(b: int, envp: int) -> int =
  let cmd0 = 8704 in
  ri_has_slash(b, cmd0, 500) != 0 ?
    (let _e0 = sys_execve(b + cmd0, b + 8192, envp) in sys_exit(127)) :
    (let cl = ri_slen(b, cmd0, 256) in
     let _p0 = ri_put64(b, 184, 0) in
     let _u1 = ri_str_pfx_usrbin(b, 1024) in
     let _a1 = ri_append(b, 2048, 184, 1024, 9) in
     let _a2 = ri_append(b, 2048, 184, cmd0, cl) in
     let _e1 = sys_execve(b + 2048, b + 8192, envp) in
     let _p1 = ri_put64(b, 184, 0) in
     let _u2 = ri_str_pfx_bin(b, 1024) in
     let _b1 = ri_append(b, 2048, 184, 1024, 5) in
     let _b2 = ri_append(b, 2048, 184, cmd0, cl) in
     let _e2 = sys_execve(b + 2048, b + 8192, envp) in
     let _p2 = ri_put64(b, 184, 0) in
     let _u3 = ri_str_pfx_ulb(b, 1024) in
     let _c1 = ri_append(b, 2048, 184, 1024, 15) in
     let _c2 = ri_append(b, 2048, 184, cmd0, cl) in
     let _e3 = sys_execve(b + 2048, b + 8192, envp) in
     sys_exit(127));

/// Spawn isolated command with parent SIGINT/SIGTERM ignored before fork and restored in child so cleanup always runs.
effect(proc, mmap, fork, execve, wait4, openat, close, unlinkat, exit_group) fn ri_run_cmd(b: int, envp: int) -> int =
  let _s0 = ri_put64(b, 384 + 0, 1) in
  let _s1 = ri_put64(b, 384 + 8, 0) in
  let _s2 = ri_put64(b, 384 + 16, 0) in
  let _s3 = ri_put64(b, 384 + 24, 0) in
  let i1 = sys_rt_sigaction(2, b + 384, b + 416, 8) in
  let i2 = sys_rt_sigaction(15, b + 384, b + 448, 8) in
  let sg = (i1 + i2) & 0 in
  let pid = sys_fork() in
  pid < 0 ?
   (let _cl = ri_cleanup_session(b) in
    let r1 = sys_rt_sigaction(2, b + 416, 0, 8) in
    let r2 = sys_rt_sigaction(15, b + 448, 0, 8) in
    1 + sg + ((r1 + r2) & 0)) :
  (pid == 0 ?
   (let c1 = sys_rt_sigaction(2, b + 416, 0, 8) in
    let c2 = sys_rt_sigaction(15, b + 448, 0, 8) in
    ri_exec_cmd(b + sg + ((c1 + c2) & 0), envp)) :
   (let _z = ri_put64(b, 352, 0) in
    let _w = sys_wait4(pid, b + 352, 0, 0) in
    let st = buf_u64(b, 352) & 4294967295 in
    let sig = st & 127 in
    let rc = sig != 0 ? (128 + sig) : ((st >> 8) & 255) in
    let _cl = ri_cleanup_session(b) in
    let r1 = sys_rt_sigaction(2, b + 416, 0, 8) in
    let r2 = sys_rt_sigaction(15, b + 448, 0, 8) in
    rc + sg + ((r1 + r2) & 0)));

/// Entrypoint: parse args, validate class, handle --dry-run, or run command in isolated temp dir.
effect(proc, mmap, read, write, mkdirat, openat, close, clock_gettime, getpid, fork, execve, wait4, unlinkat, exit_group) fn main() -> int =
  let b = sys_mmap_rw(262144) in
  let argc = cli_argc() in
  argc < 2 ? ri_emit_usage(b) :
  (let _cl = ri_copy_argv(b, 1, 512, 32) in
   ri_valid_class(b, 512) == 0 ? ri_emit_usage(b) :
   (let _p0 = ri_put64(b, 216, 0) in
    let _p1 = ri_put64(b, 224, 2) in
    let _p2 = ri_put64(b, 232, argc) in
    let _p3 = ri_put64(b, 240, 0) in
    let _p4 = ri_put64(b, 248, 7200) in
    let _p5 = ri_put64(b, 252, 0) in
    let _it = iterate(ri_parse_flag_step, 32, b) in
    buf_u64(b, 252) != 0 ? 1 :
    (let start_idx = buf_u64(b, 224) in
     let dry_run = buf_u64(b, 240) in
     let ttl_s = buf_u64(b, 248) in
     let ncmd = argc > start_idx ? (argc - start_idx) : 0 in
     let _dl = ri_build_class_dir(b) in
     dry_run != 0 ? ri_emit_dryrun(b, ttl_s, ncmd) :
     (ncmd == 0 ? ri_emit_nocmd(b) :
      (let ncap = ncmd > 63 ? 63 : ncmd in
       let _st = ri_put64(b, 208, start_idx) in
       let _cp = iterate(ri_copy_cmd_step, ncap, b) in
       let _nz = ri_put64(b, 8192 + ncap * 8, 0) in
       let _sb = ri_str_base(b, 1024) in
       let _m1 = sys_mkdirat(0 - 100, b + 1024, 493) in
       let _m2 = sys_mkdirat(0 - 100, b + 640, 493) in
       let _ct = sys_clock_gettime(0, b + 320) in
       let epoch = buf_u64(b, 320) in
       let nsec = buf_u64(b, 328) in
       let pid = sys_getpid() in
       let _ms0 = ri_put64(b, 192, 0) in
       let _ms1 = ri_put64(b, 200, (pid * 65537) ^ nsec) in
       let _mk = iterate(ri_mk_session_step, 16, b) in
       buf_u64(b, 192) == 0 ? ri_emit_mkdir_err(b) :
       (let _ow = ri_write_owner(b, pid, epoch, ttl_s) in
        let envp = ri_build_envp(b) in
        ri_run_cmd(b, envp)))))));
