import "std/slice.gs"
// tools/gs-fleet-monitor/gs_tunnel_resilience_audit.gs
// Permanent pure-GS zero-libc fleet resilience auditor (replaces Python audit_tunnel_resilience.py).
// Scans /etc/systemd/system/ via sys_getdents64 + sys_openat/sys_read.
// Exit: 0=PASS, 1=GAPS, 99=SELFTEST_FAIL

/// Read unsigned byte from memory at offset.
effect(mmap) fn tr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Store single byte value to memory at offset.
effect(mmap) fn tr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Read little-endian unsigned 16-bit integer from memory.
effect(mmap) fn tr_u16(b:int, o:int) -> int = tr_ub(b, o) | (tr_ub(b, o + 1) << 8);

/// Count one decimal digit when measuring integer width.
effect(mmap) fn tr_dec_cnt_step(acc:int, i:int, v:int) -> int =
  let cur = acc & 65535 in
  let rem = acc >> 16 in
  rem == 0 ? acc : ((rem / 10) << 16) | (cur + 1 + (i & 0));

/// Write one decimal digit backward into output buffer.
effect(mmap) fn tr_dec_wr_step(acc:int, i:int, cfg:int) -> int =
  let b = buf_u64(cfg, 0) in
  let pos = acc & 65535 in
  let rem = acc >> 16 in
  let u = tr_sb(b, pos, 48 + (rem % 10)) in
  ((rem / 10) << 16) | (pos - 1 + ((u + i) & 0));

/// Format unsigned decimal integer into buffer and return new offset.
effect(mmap) fn tr_wr_dec(b:int, o:int, v:int, sc:int) -> int =
  v <= 0 ? (let u = buf_set_byte(b, o, 48) in o + 1 + (u & 0)) : (
    let c0 = iterate(tr_dec_cnt_step, 16, v << 16, 0) in
    let nd = c0 & 65535 in
    let u0 = buf_set_u64(sc, 0, b) in
    let u1 = iterate(tr_dec_wr_step, nd, (v << 16) | (o + nd - 1), sc) in
    o + nd + ((u0 + u1) & 0)
  );

/// Copy one byte of literal slice into output buffer.
effect(mmap) fn tr_wr_bytes_step(acc:int, i:int, cfg:int) -> int =
  let u = tr_sb(buf_u64(cfg, 0), buf_u64(cfg, 8) + i, tr_ub(buf_u64(cfg, 16), i)) in
  acc + (u & 0);

/// Copy string slice into output buffer and return updated offset.
effect(mmap) fn tr_wr_str(dst:int, off:int, src:int, len:int, sc:int) -> int =
  len <= 0 ? off : (
    let u0 = buf_set_u64(sc, 0, dst) + buf_set_u64(sc, 8, off) + buf_set_u64(sc, 16, src) in
    let u1 = iterate(tr_wr_bytes_step, len, 0, sc) in
    off + len + ((u0 + u1) & 0)
  );

/// Advance NUL-terminated string length scan by one byte.
effect(mmap) fn tr_cstr_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (tr_ub(p, i) == 0 ? i : (0 - 1));

/// Return byte length of NUL-terminated C string.
effect(mmap) fn tr_cstr_len(p:int) -> int =
  let r = iterate(tr_cstr_step, 256, 0 - 1, p) in
  r < 0 ? 256 : r;

/// Compare one byte in slice equality check.
effect(mmap) fn tr_eq_step(acc:int, i:int, cfg:int) -> int =
  acc == 0 ? 0 : (tr_ub(buf_u64(cfg, 0), i) == tr_ub(buf_u64(cfg, 8), i) ? 1 : 0);

/// Return 1 if bytes at offset match target slice.
effect(mmap) fn tr_eq_at(buf:int, off:int, pat:int, plen:int, sc:int) -> int =
  let u0 = buf_set_u64(sc, 0, buf + off) + buf_set_u64(sc, 8, pat) in
  iterate(tr_eq_step, plen, 1, sc) + (u0 & 0);

/// Check one position for substring match in buffer.
effect(mmap) fn tr_find_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    tr_eq_at(buf_u64(cfg, 0), i, buf_u64(cfg, 8), buf_u64(cfg, 16), buf_u64(cfg, 24)) == 1 ? i : (0 - 1)
  );

/// Find first index of needle in haystack or return -1.
effect(mmap) fn tr_find(buf:int, blen:int, pat:int, plen:int, sc:int) -> int =
  blen < plen ? (0 - 1) : (
    let u0 = buf_set_u64(sc, 0, buf) + buf_set_u64(sc, 8, pat) +
             buf_set_u64(sc, 16, plen) + buf_set_u64(sc, 24, sc + 64) in
    iterate(tr_find_step, blen - plen + 1, 0 - 1, sc) + (u0 & 0)
  );

/// Record byte index if current character matches target.
effect(mmap) fn tr_find_last_step(acc:int, i:int, cfg:int) -> int =
  tr_eq_at(buf_u64(cfg, 0), i, buf_u64(cfg, 8), buf_u64(cfg, 16), buf_u64(cfg, 24)) == 1 ? i : acc;

/// Find last index of byte value in slice or return -1.
effect(mmap) fn tr_find_last(buf:int, blen:int, pat:int, plen:int, sc:int) -> int =
  blen < plen ? (0 - 1) : (
    let u0 = buf_set_u64(sc, 0, buf) + buf_set_u64(sc, 8, pat) +
             buf_set_u64(sc, 16, plen) + buf_set_u64(sc, 24, sc + 64) in
    iterate(tr_find_last_step, blen - plen + 1, 0 - 1, sc) + (u0 & 0)
  );

/// Accumulate one decimal digit in unsigned integer parser.
effect(mmap) fn tr_parse_uint_step(acc:int, i:int, cfg:int) -> int =
  let done = acc & 1 in
  let val = acc >> 1 in
  done != 0 ? acc : (
    let off = buf_u64(cfg, 8) in
    let blen = buf_u64(cfg, 16) in
    off + i >= blen ? (val << 1) | 1 : (
      let ch = tr_ub(buf_u64(cfg, 0), off + i) in
      (ch >= 48 && ch <= 57) ? (((val * 10) + (ch - 48)) << 1) : ((val << 1) | 1)
    )
  );

/// Parse unsigned decimal integer at buffer offset.
effect(mmap) fn tr_parse_uint(buf:int, off:int, blen:int, sc:int) -> int =
  let u0 = buf_set_u64(sc, 0, buf) + buf_set_u64(sc, 8, off) + buf_set_u64(sc, 16, blen) in
  let r = iterate(tr_parse_uint_step, 12, 0, sc) in
  (r >> 1) + (u0 & 0);

/// Return 1 if buffer slice ends with given suffix.
effect(mmap) fn tr_ends_with(p:int, len:int, suf:int, slen:int, sc:int) -> int =
  len < slen ? 0 : tr_eq_at(p, len - slen, suf, slen, sc);

/// Write "tunnel" category token into buffer.
effect(mmap) fn tr_p_tun(b:int) -> int = (buf_set_u64(b,0,30510822458749997))*0+7;
/// Write "forward" keyword token into buffer.
effect(mmap) fn tr_p_fwd(b:int) -> int = (buf_set_u64(b,0,7237954716786714157))*0+8;
/// Write "egress" keyword token into buffer.
effect(mmap) fn tr_p_egr(b:int) -> int = (buf_set_u64(b,0,32496501869995309))*0+7;
/// Write "relay" keyword token into buffer.
effect(mmap) fn tr_p_rel(b:int) -> int = (buf_set_u64(b,0,133459337376301))*0+6;
/// Write ".service" unit suffix token into buffer.
effect(mmap) fn tr_p_svc(b:int) -> int = (buf_set_u64(b,0,7305798977971385134))*0+8;
/// Write "@" template unit token into buffer.
effect(mmap) fn tr_p_tpl(b:int) -> int = (buf_set_u64(b,0,7163386916009881152)+buf_set_byte(b, 8, 101))*0+9;
/// Write ".timer" unit suffix token into buffer.
effect(mmap) fn tr_p_tmr(b:int) -> int = (buf_set_u64(b,0,125779952890926))*0+6;
/// Write ".conf" drop-in suffix token into buffer.
effect(mmap) fn tr_p_cnf(b:int) -> int = (buf_set_u64(b,0,439939457838))*0+5;
/// Write systemd unit directory path token into buffer.
effect(mmap) fn tr_p_dir(b:int) -> int = (buf_set_u64(b,0,8320808433912931631)+buf_set_u64(b,8,8320808433929250164)+buf_set_u64(b,16,795698548))*0+20;
/// Write "Restart=" directive token into buffer.
effect(mmap) fn tr_p_rst(b:int) -> int = (buf_set_u64(b,0,6013557165337568594)+buf_set_u64(b,8,263929750900))*0+13;
/// Write "RuntimeMaxSec=" directive token into buffer.
effect(mmap) fn tr_p_rmx(b:int) -> int = (buf_set_u64(b,0,5581211601110000978)+buf_set_u64(b,8,6014945895513356385)+buf_set_byte(b, 16, 101)+buf_set_byte(b, 17, 99)+buf_set_byte(b, 18, 61))*0+19;
/// Write "StartLimitIntervalSec=" directive token into buffer.
effect(mmap) fn tr_p_sli(b:int) -> int = (buf_set_u64(b,0,7883916685707670611)+buf_set_u64(b,8,8534995794561430633)+buf_set_u64(b,16,67497111022689))*0+22;
/// Write "StartLimitBurst=" directive token into buffer.
effect(mmap) fn tr_p_slb(b:int) -> int = (buf_set_u64(b,0,7883916685707670611)+buf_set_u64(b,8,4428291269042795625))*0+16;
/// Write "TimeoutStartSec=" directive token into buffer.
effect(mmap) fn tr_p_ts(b:int) -> int = (buf_set_u64(b,0,6013560523749943636)+buf_set_u64(b,8,4423490668118303092))*0+16;
/// Write "TimeoutStopSec=" directive token into buffer.
effect(mmap) fn tr_p_tp(b:int) -> int = (buf_set_u64(b,0,6013560523749943636)+buf_set_u64(b,8,17279260422074228))*0+15;
/// Write "infinity" value token into buffer.
effect(mmap) fn tr_p_inf(b:int) -> int = (buf_set_u64(b,0,8751735898823356009))*0+8;
/// Write "ssh" command token into buffer.
effect(mmap) fn tr_p_ssh(b:int) -> int = (buf_set_u64(b,0,7955998172649846063)+buf_set_u64(b,8,1752396591))*0+12;
/// Write "ConnectTimeout" option token into buffer.
effect(mmap) fn tr_p_ct(b:int) -> int = (buf_set_u64(b,0,6085598283779960643)+buf_set_u64(b,8,17298021308263785))*0+15;
/// Write "ServerAliveInterval" option token into buffer.
effect(mmap) fn tr_p_sai(b:int) -> int = (buf_set_u64(b,0,7800641809686881619)+buf_set_u64(b,8,8243122709998171753)+buf_set_u64(b,16,1030513014))*0+20;
/// Write "ServerAliveCountMax" option token into buffer.
effect(mmap) fn tr_p_sac(b:int) -> int = (buf_set_u64(b,0,7800641809686881619)+buf_set_u64(b,8,8389772276570355305)+buf_set_u64(b,16,1031299405))*0+20;
/// Write "TCPKeepAlive" option token into buffer.
effect(mmap) fn tr_p_tka(b:int) -> int = (buf_set_u64(b,0,4715380295586562900)+buf_set_u64(b,8,8315185591611713900))*0+16;
/// Write "ExitOnForwardFailure" option token into buffer.
effect(mmap) fn tr_p_eof(b:int) -> int = (buf_set_u64(b,0,8018217474114287685)+buf_set_u64(b,8,7593427843953031026)+buf_set_u64(b,16,8315185591611454828))*0+24;
/// Write "oneshot" unit type token into buffer.
effect(mmap) fn tr_p_one(b:int) -> int = (buf_set_u64(b,0,7308901554754451796)+buf_set_u64(b,8,1953458291))*0+12;
/// Write selftest pass case 1 label into buffer.
effect(mmap) fn tr_p_ok1(b:int) -> int = (buf_set_u64(b,0,7883916685707670611)+buf_set_u64(b,8,8534995794561430633)+buf_set_u64(b,16,3474031659673939041)+buf_set_u64(b,24,5509154007069952560)+buf_set_u64(b,32,8318840389988085097)+buf_set_u64(b,40,8315142490721172852)+buf_set_u64(b,48,8099007406680465780)+buf_set_u64(b,56,8391161933754350963)+buf_set_u64(b,64,7297089655553684065)+buf_set_u64(b,72,3692216556356985196)+buf_set_u64(b,80,7308613579965673520)+buf_set_u64(b,88,8390876207988897135)+buf_set_u64(b,96,752998559332394323)+buf_set_u64(b,104,6013560523749943636)+buf_set_u64(b,112,3548101368280543092)+buf_set_u64(b,120,6008757895071167280)+buf_set_u64(b,128,8319607827630023028)+buf_set_u64(b,136,8319045087944388466)+buf_set_u64(b,144,7957652873170198632)+buf_set_u64(b,152,7308613581743023470)+buf_set_u64(b,160,3251651919004071279)+buf_set_u64(b,168,8243124926669856879)+buf_set_u64(b,176,8389723855964957761)+buf_set_u64(b,184,3832912293569917541)+buf_set_u64(b,192,8534995651521359136)+buf_set_u64(b,200,4856417968348820069)+buf_set_u64(b,208,4429397218812654959)+buf_set_u64(b,216,5783558844754763827)+buf_set_u64(b,224,8532469997344482635)+buf_set_u64(b,232,8011094992157752677)+buf_set_u64(b,240,5075081191497418016)+buf_set_u64(b,248,7009400312473023087)+buf_set_u64(b,256,7311942975934000233)+buf_set_u64(b,264,7512132200413929587)+buf_set_byte(b, 272, 10))*0+273;
/// Write selftest fail case 1 label into buffer.
effect(mmap) fn tr_p_bd1(b:int) -> int = (buf_set_u64(b,0,7883916685707670611)+buf_set_u64(b,8,8534995794561430633)+buf_set_u64(b,16,734154236372413537)+buf_set_u64(b,24,6013557165337568594)+buf_set_u64(b,32,5911590501365081460)+buf_set_u64(b,40,7011388229495845733)+buf_set_u64(b,48,7301312880235070584)+buf_set_u64(b,56,7597125510080576867)+buf_set_u64(b,64,8026942210006743412)+buf_set_u64(b,72,6013557165335475317)+buf_set_u64(b,80,7956002841124758373)+buf_set_u64(b,88,7308613579966084201)+buf_set_u64(b,96,6012428047946642799)+buf_set_u64(b,104,7956002841124758373)+buf_set_u64(b,112,7162263020326450281)+buf_set_u64(b,120,8444035396687459411)+buf_set_u64(b,128,8299974037165011571)+buf_set_u64(b,136,4644459640172603507)+buf_set_byte(b, 144, 104)+buf_set_byte(b, 145, 10))*0+146;
/// Write selftest pass case 2 label into buffer.
effect(mmap) fn tr_p_ok2(b:int) -> int = (buf_set_u64(b,0,7883916685707670611)+buf_set_u64(b,8,8534995794561430633)+buf_set_u64(b,16,3474031659673939041)+buf_set_u64(b,24,5509154007069952560)+buf_set_u64(b,32,8318840389988085097)+buf_set_u64(b,40,8315142490721172852)+buf_set_u64(b,48,8099007406680465780)+buf_set_u64(b,56,8391161933754350963)+buf_set_u64(b,64,7297089655553684065)+buf_set_u64(b,72,3548101368281129324)+buf_set_u64(b,80,7308613579965673522)+buf_set_u64(b,88,8390876207988897135)+buf_set_u64(b,96,752998559332394323)+buf_set_u64(b,104,6013560523749943636)+buf_set_u64(b,112,3548101368280543092)+buf_set_u64(b,120,6008757895071167285)+buf_set_u64(b,128,8319607827630023028)+buf_set_u64(b,136,7507340502752243570)+buf_set_u64(b,144,2948307939913825))*0+151;
/// Write selftest fail case 3 label into buffer.
effect(mmap) fn tr_p_bd3(b:int) -> int = (buf_set_u64(b,0,7308901554754451796)+buf_set_u64(b,8,7883925026568628339)+buf_set_u64(b,16,8241996694849679205)+buf_set_u64(b,24,7380952551688328052)+buf_set_u64(b,32,11516760387177))*0+38;
/// Write selftest pass case 3 label into buffer.
effect(mmap) fn tr_p_ok3(b:int) -> int = (buf_set_u64(b,0,7308901554754451796)+buf_set_u64(b,8,7883925026568628339)+buf_set_u64(b,16,8241996694849679205)+buf_set_u64(b,24,3472892402386424692)+buf_set_byte(b, 32, 115)+buf_set_byte(b, 33, 10))*0+34;
/// Write audit report header line into buffer.
effect(mmap) fn tr_p_hdr(b:int) -> int = (buf_set_u64(b,0,5639994700347950418)+buf_set_u64(b,8,6073460705445496131)+buf_set_u64(b,16,8317134136820462624)+buf_set_byte(b, 24, 61))*0+25;
/// Write tunnel gap counter label into buffer.
effect(mmap) fn tr_p_tg(b:int) -> int = (buf_set_u64(b,0,6875982256061903904)+buf_set_u64(b,8,263929749863))*0+13;
/// Write tunnel match counter label into buffer.
effect(mmap) fn tr_p_tm(b:int) -> int = (buf_set_u64(b,0,4428008638588220448))*0+8;
/// Write oneshot gap counter label into buffer.
effect(mmap) fn tr_p_og(b:int) -> int = (buf_set_u64(b,0,8390039475646787360)+buf_set_u64(b,8,67566015965023))*0+14;
/// Write total units counter label into buffer.
effect(mmap) fn tr_p_tot(b:int) -> int = (buf_set_u64(b,0,7448791474515178528)+buf_set_u64(b,8,1030975585))*0+12;
/// Write audit status summary label into buffer.
effect(mmap) fn tr_p_st(b:int) -> int = (buf_set_u64(b,0,8315180270263563040)+buf_set_u64(b,8,8391085952108805492)+buf_set_u64(b,16,263930082401))*0+21;
/// Legacy unused status label writer retained for parity.
effect(mmap) fn tr_p_st_old_unused(b:int) -> int = (buf_set_u64(b,0,8315180270263563040)+buf_set_u64(b,8,8391085939223706996)+buf_set_u64(b,16,263930082401))*0+21;
/// Write "OK" result token into buffer.
effect(mmap) fn tr_p_ok(b:int) -> int = (buf_set_u64(b,0,44347638096))*0+5;
/// Write "GAP" result token into buffer.
effect(mmap) fn tr_p_gp(b:int) -> int = (buf_set_u64(b,0,44347441479))*0+5;

/// Return 1 if systemd unit name matches tunnel/forward/relay pattern.
effect(mmap) fn tr_is_tunnel_name(p:int, len:int, pat:int, sc:int) -> int =
  tr_find(p, len, pat, tr_p_tpl(pat), sc) >= 0 ? 0 : (
    tr_ends_with(p, len, pat, tr_p_svc(pat), sc) == 0 ? 0 : (
      let h1 = tr_find(p, len, pat, tr_p_tun(pat), sc) >= 0 ? 1 : 0 in
      let h2 = tr_find(p, len, pat, tr_p_fwd(pat), sc) >= 0 ? 1 : 0 in
      let h3 = tr_find(p, len, pat, tr_p_egr(pat), sc) >= 0 ? 1 : 0 in
      let h4 = tr_find(p, len, pat, tr_p_rel(pat), sc) >= 0 ? 1 : 0 in
      (h1 + h2 + h3 + h4) > 0 ? 1 : 0
    )
  );

/// Verify integer value at offset is at least 5.
effect(mmap) fn tr_check_steps_ge5(buf:int, blen:int, pat:int, sc:int) -> int =
  let kl = tr_p_rst(pat) in
  let idx = tr_find_last(buf, blen, pat, kl, sc) in
  idx < 0 ? 0 : (tr_parse_uint(buf, idx + kl, blen, sc) >= 5 ? 1 : 0);

/// Verify systemd duration directive is finite and non-infinity.
effect(mmap) fn tr_check_finite_at(buf:int, blen:int, idx:int, klen:int, pat:int, sc:int) -> int =
  idx < 0 ? 0 : (
    let voff = idx + klen in
    voff >= blen ? 0 : (
      let il = tr_p_inf(pat) in
      (voff + il <= blen && tr_eq_at(buf, voff, pat, il, sc) == 1) ? 0 : 1
    )
  );

/// Verify systemd numeric directive is strictly non-zero.
effect(mmap) fn tr_check_nonzero_at(buf:int, blen:int, idx:int, klen:int, sc:int) -> int =
  idx < 0 ? 0 : (tr_parse_uint(buf, idx + klen, blen, sc) > 0 ? 1 : 0);

/// Evaluate resilience directives on a persistent tunnel service unit.
effect(mmap) fn tr_eval_tunnel(buf:int, blen:int, pat:int, sc:int) -> int =
  tr_find(buf, blen, pat, tr_p_one(pat), sc) >= 0 ? 0 : (
  let g0 = tr_check_steps_ge5(buf, blen, pat, sc) == 1 ? 0 : 1 in
  let kl1 = tr_p_rmx(pat) in
  let g1 = tr_check_finite_at(buf, blen, tr_find_last(buf, blen, pat, kl1, sc), kl1, pat, sc) == 1 ? 0 : 2 in
  let kl2 = tr_p_sli(pat) in
  let g2 = tr_check_nonzero_at(buf, blen, tr_find_last(buf, blen, pat, kl2, sc), kl2, sc) == 1 ? 0 : 4 in
  let kl3 = tr_p_slb(pat) in
  let g3 = tr_check_nonzero_at(buf, blen, tr_find_last(buf, blen, pat, kl3, sc), kl3, sc) == 1 ? 0 : 8 in
  let kl4 = tr_p_ts(pat) in
  let g4 = tr_check_finite_at(buf, blen, tr_find_last(buf, blen, pat, kl4, sc), kl4, pat, sc) == 1 ? 0 : 16 in
  let kl5 = tr_p_tp(pat) in
  let g5 = tr_check_finite_at(buf, blen, tr_find_last(buf, blen, pat, kl5, sc), kl5, pat, sc) == 1 ? 0 : 32 in
  let has_ssh = tr_find(buf, blen, pat, tr_p_ssh(pat), sc) >= 0 ? 1 : 0 in
  let gs = has_ssh == 0 ? 0 : (
    (tr_find(buf, blen, pat, tr_p_ct(pat), sc) >= 0 ? 0 : 64) |
    (tr_find(buf, blen, pat, tr_p_sai(pat), sc) >= 0 ? 0 : 128) |
    (tr_find(buf, blen, pat, tr_p_sac(pat), sc) >= 0 ? 0 : 256) |
    (tr_find(buf, blen, pat, tr_p_tka(pat), sc) >= 0 ? 0 : 512) |
    (tr_find(buf, blen, pat, tr_p_eof(pat), sc) >= 0 ? 0 : 1024)
  ) in
  g0 | g1 | g2 | g3 | g4 | g5 | gs);

/// Evaluate timeout resilience directives on a oneshot service unit.
effect(mmap) fn tr_eval_oneshot(buf:int, blen:int, pat:int, sc:int) -> int =
  tr_find(buf, blen, pat, tr_p_one(pat), sc) < 0 ? 0 : (
    let kl = tr_p_ts(pat) in
    tr_check_finite_at(buf, blen, tr_find_last(buf, blen, pat, kl, sc), kl, pat, sc) == 1 ? 0 : 1
  );

/// Read file contents read-only and append to scratch buffer.
effect(mmap, fs_ro, openat, read, close) fn tr_read_append(path:int, dst:int, off:int, max_len:int) -> int =
  off >= max_len ? off : (
    let fd = sys_openat(0 - 100, path, 131072, 0) in
    fd < 0 ? off : (
      let n = sys_read(fd, dst + off, max_len - off) in
      let cl = sys_close(fd) in
      let added = n > 0 ? n : 0 in
      let sep = (added > 0 && off + added < max_len) ? 1 : 0 in
      let u0 = sep == 1 ? buf_set_byte(dst, off + added, 10) : 0 in
      off + added + sep + ((cl + u0) & 0)
    )
  );

/// Scan one drop-in .conf file for effective systemd overrides.
effect(mmap, fs_ro, openat, read, close) fn tr_dropin_step(acc:int, i:int, cfg:int) -> int =
  let dpos = buf_u64(cfg, 0) in
  let dn = buf_u64(cfg, 8) in
  dpos >= dn ? acc : (
    let dbuf = buf_u64(cfg, 16) in
    let reclen = tr_u16(dbuf, dpos + 16) in
    let u0 = buf_set_u64(cfg, 0, reclen > 0 ? dpos + reclen : dn) in
    let np = dbuf + dpos + 19 in
    let nlen = tr_cstr_len(np) in
    let pat = buf_u64(cfg, 56) in
    let sc = buf_u64(cfg, 64) in
    let is_conf = tr_ends_with(np, nlen, pat, tr_p_cnf(pat), sc) in
    let nacc = is_conf == 0 ? acc : (
      let pbuf = buf_u64(cfg, 48) in
      let p1 = tr_wr_str(pbuf, 0, buf_u64(cfg, 24), buf_u64(cfg, 32), sc) in
      let u1 = buf_set_byte(pbuf, p1, 47) in
      let p2 = tr_wr_str(pbuf, p1 + 1, np, nlen, sc) in
      let u2 = buf_set_byte(pbuf, p2, 0) in
      tr_read_append(pbuf, buf_u64(cfg, 40), acc, 32000) + ((u1 + u2) & 0)
    ) in
    nacc + ((i + u0) & 0)
  );


// Read CLI argv[1] into dst (returns length, 0 if absent). Ensures trailing '/'.
/// Parse one CLI option argument for tunnel resilience audit.
effect(mmap) fn tr_arg_step(acc:int, i:int, dst:int) -> int =
  let done = acc & 1 in
  let n = acc >> 1 in
  done != 0 ? acc : (
    let c = cli_argv_byte(1, i) in
    c <= 0 ? ((n << 1) | 1) : (
      let u = tr_sb(dst, n, c) in
      (((n + 1) << 1) | (u & 0))
    )
  );

/// Load directory entries for systemd unit scanning.
effect(mmap) fn tr_load_dir(dst:int) -> int =
  cli_argc() < 2 ? tr_p_dir(dst) : (
    let r = iterate(tr_arg_step, 200, 0, dst) in
    let n = r >> 1 in
    n <= 0 ? tr_p_dir(dst) : (
      tr_ub(dst, n - 1) == 47 ? n : (let u = buf_set_byte(dst, n, 47) in n + 1 + (u & 0))
    )
  );

// "GAP [tunnel] " (13 B), "GAP [oneshot] " (14 B), " mask=" (6 B)
/// Write tunnel gap detail prefix into buffer.
effect(mmap) fn tr_p_gtun(b:int) -> int = (buf_set_u64(b,0,7959395851180196167)+buf_set_u64(b,8,139006338414))*0+13;
/// Write oneshot gap detail prefix into buffer.
effect(mmap) fn tr_p_gone(b:int) -> int = (buf_set_u64(b,0,7308901682443731271)+buf_set_u64(b,8,35585757505651))*0+14;
/// Write resilience bitmask label into buffer.
effect(mmap) fn tr_p_msk(b:int) -> int = (buf_set_u64(b,0,67531706559776))*0+6;

/// Emit formatted resilience gap report line for unit.
effect(fs_rw, mmap) fn tr_emit_gap(out:int, pat:int, sc:int, is_one:int, name_ptr:int, name_len:int, mask:int) -> int =
  let o1 = is_one == 0 ? tr_p_gtun(out) : tr_p_gone(out) in
  let o2 = tr_wr_str(out, o1, name_ptr, name_len, sc) in
  let o3 = tr_wr_str(out, o2, pat, tr_p_msk(pat), sc) in
  let o4 = tr_wr_dec(out, o3, mask, sc) in
  let u0 = buf_set_byte(out, o4, 10) in
  let w = sys_write(1, out, o4 + 1) in
  (u0 + w) & 0;


// Lexicographic compare of two byte slices: returns 1 if A < B, 0 otherwise.
/// Compare one byte in lexicographic unit name ordering.
effect(mmap) fn tr_lt_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let ap = buf_u64(cfg, 0) in
    let al = buf_u64(cfg, 8) in
    let bp = buf_u64(cfg, 16) in
    let bl = buf_u64(cfg, 24) in
    (i >= al && i >= bl) ? 0 : (
      i >= al ? 1 : (
        i >= bl ? 2 : (
          let ca = tr_ub(ap, i) in
          let cb = tr_ub(bp, i) in
          ca < cb ? 1 : (ca > cb ? 2 : 0)
        )
      )
    )
  );

/// Return 1 if unit name A precedes unit name B lexicographically.
effect(mmap) fn tr_name_lt(ap:int, al:int, bp:int, bl:int, sc:int) -> int =
  let u0 = buf_set_u64(sc, 0, ap) + buf_set_u64(sc, 8, al) +
           buf_set_u64(sc, 16, bp) + buf_set_u64(sc, 24, bl) in
  let mlen = al > bl ? al : bl in
  let r = iterate(tr_lt_step, mlen + 1, 0, sc) in
  (r == 1 ? 1 : 0) + (u0 & 0);

// Collect *.conf dirent (ptr, len) pairs into arr (16 B per slot)
/// Collect one candidate unit entry during directory scan.
effect(mmap) fn tr_collect_step(acc:int, i:int, cfg:int) -> int =
  let dpos = buf_u64(cfg, 0) in
  let dn = buf_u64(cfg, 8) in
  (dpos >= dn || acc >= 64) ? acc : (
    let dbuf = buf_u64(cfg, 16) in
    let arr = buf_u64(cfg, 24) in
    let pat = buf_u64(cfg, 32) in
    let sc = buf_u64(cfg, 40) in
    let reclen = tr_u16(dbuf, dpos + 16) in
    let u0 = buf_set_u64(cfg, 0, reclen > 0 ? dpos + reclen : dn) in
    let np = dbuf + dpos + 19 in
    let nlen = tr_cstr_len(np) in
    let is_conf = tr_ends_with(np, nlen, pat, tr_p_cnf(pat), sc) in
    is_conf == 0 ? (acc + ((i + u0) & 0)) : (
      let u1 = buf_set_u64(arr, acc * 16, np) + buf_set_u64(arr, acc * 16 + 8, nlen) in
      acc + 1 + ((i + u0 + u1) & 0)
    )
  );

// Bubble-sort pass: swaps adjacent (ptr,len) pairs if arr[j] > arr[j+1]
/// Inner insertion-sort pass ordering collected unit names.
effect(mmap) fn tr_sort_inner(acc:int, j:int, scfg:int) -> int =
  let cnt = buf_u64(scfg, 0) in
  j + 1 >= cnt ? acc : (
    let arr = buf_u64(scfg, 8) in
    let sc = buf_u64(scfg, 16) in
    let p0 = buf_u64(arr, j * 16) in
    let l0 = buf_u64(arr, j * 16 + 8) in
    let p1 = buf_u64(arr, (j + 1) * 16) in
    let l1 = buf_u64(arr, (j + 1) * 16 + 8) in
    tr_name_lt(p1, l1, p0, l0, sc) == 0 ? acc : (
      let u = buf_set_u64(arr, j * 16, p1) + buf_set_u64(arr, j * 16 + 8, l1) +
              buf_set_u64(arr, (j + 1) * 16, p0) + buf_set_u64(arr, (j + 1) * 16 + 8, l0) in
      acc + (u & 0)
    )
  );

/// Outer loop step sorting collected unit names deterministically.
effect(mmap) fn tr_sort_outer(acc:int, i:int, scfg:int) -> int =
  let cnt = buf_u64(scfg, 0) in
  i >= cnt ? acc : (iterate(tr_sort_inner, cnt, 0, scfg) + acc);

/// Append one sorted unit record to output table.
effect(mmap, fs_ro, openat, read, close) fn tr_append_sorted_step(acc:int, i:int, rcfg:int) -> int =
  let cnt = buf_u64(rcfg, 0) in
  i >= cnt ? acc : (
    let arr = buf_u64(rcfg, 8) in
    let np = buf_u64(arr, i * 16) in
    let nlen = buf_u64(arr, i * 16 + 8) in
    let ddir = buf_u64(rcfg, 16) in
    let dlen = buf_u64(rcfg, 24) in
    let fbuf = buf_u64(rcfg, 32) in
    let pbuf = buf_u64(rcfg, 40) in
    let sc = buf_u64(rcfg, 48) in
    let p1 = tr_wr_str(pbuf, 0, ddir, dlen, sc) in
    let u1 = buf_set_byte(pbuf, p1, 47) in
    let p2 = tr_wr_str(pbuf, p1 + 1, np, nlen, sc) in
    let u2 = buf_set_byte(pbuf, p2, 0) in
    tr_read_append(pbuf, fbuf, acc, 32000) + ((u1 + u2) & 0)
  );

/// Load effective unit content merged with drop-in overrides.
effect(mmap, fs_ro, openat, read, close, getdents64) fn tr_load_effective(name_ptr:int, name_len:int, fbuf:int, pbuf:int, ddir:int, dbuf:int, pat:int, sc:int, bdir:int, blen:int) -> int =
  let p0 = tr_wr_str(pbuf, 0, bdir, blen, sc) in
  let p2 = tr_wr_str(pbuf, p0, name_ptr, name_len, sc) in
  let u0 = buf_set_byte(pbuf, p2, 0) in
  let l0 = tr_read_append(pbuf, fbuf, 0, 32000) in
  l0 == 0 ? (u0 & 0) : (
    let d1 = tr_wr_str(ddir, 0, pbuf, p2, sc) in
    let u1 = buf_set_byte(ddir, d1, 46) + buf_set_byte(ddir, d1 + 1, 100) + buf_set_byte(ddir, d1 + 2, 0) in
    let dfd = sys_openat(0 - 100, ddir, 196608, 0) in
    dfd < 0 ? (l0 + (u1 & 0)) : (
      let dn = sys_getdents64(dfd, dbuf, 65536) in
      let cl = sys_close(dfd) in
      dn <= 0 ? (l0 + (cl & 0)) : (
        let arr = sc + 1024 in
        let cfg = sc + 256 in
        let u2 = buf_set_u64(cfg, 0, 0) + buf_set_u64(cfg, 8, dn) +
                 buf_set_u64(cfg, 16, dbuf) + buf_set_u64(cfg, 24, arr) +
                 buf_set_u64(cfg, 32, pat) + buf_set_u64(cfg, 40, sc) in
        let cnt = iterate(tr_collect_step, 128, 0, cfg) in
        let scfg = sc + 384 in
        let u3 = buf_set_u64(scfg, 0, cnt) + buf_set_u64(scfg, 8, arr) + buf_set_u64(scfg, 16, sc) in
        let u4 = cnt > 1 ? iterate(tr_sort_outer, cnt, 0, scfg) : 0 in
        let rcfg = sc + 448 in
        let u5 = buf_set_u64(rcfg, 0, cnt) + buf_set_u64(rcfg, 8, arr) +
                 buf_set_u64(rcfg, 16, ddir) + buf_set_u64(rcfg, 24, d1 + 2) +
                 buf_set_u64(rcfg, 32, fbuf) + buf_set_u64(rcfg, 40, pbuf) +
                 buf_set_u64(rcfg, 48, sc) in
        iterate(tr_append_sorted_step, 64, l0, rcfg) + ((u2 + u3 + u4 + u5) & 0)
      )
    )
  );

/// Audit one systemd unit for tunnel/oneshot resilience gaps.
effect(fs_rw, mmap) fn tr_scan_step(acc:int, i:int, cfg:int) -> int =
  let dpos = buf_u64(cfg, 0) in
  let dn = buf_u64(cfg, 8) in
  dpos >= dn ? acc : (
    let dbuf = buf_u64(cfg, 16) in
    let reclen = tr_u16(dbuf, dpos + 16) in
    let u0 = buf_set_u64(cfg, 0, reclen > 0 ? dpos + reclen : dn) in
    let np = dbuf + dpos + 19 in
    let nlen = tr_cstr_len(np) in
    let ddir = buf_u64(cfg, 24) in
    let drop_dbuf = buf_u64(cfg, 32) in
    let fbuf = buf_u64(cfg, 40) in
    let pbuf = buf_u64(cfg, 48) in
    let pat = buf_u64(cfg, 56) in
    let sc = buf_u64(cfg, 64) in
    let st = buf_u64(cfg, 72) in
    let bdir = st + 256 in
    let bdl = buf_u64(st, 32) in
    let obuf = buf_u64(st, 40) in
    let u_tun = tr_is_tunnel_name(np, nlen, pat, sc) == 0 ? 0 : (
      let blen = tr_load_effective(np, nlen, fbuf, pbuf, ddir, drop_dbuf, pat, sc, bdir, bdl) in
      (blen <= 0 || tr_find(fbuf, blen, pat, tr_p_one(pat), sc) >= 0) ? 0 : (
        let c0 = buf_set_u64(st, 0, buf_u64(st, 0) + 1) in
        let msk = tr_eval_tunnel(fbuf, blen, pat, sc) in
        let c1 = msk != 0 ? (buf_set_u64(st, 8, buf_u64(st, 8) + 1) + tr_emit_gap(obuf, pat, sc, 0, np, nlen, msk)) : 0 in
        (c0 + c1) & 0
      )
    ) in
    let u_tmr = (tr_ends_with(np, nlen, pat, tr_p_tmr(pat), sc) == 1 && nlen > 6) ? (
      let sbuf = st + 64 in
      let s1 = tr_wr_str(sbuf, 0, np, nlen - 6, sc) in
      let s2 = tr_wr_str(sbuf, s1, pat, tr_p_svc(pat), sc) in
      let blen = tr_load_effective(sbuf, s2, fbuf, pbuf, ddir, drop_dbuf, pat, sc, bdir, bdl) in
      blen <= 0 ? 0 : (
        let c0 = buf_set_u64(st, 16, buf_u64(st, 16) + 1) in
        let g = tr_eval_oneshot(fbuf, blen, pat, sc) in
        let c1 = g != 0 ? (buf_set_u64(st, 24, buf_u64(st, 24) + 1) + tr_emit_gap(obuf, pat, sc, 1, sbuf, s2, g)) : 0 in
        (c0 + c1) & 0
      )
    ) : 0 in
    acc + ((i + u0 + u_tun + u_tmr) & 0)
  );

/// Execute built-in self-test suite for resilience evaluators.
effect(mmap) fn tr_run_selftest(fbuf:int, pat:int, sc:int) -> int =
  let r1 = tr_eval_tunnel(fbuf, tr_p_ok1(fbuf), pat, sc) in
  let r2 = tr_eval_tunnel(fbuf, tr_p_bd1(fbuf), pat, sc) in
  let r3 = tr_eval_tunnel(fbuf, tr_p_ok2(fbuf), pat, sc) in
  let r4 = tr_eval_oneshot(fbuf, tr_p_bd3(fbuf), pat, sc) in
  let r5 = tr_eval_oneshot(fbuf, tr_p_ok3(fbuf), pat, sc) in
  // Negative & positive lex-override order tests: 90-old (infinity) vs 99-canon (120s)
  let la1 = tr_p_bd3(fbuf) in
  let la2 = tr_p_ok3(fbuf + la1) in
  let r6 = tr_eval_oneshot(fbuf, la1 + la2, pat, sc) in
  let lb1 = tr_p_ok3(fbuf) in
  let lb2 = tr_p_bd3(fbuf + lb1) in
  let r7 = tr_eval_oneshot(fbuf, lb1 + lb2, pat, sc) in
  let lp1 = tr_p_rmx(pat) in
  let lp2 = tr_p_rst(pat + 32) in
  let lt_ok = (tr_name_lt(pat + 32, lp2, pat, lp1, sc) == 0 && tr_name_lt(pat, lp1, pat + 32, lp2, sc) == 1) ? 1 : 0 in
  // Oneshot units must not be flagged as daemon tunnels (e.g. wg-cluster-relay-probe, crm-notification-egress-firewall)
  let r8 = tr_eval_tunnel(fbuf, tr_p_bd3(fbuf), pat, sc) in
  (r1 == 0 && r2 == 2047 && r3 == 0 && r4 == 1 && r5 == 0 && r6 == 0 && r7 == 1 && lt_ok == 1 && r8 == 0) ? 1 : 0;


// === Pure-GS zero-libc --cleanup-logs mode ===

/// Return 1 if CLI arg matches given flag string.
effect(mmap) fn cl_eq_flag(p:int) -> int =
  p == 0 ? 0 : (
    buf_u64(p, 0) == 8461807838113770797 &&
    (buf_u64(p, 8) & 281474976710655) == 126888088186224 &&
    tr_ub(p, 14) == 0 ? 1 : 0
  );

/// Return 1 if CLI arg matches "--dry-run".
effect(mmap) fn cl_eq_dry(p:int) -> int =
  p == 0 ? 0 : (
    buf_u64(p, 0) == 8462876649416043821 &&
    tr_ub(p, 8) == 110 && tr_ub(p, 9) == 0 ? 1 : 0
  );

/// Return 1 if CLI arg matches "--check".
effect(mmap) fn cl_eq_chk(p:int) -> int =
  p == 0 ? 0 : (
    buf_u64(p, 0) == 8461807838113770797 &&
    buf_u64(p, 8) == 7146495071795031408 &&
    buf_u64(p, 16) == 8386107321518089576 &&
    tr_ub(p, 24) == 104 && tr_ub(p, 25) == 0 ? 1 : 0
  );

/// Advance string length scan by one byte in log cleaner.
effect(mmap) fn cl_slen_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (tr_ub(p, i) == 0 ? i : (0 - 1));

/// Return byte length of NUL-terminated log cleaner string.
effect(mmap) fn cl_slen(p:int) -> int =
  p == 0 ? 0 : (let r = iterate(cl_slen_step, 4000, 0 - 1, p) in r < 0 ? 4001 : r);

/// Copy one byte in log cleaner string copy.
effect(mmap) fn cl_cp_step(c:int, i:int, n:int) -> int =
  i >= n ? c : c + (tr_sb(buf_u64(c, 0), i, tr_ub(buf_u64(c, 8), i)) & 0);

/// Copy NUL-terminated string in log cleaner buffer.
effect(mmap) fn cl_cp(d:int, s:int, n:int, c:int) -> int =
  buf_set_byte(d, n, 0) + (iterate(cl_cp_step, n, c + ((buf_set_u64(c, 0, d) + buf_set_u64(c, 8, s)) & 0), n) & 0);

/// Return 1 if byte is ASCII decimal digit.
effect(mmap) fn cl_isdigit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Match one digit/character in cleanup log identifier.
effect(mmap) fn cl_rmid_step(acc:int, i:int, p:int) -> int =
  acc != 0 ? 1 : (tr_ub(p, i) == 46 && cl_isdigit(tr_ub(p, i + 1)) == 1 && tr_ub(p, i + 2) == 46 ? 1 : 0);

// Matches *.gz OR *.[0-9] OR *.[0-9].* (exact server-cleanup-logs.sh contract).
/// Return 1 if directory entry matches target cleanup log pattern.
effect(mmap) fn cl_match_name(p:int, n:int) -> int =
  (n >= 3 && tr_ub(p, n - 3) == 46 && tr_ub(p, n - 2) == 103 && tr_ub(p, n - 1) == 122) ||
  (n >= 2 && tr_ub(p, n - 2) == 46 && cl_isdigit(tr_ub(p, n - 1)) == 1) ||
  (n >= 4 && iterate(cl_rmid_step, n - 3, 0, p) == 1) ? 1 : 0;

/// Return 1 if directory entry name is "." or "..".
effect(mmap) fn cl_is_dot(p:int) -> int =
  let c0 = tr_ub(p, 0) in let c1 = tr_ub(p, 1) in let c2 = tr_ub(p, 2) in
  (c0 == 46 && c1 == 0) || (c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0;

/// Return 1 if stat mode indicates a directory.
effect(mmap) fn cl_s_is_dir(st:int) -> int = ((buf_u64(st, 24) & 65535) & 61440) == 16384 ? 1 : 0;
/// Return 1 if stat mode indicates a regular file.
effect(mmap) fn cl_s_is_reg(st:int) -> int = ((buf_u64(st, 24) & 65535) & 61440) == 32768 ? 1 : 0;


/// Parse one option token in cleanup-logs mode.
effect(mmap) fn cl_parse_step(cl:int, _k:int, _u:int) -> int =
  let i = buf_u64(cl, 80) in (buf_u64(cl, 72) != 0 || i >= buf_u64(cl, 88)) ? cl : (
    let a = cli_argv_ptr(i) in
    cl_eq_dry(a) == 1 ? cl + ((buf_set_u64(cl, 0, 1) + buf_set_u64(cl, 80, i + 1)) & 0) : (
      cl_eq_chk(a) == 1 ? (
        i + 1 >= buf_u64(cl, 88) ? cl + (buf_set_u64(cl, 72, 64) & 0) : (
          let p = cli_argv_ptr(i + 1) in let pl = cl_slen(p) in
          pl <= 0 || pl >= 4000 ? cl + (buf_set_u64(cl, 72, 64) & 0) :
          cl + ((buf_set_u64(cl, 8, 1) + buf_set_u64(cl, 16, p) + buf_set_u64(cl, 80, i + 2)) & 0)
        )
      ) : cl + (buf_set_u64(cl, 72, 64) & 0)
    )
  );

/// Inspect one getdents64 entry during cleanup-logs scan.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64) fn cl_dirent_step(cl:int, _k:int, _u:int) -> int =
  let dpos = buf_u64(cl, 120) in let dnb = buf_u64(cl, 112) in dpos >= dnb ? cl : (
    let dbuf = cl + 16384 in let reclen = tr_u16(dbuf, dpos + 16) in
    reclen < 20 || dpos + reclen > dnb ? cl + (buf_set_u64(cl, 120, dnb) & 0) : (
      let _nx = buf_set_u64(cl, 120, dpos + reclen) in let np = dbuf + dpos + 19 in
      cl_is_dot(np) == 1 ? cl + (_nx & 0) : (
        let nl = cl_slen(np) in let dl = buf_u64(cl, 96) in let cd = cl + 4096 in let ch = cl + 8192 in
        let sl = (dl > 0 && tr_ub(cd, dl - 1) == 47) ? 0 : 1 in let pl = dl + sl + nl in
        nl <= 0 || pl >= 4090 ? cl + (_nx & 0) : (
          let _j = cl_cp(ch, cd, dl, cl + 1280) + (sl == 1 ? buf_set_byte(ch, dl, 47) : 0) + cl_cp(ch + dl + sl, np, nl, cl + 1280) in
          let sb = cl + 512 in sys_lstat(ch + (_j & 0), sb) < 0 ? cl + (_nx & 0) : (
            cl_s_is_dir(sb) == 1 ? (
              let t = buf_u64(cl, 48) in t >= 128 ? cl + (_nx & 0) :
              cl + ((_nx + cl_cp(cl + 131072 + t * 4096, ch, pl, cl + 1280) + buf_set_u64(cl, 48, t + 1)) & 0)
            ) : (
              cl_s_is_reg(sb) == 1 && cl_match_name(np, nl) == 1 && buf_u64(sb, 88) < buf_u64(cl, 24) ? (
                let sc = buf_u64(cl, 40) in let _sd = buf_set_u64(cl, 32, buf_u64(cl, 32) + 1) in
                let _sh = sc < 50 ? (sys_write(1, ch, pl) + sys_write(1, "\n", 1) + buf_set_u64(cl, 40, sc + 1)) & 0 : 0 in
                cl + ((_nx + _sd + _sh + (buf_u64(cl, 0) == 0 ? sys_unlinkat(0 - 100, ch, 0) : 0)) & 0)
              ) : cl + (_nx & 0)
            )
          )
        )
      )
    )
  );

/// Process one batch of getdents64 records.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64) fn cl_batch_step(cl:int, _k:int, _u:int) -> int =
  let fd = buf_u64(cl, 104) in fd < 0 ? cl : (
    let nb = sys_getdents64(fd, cl + 16384, 65536) in
    nb <= 0 ? cl + ((buf_set_u64(cl, 112, 0) + buf_set_u64(cl, 120, 0)) & 0) :
    iterate(cl_dirent_step, 4096, cl + ((buf_set_u64(cl, 112, nb) + buf_set_u64(cl, 120, 0)) & 0), 0)
  );

/// Scan one target directory for stale logs.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64) fn cl_dir_step(cl:int, _k:int, _u:int) -> int =
  let t = buf_u64(cl, 48) in let v = buf_u64(cl, 56) in (t <= 0 || v >= 256) ? cl : (
    let slot = cl + 131072 + (t - 1) * 4096 in let dl = cl_slen(slot) in
    let _s = cl_cp(cl + 4096, slot, dl, cl + 1280) + buf_set_u64(cl, 48, t - 1) + buf_set_u64(cl, 56, v + 1) + buf_set_u64(cl, 96, dl) in
    let fd = sys_openat(0 - 100, cl + 4096 + (_s & 0), 196608, 0) in
    fd < 0 ? cl : cl + ((iterate(cl_batch_step, 128, cl + (buf_set_u64(cl, 104, fd) & 0), 0) + sys_close(fd) + buf_set_u64(cl, 104, 0 - 1)) & 0)
  );

/// Execute cleanup-logs subcommand (dry-run or remove).
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time, fork, execve, wait4, exit_group) fn tr_do_cleanup_logs(argc:int) -> int =
  let cl = sys_mmap_rw(1048576) in
  let _def = buf_set_u64(cl + 1024, 0, 7453294859359712815) + buf_set_byte(cl + 1024, 8, 0) in
  let _in = buf_set_u64(cl, 0, 0) + buf_set_u64(cl, 8, 0) + buf_set_u64(cl, 16, cl + 1024) +
            buf_set_u64(cl, 32, 0) + buf_set_u64(cl, 40, 0) + buf_set_u64(cl, 48, 0) +
            buf_set_u64(cl, 56, 0) + buf_set_u64(cl, 72, 0) + buf_set_u64(cl, 80, 2) +
            buf_set_u64(cl, 88, argc) + buf_set_u64(cl, 104, 0 - 1) in
  let _pr = iterate(cl_parse_step, 16, cl + ((_def + _in) & 0), 0) in
  buf_u64(cl, 72) + (_pr & 0) != 0 ? (
    64 + (sys_write(2, "WHAT: invalid --cleanup-logs arguments\nWHY: unknown flag or missing/oversized --cleanup-logs-check-path\nFIX: use --cleanup-logs [--dry-run] [--cleanup-logs-check-path <dir>]\n", 174) & 0)
  ) : (
    let _clk = sys_clock_gettime(0, cl + 256) in
    let _sc = buf_set_u64(cl, 24, buf_u64(cl + 256, 0) - 2592000 + (_clk & 0)) in
    let rp = buf_u64(cl, 16) in let rl = cl_slen(rp) in
    let tfd = sys_openat(0 - 100, rp, 196608, 0) in
    tfd < 0 ? (
      66 + (sys_write(2, "WHAT: cannot open cleanup-logs directory\nWHY: openat(O_RDONLY|O_DIRECTORY|O_NOFOLLOW) failed\nFIX: pass an existing non-symlink directory\n", 137) & 0)
    ) : (
      let _p0 = sys_close(tfd) + cl_cp(cl + 131072, rp, rl, cl + 1280) + buf_set_u64(cl, 48, 1) in
      let _wk = iterate(cl_dir_step, 256, cl + ((_sc + _p0) & 0), 0) in
      let _jc = (buf_u64(cl, 0) == 0 && buf_u64(cl, 8) == 0) ? (
        let _j0 = buf_set_u64(cl + 896, 0, 7955998172649846063) + buf_set_u64(cl + 896, 8, 7809644666712713775) +
                  buf_set_byte(cl + 896, 16, 99) + buf_set_byte(cl + 896, 17, 116) + buf_set_byte(cl + 896, 18, 108) + buf_set_byte(cl + 896, 19, 0) +
                  buf_set_u64(cl + 960, 0, 7887339392106638637) + buf_set_u64(cl + 960, 8, 5129948956606427949) + buf_set_byte(cl + 960, 16, 0) +
                  buf_set_u64(cl + 144, 0, 0) + buf_set_u64(cl + 768, 0, cl + 896) + buf_set_u64(cl + 768, 8, cl + 960) + buf_set_u64(cl + 768, 16, 0) in
        bslice_run_argv(cl + 896 + (_j0 & 0), cl + 768, cl + 144, cl + 136)
      ) : 0 in
      let b = cl + 1152 in
      let _w1 = sys_write(1, "deleted_count=", 14) in
      let n1 = tr_wr_dec(b, 0, buf_u64(cl, 32), cl + 1344) in
      let _w2 = sys_write(1, b, n1) in
      let _w3 = sys_write(1, " shown_count=", 13) in
      let n2 = tr_wr_dec(b, 0, buf_u64(cl, 40), cl + 1344) in
      let _w4 = sys_write(1, b, n2) + sys_write(1, "\n", 1) in
      0 + ((_wk + _jc + _w1 + _w2 + _w3 + _w4) & 0)
    )
  );


/// Return 1 if CLI arg matches "--cleanup-logs-selftest".
effect(mmap) fn cl_eq_selftest(p:int) -> int =
  p == 0 ? 0 : (
    buf_u64(p, 0) == 8461807838113770797 &&
    buf_u64(p, 8) == 8299416576401878384 &&
    buf_u64(p, 16) == 32777976880196709 ? 1 : 0
  );

/// Write "/tmp/gs_clg_st_" prefix into buffer and return byte length.
effect(mmap) fn cl_st_prefix(b:int) -> int =
  let _w = buf_set_u64(b, 0, 6877954509372224559) + buf_set_u64(b, 8, 26868161658186851) in 15 + (_w & 0);

/// Write "old.gz" literal.
effect(mmap) fn cl_st_n_oldgz(b:int) -> int =
  buf_set_byte(b, 0, 111) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 46) + buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 122) + buf_set_byte(b, 6, 0);

/// Write "old.1" literal.
effect(mmap) fn cl_st_n_old1(b:int) -> int =
  buf_set_byte(b, 0, 111) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 46) + buf_set_byte(b, 4, 49) + buf_set_byte(b, 5, 0);

/// Write "old.2.gz" literal.
effect(mmap) fn cl_st_n_old2gz(b:int) -> int =
  buf_set_u64(b, 0, 8820069188289981551) + buf_set_byte(b, 8, 0);

/// Write "fresh.log" literal.
effect(mmap) fn cl_st_n_fresh(b:int) -> int =
  buf_set_u64(b, 0, 8028843261842256486) + buf_set_byte(b, 8, 103) + buf_set_byte(b, 9, 0);

/// Write "sym.gz" literal.
effect(mmap) fn cl_st_n_symgz(b:int) -> int =
  buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 121) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 46) + buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 122) + buf_set_byte(b, 6, 0);

/// Write "symdir" literal.
effect(mmap) fn cl_st_n_symdir(b:int) -> int =
  buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 121) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 100) + buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 0);

/// Write "missing" literal.
effect(mmap) fn cl_st_n_miss(b:int) -> int =
  buf_set_u64(b, 0, 29113321788762477) & 0;


/// Join root + "/" + NUL-terminated name into dst.
effect(mmap) fn cl_st_join(dst:int, root:int, rl:int, name:int, sc:int) -> int =
  let nl = cl_slen(name) in
  let _a = cl_cp(dst, root, rl, sc) in
  let _b = buf_set_byte(dst, rl, 47) in
  let _c = cl_cp(dst + rl + 1, name, nl, sc) in
  rl + 1 + nl + ((_a + _b + _c) & 0);

/// Create regular file exclusively with O_NOFOLLOW; return 1 on success.
effect(mmap, fs_rw, openat, close) fn cl_st_touch(p:int) -> int =
  let fd = sys_openat(0 - 100, p, 131265, 420) in
  fd < 0 ? 0 : (1 + (sys_close(fd) & 0));

/// Return 1 if lstat succeeds on path.
effect(mmap, fs_ro) fn cl_st_exists(p:int, sb:int) -> int =
  sys_lstat(p, sb) == 0 ? 1 : 0;

/// Return 1 if path is a symlink via lstat.
effect(mmap, fs_ro) fn cl_st_is_lnk(p:int, sb:int) -> int =
  sys_lstat(p, sb) == 0 && ((buf_u64(sb, 24) & 65535) & 61440) == 40960 ? 1 : 0;

/// Run cleanup-logs scan on root with stdout listing suppressed; return deleted_count.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64) fn cl_st_scan(cl:int, root:int, rl:int, dry:int, cutoff:int) -> int =
  let _in = buf_set_u64(cl, 0, dry) + buf_set_u64(cl, 8, 1) + buf_set_u64(cl, 16, root) +
            buf_set_u64(cl, 24, cutoff) + buf_set_u64(cl, 32, 0) + buf_set_u64(cl, 40, 50) +
            buf_set_u64(cl, 48, 1) + buf_set_u64(cl, 56, 0) + buf_set_u64(cl, 104, 0 - 1) +
            cl_cp(cl + 131072, root, rl, cl + 1280) in
  let _wk = iterate(cl_dir_step, 256, cl + (_in & 0), 0) in
  buf_u64(cl, 32) + (_wk & 0);

/// Run pure-GS zero-libc self-test for --cleanup-logs including O_NOFOLLOW negative vectors.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time) fn tr_do_cleanup_logs_selftest() -> int =
  let cl = sys_mmap_rw(1048576) in
  let sc = cl + 1280 in
  let sb = cl + 512 in
  let root = cl + 2048 in
  let name = cl + 2560 in
  let p_oldgz = cl + 2624 in
  let p_old1 = cl + 2880 in
  let p_old2gz = cl + 3136 in
  let p_fresh = cl + 3392 in
  let p_symgz = cl + 3648 in
  let p_symdir = cl + 3904 in
  let p_miss = cl + 1360 in
  let p0 = cl_st_prefix(root) in
  let rl = tr_wr_dec(root, p0, sys_getpid(), sc) in
  let _rz = buf_set_byte(root, rl, 0) in
  let _clk = sys_clock_gettime(0, cl + 256) in
  let now = buf_u64(cl + 256, 0) + (_clk & 0) in
  let _m0 = sys_mkdir(root, 448) in
  let b_mk = _m0 == 0 ? 1 : 0 in
  let _l1 = cl_st_join(p_oldgz, root, rl, name + (cl_st_n_oldgz(name) & 0), sc) in
  let _l2 = cl_st_join(p_old1, root, rl, name + (cl_st_n_old1(name) & 0), sc) in
  let _l3 = cl_st_join(p_old2gz, root, rl, name + (cl_st_n_old2gz(name) & 0), sc) in
  let _l4 = cl_st_join(p_fresh, root, rl, name + (cl_st_n_fresh(name) & 0), sc) in
  let _l5 = cl_st_join(p_symgz, root, rl, name + (cl_st_n_symgz(name) & 0), sc) in
  let _l6 = cl_st_join(p_symdir, root, rl, name + (cl_st_n_symdir(name) & 0), sc) in
  let _l7 = cl_st_join(p_miss, root, rl, name + (cl_st_n_miss(name) & 0), sc) in
  let b_touch = (cl_st_touch(p_oldgz) == 1 && cl_st_touch(p_old1) == 1 && cl_st_touch(p_old2gz) == 1 && cl_st_touch(p_fresh) == 1) ? 2 : 0 in
  let b_sym = (sys_symlink(p_oldgz, p_symgz) == 0 && sys_symlink(root, p_symdir) == 0) ? 4 : 0 in
  let d_dry = cl_st_scan(cl, root, rl, 1, now + 10) in
  let b_dry = (d_dry == 3 && cl_st_exists(p_oldgz, sb) == 1 && cl_st_is_lnk(p_symgz, sb) == 1 && cl_st_exists(p_fresh, sb) == 1) ? 8 : 0 in
  let d_fresh = cl_st_scan(cl, root, rl, 0, now - 2592000) in
  let b_fresh = (d_fresh == 0 && cl_st_exists(p_oldgz, sb) == 1) ? 16 : 0 in
  let nf_dir = sys_openat(0 - 100, p_symdir, 196608, 0) in
  let nf_excl = sys_openat(0 - 100, p_symgz, 131265, 420) in
  let nf_file = sys_openat(0 - 100, p_symgz, 196608, 0) in
  let _nfc = (nf_dir >= 0 ? sys_close(nf_dir) : 0) + (nf_excl >= 0 ? sys_close(nf_excl) : 0) + (nf_file >= 0 ? sys_close(nf_file) : 0) in
  let b_nf = (nf_dir < 0 && nf_excl < 0 && nf_file < 0) ? 32 : 0 in
  let d_del = cl_st_scan(cl, root, rl, 0, now + 10) in
  let b_del = (d_del == 3 && cl_st_exists(p_oldgz, sb) == 0 && cl_st_exists(p_old1, sb) == 0 && cl_st_exists(p_old2gz, sb) == 0 && cl_st_exists(p_fresh, sb) == 1 && cl_st_is_lnk(p_symgz, sb) == 1) ? 64 : 0 in
  let miss_fd = sys_openat(0 - 100, p_miss, 196608, 0) in
  let _mc = miss_fd >= 0 ? sys_close(miss_fd) : 0 in
  let b_miss = miss_fd < 0 ? 128 : 0 in
  let _u1 = sys_unlinkat(0 - 100, p_oldgz, 0) + sys_unlinkat(0 - 100, p_old1, 0) + sys_unlinkat(0 - 100, p_old2gz, 0) +
            sys_unlinkat(0 - 100, p_fresh, 0) + sys_unlinkat(0 - 100, p_symgz, 0) + sys_unlinkat(0 - 100, p_symdir, 0) +
            sys_unlinkat(0 - 100, root, 512) in
  let b_rm = cl_st_exists(root, sb) == 0 ? 256 : 0 in
  let mask = b_mk + b_touch + b_sym + b_dry + b_fresh + b_nf + b_del + b_miss + b_rm + ((_rz + _l1 + _l2 + _l3 + _l4 + _l5 + _l6 + _l7 + _nfc + _mc + _u1) & 0) in
  mask == 511 ? (
    0 + (sys_write(1, "CLEANUP_LOGS_SELFTEST=PASS\n", 27) & 0)
  ) : (
    let ob = cl + 1152 in
    let _w1 = sys_write(2, "CLEANUP_LOGS_SELFTEST=FAIL mask=", 32) in
    let n1 = tr_wr_dec(ob, 0, mask, cl + 1344) in
    let _w2 = sys_write(2, ob, n1) + sys_write(2, "\n", 1) in
    1 + ((_w1 + _w2) & 0)
  );


// === --usage-graph-phase-a (read-only pure-GS zero-libc Phase A sampler) ===
/// Return 1 if CLI arg matches "--usage-graph-phase-a".
effect(mmap) fn ug_eq_flag(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 3271134372601081133 && buf_u64(p, 8) == 7525564903921381991 && tr_ub(p, 16) == 97 && tr_ub(p, 17) == 115 && tr_ub(p, 18) == 101 && tr_ub(p, 19) == 45 && tr_ub(p, 20) == 97 && tr_ub(p, 21) == 0 ? 1 : 0);
/// Return 1 if CLI arg matches "--usage-graph-phase-a-selftest".
effect(mmap) fn ug_eq_selftest(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 3271134372601081133 && buf_u64(p, 8) == 7525564903921381991 && buf_u64(p, 16) == 7310236515549148001 && tr_ub(p, 24) == 108 && tr_ub(p, 25) == 102 && tr_ub(p, 26) == 116 && tr_ub(p, 27) == 101 && tr_ub(p, 28) == 115 && tr_ub(p, 29) == 116 && tr_ub(p, 30) == 0 ? 1 : 0);
/// Return 1 if CLI arg matches "--dry-run".
effect(mmap) fn ug_eq_dry(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8462876649416043821 && tr_ub(p, 8) == 110 && tr_ub(p, 9) == 0 ? 1 : 0);
/// Return 1 if CLI arg matches "--check-root".
effect(mmap) fn ug_eq_root(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 3272818841408974125 && tr_ub(p, 8) == 114 && tr_ub(p, 9) == 111 && tr_ub(p, 10) == 111 && tr_ub(p, 11) == 116 && tr_ub(p, 12) == 0 ? 1 : 0);
/// Write default "/srv/projects\0" path.
effect(mmap) fn ug_p_proj_def(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 8030604434708001583) + buf_set_byte(dst, 8, 106) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 116) + buf_set_byte(dst, 12, 115) + buf_set_byte(dst, 13, 0) in 14 + (_w & 0);
/// Write default "/etc/systemd/system\0" path.
effect(mmap) fn ug_p_etc_def(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 8320808433912931631) + buf_set_u64(dst, 8, 8320808433929250164) + buf_set_byte(dst, 16, 116) + buf_set_byte(dst, 17, 101) + buf_set_byte(dst, 18, 109) + buf_set_byte(dst, 19, 0) in 20 + (_w & 0);
/// Write default GC slice cgroup.freeze path.
effect(mmap) fn ug_p_frz_def(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 3419188896091173679) + buf_set_u64(dst, 8, 8299976287950366563) + buf_set_u64(dst, 16, 7814640847281353317) + buf_set_u64(dst, 24, 8534995789211329385) + buf_set_u64(dst, 32, 7021797314963272293) + buf_set_u64(dst, 40, 7305798935034881383) + buf_set_u64(dst, 48, 3274791438451569455) + buf_set_u64(dst, 56, 3271134372583928947) + buf_set_u64(dst, 64, 7305798935034880871) + buf_set_u64(dst, 72, 3346303644657476399) + buf_set_byte(dst, 80, 102) + buf_set_byte(dst, 81, 114) + buf_set_byte(dst, 82, 101) + buf_set_byte(dst, 83, 101) + buf_set_byte(dst, 84, 122) + buf_set_byte(dst, 85, 101) + buf_set_byte(dst, 86, 0) in 87 + (_w & 0);
/// Write default usage-graph.json state path.
effect(mmap) fn ug_p_st_def(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 7091318039309809199) + buf_set_u64(dst, 8, 3274791438451569455) + buf_set_u64(dst, 16, 3271134372583928947) + buf_set_u64(dst, 24, 7306916068947092327) + buf_set_u64(dst, 32, 7651167648829564717) + buf_set_byte(dst, 40, 115) + buf_set_byte(dst, 41, 111) + buf_set_byte(dst, 42, 110) + buf_set_byte(dst, 43, 0) in 44 + (_w & 0);
/// Write relative "/srv/projects\0" suffix.
effect(mmap) fn ug_p_proj_rel(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 8030604434708001583) + buf_set_byte(dst, 8, 106) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 116) + buf_set_byte(dst, 12, 115) + buf_set_byte(dst, 13, 0) in 14 + (_w & 0);
/// Write relative "/etc/systemd/system\0" suffix.
effect(mmap) fn ug_p_etc_rel(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 8320808433912931631) + buf_set_u64(dst, 8, 8320808433929250164) + buf_set_byte(dst, 16, 116) + buf_set_byte(dst, 17, 101) + buf_set_byte(dst, 18, 109) + buf_set_byte(dst, 19, 0) in 20 + (_w & 0);
/// Write relative "/cgroup.freeze\0" suffix.
effect(mmap) fn ug_p_frz_rel(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 3346303644657476399) + buf_set_byte(dst, 8, 102) + buf_set_byte(dst, 9, 114) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 101) + buf_set_byte(dst, 12, 122) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 0) in 15 + (_w & 0);
/// Write relative "/usage-graph.json\0" suffix.
effect(mmap) fn ug_p_st_rel(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 7434710054549550383) + buf_set_u64(dst, 8, 8030879308084961650) + buf_set_byte(dst, 16, 110) + buf_set_byte(dst, 17, 0) in 18 + (_w & 0);
/// Write JSON key needle for last_seen_epoch.
effect(mmap) fn ug_p_pat_lse(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 7310291573909056546) + buf_set_u64(dst, 8, 7521978331166633573) + buf_set_byte(dst, 16, 34) + buf_set_byte(dst, 17, 58) in 18 + (_w & 0);
/// Write selftest temp prefix.
effect(mmap) fn ug_st_prefix(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 6877954509372224559) + buf_set_u64(dst, 8, 6878249384395433845) in 16 + (_w & 0);
/// Write "/srv\0" literal.
effect(mmap) fn ug_st_s_srv(dst:int) -> int =
  let _w = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 115) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 118) + buf_set_byte(dst, 4, 0) in 5 + (_w & 0);
/// Write "/etc\0" literal.
effect(mmap) fn ug_st_s_etc(dst:int) -> int =
  let _w = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 116) + buf_set_byte(dst, 3, 99) + buf_set_byte(dst, 4, 0) in 5 + (_w & 0);
/// Write "/etc/systemd\0" literal.
effect(mmap) fn ug_st_s_sysd(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 8320808433912931631) + buf_set_byte(dst, 8, 116) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 109) + buf_set_byte(dst, 11, 100) + buf_set_byte(dst, 12, 0) in 13 + (_w & 0);
/// Write "/alpha\0" literal.
effect(mmap) fn ug_st_s_alpha(dst:int) -> int =
  let _w = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 108) + buf_set_byte(dst, 3, 112) + buf_set_byte(dst, 4, 104) + buf_set_byte(dst, 5, 97) + buf_set_byte(dst, 6, 0) in 7 + (_w & 0);
/// Write "/beta\0" literal.
effect(mmap) fn ug_st_s_beta(dst:int) -> int =
  let _w = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 98) + buf_set_byte(dst, 2, 101) + buf_set_byte(dst, 3, 116) + buf_set_byte(dst, 4, 97) + buf_set_byte(dst, 5, 0) in 6 + (_w & 0);
/// Write "/symdir\0" literal.
effect(mmap) fn ug_st_s_symdir(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 32204027399336751) in 8 + (_w & 0);
/// Write "/timers.target.wants\0" literal.
effect(mmap) fn ug_st_s_tw(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 3347144728019301423) + buf_set_u64(dst, 8, 8587929518318182772) + buf_set_byte(dst, 16, 97) + buf_set_byte(dst, 17, 110) + buf_set_byte(dst, 18, 116) + buf_set_byte(dst, 19, 115) + buf_set_byte(dst, 20, 0) in 21 + (_w & 0);
/// Write "/a.timer\0" literal.
effect(mmap) fn ug_st_s_at(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 8243114992659751215) + buf_set_byte(dst, 8, 0) in 9 + (_w & 0);
/// Write "/b.service\0" literal.
effect(mmap) fn ug_st_s_bs(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 7599387201283973679) + buf_set_byte(dst, 8, 99) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 0) in 11 + (_w & 0);
/// Write selftest usage-graph.json payload.
effect(mmap) fn ug_st_s_json(dst:int) -> int =
  let _w = buf_set_u64(dst, 0, 8313491476053762683) + buf_set_u64(dst, 8, 7165069112864826725) + buf_set_u64(dst, 16, 3472335996836258408) + buf_set_u64(dst, 24, 7791925794920997420) + buf_set_u64(dst, 32, 7954875863016960865) + buf_set_u64(dst, 40, 4189025379688670559) + buf_set_byte(dst, 48, 32) + buf_set_byte(dst, 49, 48) + buf_set_byte(dst, 50, 125) + buf_set_byte(dst, 51, 125) in 52 + (_w & 0);
/// Return 1 if directory name ends with ".wants".
effect(mmap) fn ug_suf_wants(p:int, n:int) -> int =
  n < 6 ? 0 : (tr_ub(p, n - 6) == 46 && tr_ub(p, n - 5) == 119 && tr_ub(p, n - 4) == 97 && tr_ub(p, n - 3) == 110 && tr_ub(p, n - 2) == 116 && tr_ub(p, n - 1) == 115 ? 1 : 0);
/// Return 1 if directory name ends with ".requires".
effect(mmap) fn ug_suf_requires(p:int, n:int) -> int =
  n < 9 ? 0 : (tr_ub(p, n - 9) == 46 && tr_ub(p, n - 8) == 114 && tr_ub(p, n - 7) == 101 && tr_ub(p, n - 6) == 113 && tr_ub(p, n - 5) == 117 && tr_ub(p, n - 4) == 105 && tr_ub(p, n - 3) == 114 && tr_ub(p, n - 2) == 101 && tr_ub(p, n - 1) == 115 ? 1 : 0);
/// Return 1 if name ends with ".service".
effect(mmap) fn ug_suf_service(p:int, n:int) -> int =
  n < 8 ? 0 : (tr_ub(p, n - 8) == 46 && tr_ub(p, n - 7) == 115 && tr_ub(p, n - 6) == 101 && tr_ub(p, n - 5) == 114 && tr_ub(p, n - 4) == 118 && tr_ub(p, n - 3) == 105 && tr_ub(p, n - 2) == 99 && tr_ub(p, n - 1) == 101 ? 1 : 0);
/// Return 1 if name ends with ".timer".
effect(mmap) fn ug_suf_timer(p:int, n:int) -> int =
  n < 6 ? 0 : (tr_ub(p, n - 6) == 46 && tr_ub(p, n - 5) == 116 && tr_ub(p, n - 4) == 105 && tr_ub(p, n - 3) == 109 && tr_ub(p, n - 2) == 101 && tr_ub(p, n - 1) == 114 ? 1 : 0);
/// Return 1 if name ends with ".path".
effect(mmap) fn ug_suf_path(p:int, n:int) -> int =
  n < 5 ? 0 : (tr_ub(p, n - 5) == 46 && tr_ub(p, n - 4) == 112 && tr_ub(p, n - 3) == 97 && tr_ub(p, n - 2) == 116 && tr_ub(p, n - 1) == 104 ? 1 : 0);
/// Return 1 if name ends with ".socket".
effect(mmap) fn ug_suf_socket(p:int, n:int) -> int =
  n < 7 ? 0 : (tr_ub(p, n - 7) == 46 && tr_ub(p, n - 6) == 115 && tr_ub(p, n - 5) == 111 && tr_ub(p, n - 4) == 99 && tr_ub(p, n - 3) == 107 && tr_ub(p, n - 2) == 101 && tr_ub(p, n - 1) == 116 ? 1 : 0);
/// Return 1 if name ends with ".mount".
effect(mmap) fn ug_suf_mount(p:int, n:int) -> int =
  n < 6 ? 0 : (tr_ub(p, n - 6) == 46 && tr_ub(p, n - 5) == 109 && tr_ub(p, n - 4) == 111 && tr_ub(p, n - 3) == 117 && tr_ub(p, n - 2) == 110 && tr_ub(p, n - 1) == 116 ? 1 : 0);
/// Return 1 if name ends with ".target".
effect(mmap) fn ug_suf_target(p:int, n:int) -> int =
  n < 7 ? 0 : (tr_ub(p, n - 7) == 46 && tr_ub(p, n - 6) == 116 && tr_ub(p, n - 5) == 97 && tr_ub(p, n - 4) == 114 && tr_ub(p, n - 3) == 103 && tr_ub(p, n - 2) == 101 && tr_ub(p, n - 1) == 116 ? 1 : 0);

/// Return 1 if name ends with a tracked systemd unit suffix.
effect(mmap) fn ug_is_unit_name(p:int, n:int) -> int =
  (ug_suf_service(p, n) == 1 || ug_suf_timer(p, n) == 1 || ug_suf_path(p, n) == 1 ||
   ug_suf_socket(p, n) == 1 || ug_suf_mount(p, n) == 1 || ug_suf_target(p, n) == 1) ? 1 : 0;

/// Return 1 if dirent name is "." or "..".
effect(mmap) fn ug_is_dot(p:int, n:int) -> int =
  (n == 1 && tr_ub(p, 0) == 46) ? 1 : (
  (n == 2 && tr_ub(p, 0) == 46 && tr_ub(p, 1) == 46) ? 1 : 0);

/// Join base (bl bytes, no trailing NUL) + "/" + name (nl bytes) + NUL into dst.
effect(mmap) fn ug_join(dst:int, base:int, bl:int, name:int, nl:int, sc:int) -> int =
  let _a = cl_cp(dst, base, bl, sc) in
  let _b = buf_set_byte(dst, bl, 47) in
  let _c = cl_cp(dst + bl + 1, name, nl, sc) in
  let _d = buf_set_byte(dst, bl + 1 + nl, 0) in
  bl + 1 + nl + ((_a + _b + _c + _d) & 0);

/// Append rel (NUL-terminated, starts with "/") to base (bl bytes) into dst.
effect(mmap) fn ug_cat(dst:int, base:int, bl:int, rel:int, sc:int) -> int =
  let rl = cl_slen(rel) in
  let _a = cl_cp(dst, base, bl, sc) in
  let _b = cl_cp(dst + bl, rel, rl, sc) in
  let _c = buf_set_byte(dst, bl + rl, 0) in
  bl + rl + ((_a + _b + _c) & 0);

/// Parse CLI args starting at index 2 for --usage-graph-phase-a.
effect(mmap) fn ug_parse_step(ug:int, _k:int, _u:int) -> int =
  let idx = buf_u64(ug, 0) in
  let argc = buf_u64(ug, 8) in
  let err = buf_u64(ug, 40) in
  (err != 0 || idx >= argc) ? ug : (
    let ap = cli_argv_ptr(idx) in
    ug_eq_dry(ap) == 1 ? (
      let _w = buf_set_u64(ug, 16, 1) + buf_set_u64(ug, 0, idx + 1) in ug + (_w & 0)
    ) : (
    ug_eq_root(ap) == 1 ? (
      idx + 1 >= argc ? (
        let _w = buf_set_u64(ug, 40, 64) in ug + (_w & 0)
      ) : (
        let rp = cli_argv_ptr(idx + 1) in
        cl_slen(rp) == 0 ? (
          let _w = buf_set_u64(ug, 40, 64) in ug + (_w & 0)
        ) : (
          let _w = buf_set_u64(ug, 24, 1) + buf_set_u64(ug, 32, rp) + buf_set_u64(ug, 0, idx + 2) in ug + (_w & 0)
        )
      )
    ) : (
      let _w = buf_set_u64(ug, 40, 64) in ug + (_w & 0)
    ))
  );

/// Scan dirent batch counting top-level non-dot DT_DIR entries.
effect(mmap) fn ug_proj_ent_step(ug:int, _k:int, _u:int) -> int =
  let pos = buf_u64(ug, 112) in
  let dn = buf_u64(ug, 120) in
  pos >= dn ? ug : (
    let ent = buf_u64(ug, 128) + pos in
    let reclen = tr_ub(ent, 16) + (tr_ub(ent, 17) * 256) in
    reclen <= 0 ? (let _w = buf_set_u64(ug, 112, dn) in ug + (_w & 0)) : (
      let dtype = tr_ub(ent, 18) in
      let np = ent + 19 in
      let nl = cl_slen(np) in
      let inc = (dtype == 4 && ug_is_dot(np, nl) == 0) ? 1 : 0 in
      let _w = buf_set_u64(ug, 136, buf_u64(ug, 136) + inc) + buf_set_u64(ug, 112, pos + reclen) in
      ug + (_w & 0)
    )
  );

/// gs_tunnel_resilience_audit: ug proj batch step [effect(mmap, fs_ro, openat, getdents64)] (ug, _k, _u) -> int.
effect(mmap, fs_ro, openat, getdents64) fn ug_proj_batch_step(ug:int, _k:int, _u:int) -> int =
  let fd = buf_u64(ug, 104) in
  fd < 0 ? ug : (
    let dn = sys_getdents64(fd, buf_u64(ug, 128), 65536) in
    dn <= 0 ? (let _w = buf_set_u64(ug, 104, 0 - 1) + buf_set_u64(ug, 120, 0) in ug + (_w & 0)) : (
      let _w = buf_set_u64(ug, 112, 0) + buf_set_u64(ug, 120, dn) in
      iterate(ug_proj_ent_step, 1024, ug + (_w & 0), 0)
    )
  );

/// Count top-level non-dot DT_DIR entries in proj_path. Returns -1 if openat fails.
effect(mmap, fs_ro, openat, close, getdents64) fn ug_scan_proj(ug:int, proj_path:int) -> int =
  let fd = sys_openat(0 - 100, proj_path, 196608, 0) in
  fd < 0 ? (0 - 1) : (
    let _w = buf_set_u64(ug, 104, fd) + buf_set_u64(ug, 136, 0) + buf_set_u64(ug, 128, ug + 65536) in
    let _wk = iterate(ug_proj_batch_step, 64, ug + (_w & 0), 0) in
    let _cl = sys_close(fd) in
    buf_u64(ug, 136) + ((_wk + _cl) & 0)
  );

/// Scan dirent batch inside a *.wants/*.requires dir counting DT_LNK unit symlinks.
effect(mmap) fn ug_wsub_ent_step(ug:int, _k:int, _u:int) -> int =
  let pos = buf_u64(ug, 216) in
  let dn = buf_u64(ug, 224) in
  pos >= dn ? ug : (
    let ent = buf_u64(ug, 232) + pos in
    let reclen = tr_ub(ent, 16) + (tr_ub(ent, 17) * 256) in
    reclen <= 0 ? (let _w = buf_set_u64(ug, 216, dn) in ug + (_w & 0)) : (
      let dtype = tr_ub(ent, 18) in
      let np = ent + 19 in
      let nl = cl_slen(np) in
      let inc = (dtype == 10 && ug_is_unit_name(np, nl) == 1) ? 1 : 0 in
      let _w = buf_set_u64(ug, 240, buf_u64(ug, 240) + inc) + buf_set_u64(ug, 216, pos + reclen) in
      ug + (_w & 0)
    )
  );

/// gs_tunnel_resilience_audit: ug wsub batch step [effect(mmap, fs_ro, openat, getdents64)] (ug, _k, _u) -> int.
effect(mmap, fs_ro, openat, getdents64) fn ug_wsub_batch_step(ug:int, _k:int, _u:int) -> int =
  let fd = buf_u64(ug, 208) in
  fd < 0 ? ug : (
    let dn = sys_getdents64(fd, buf_u64(ug, 232), 65536) in
    dn <= 0 ? (let _w = buf_set_u64(ug, 208, 0 - 1) in ug + (_w & 0)) : (
      let _w = buf_set_u64(ug, 216, 0) + buf_set_u64(ug, 224, dn) in
      iterate(ug_wsub_ent_step, 1024, ug + (_w & 0), 0)
    )
  );

/// gs_tunnel_resilience_audit: ug scan wsub [effect(mmap, fs_ro, openat, close, getdents64)] (ug, sub_path) -> int.
effect(mmap, fs_ro, openat, close, getdents64) fn ug_scan_wsub(ug:int, sub_path:int) -> int =
  let fd = sys_openat(0 - 100, sub_path, 196608, 0) in
  fd < 0 ? 0 : (
    let _w = buf_set_u64(ug, 208, fd) + buf_set_u64(ug, 232, ug + 196608) in
    let _wk = iterate(ug_wsub_batch_step, 64, ug + (_w & 0), 0) in
    let _cl = sys_close(fd) in
    (_wk + _cl) & 0
  );

/// Scan /etc/systemd/system top-level entries for *.wants and *.requires dirs.
effect(mmap, fs_ro, openat, close, getdents64) fn ug_wtop_ent_step(ug:int, _k:int, _u:int) -> int =
  let pos = buf_u64(ug, 112) in
  let dn = buf_u64(ug, 120) in
  pos >= dn ? ug : (
    let ent = buf_u64(ug, 128) + pos in
    let reclen = tr_ub(ent, 16) + (tr_ub(ent, 17) * 256) in
    reclen <= 0 ? (let _w = buf_set_u64(ug, 112, dn) in ug + (_w & 0)) : (
      let dtype = tr_ub(ent, 18) in
      let np = ent + 19 in
      let nl = cl_slen(np) in
      let _s = (dtype == 4 && (ug_suf_wants(np, nl) == 1 || ug_suf_requires(np, nl) == 1)) ? (
        let sp = buf_u64(ug, 176) in
        let _j = ug_join(sp, buf_u64(ug, 160), buf_u64(ug, 168), np, nl, buf_u64(ug, 184)) in
        ug_scan_wsub(ug, sp) + (_j & 0)
      ) : 0 in
      let _w = buf_set_u64(ug, 112, pos + reclen) in
      ug + ((_s + _w) & 0)
    )
  );

/// gs_tunnel_resilience_audit: ug wtop batch step [effect(mmap, fs_ro, openat, close, getdents64)] (ug, _k, _u) -> int.
effect(mmap, fs_ro, openat, close, getdents64) fn ug_wtop_batch_step(ug:int, _k:int, _u:int) -> int =
  let fd = buf_u64(ug, 104) in
  fd < 0 ? ug : (
    let dn = sys_getdents64(fd, buf_u64(ug, 128), 65536) in
    dn <= 0 ? (let _w = buf_set_u64(ug, 104, 0 - 1) in ug + (_w & 0)) : (
      let _w = buf_set_u64(ug, 112, 0) + buf_set_u64(ug, 120, dn) in
      iterate(ug_wtop_ent_step, 1024, ug + (_w & 0), 0)
    )
  );

/// gs_tunnel_resilience_audit: ug scan wants [effect(mmap, fs_ro, openat, close, getdents64)] (ug, etc_path) -> int.
effect(mmap, fs_ro, openat, close, getdents64) fn ug_scan_wants(ug:int, etc_path:int) -> int =
  let _r0 = buf_set_u64(ug, 240, 0) in
  let fd = sys_openat(0 - 100, etc_path, 196608, 0) in
  fd < 0 ? (0 + (_r0 & 0)) : (
    let _w = buf_set_u64(ug, 104, fd) + buf_set_u64(ug, 128, ug + 65536) +
             buf_set_u64(ug, 160, etc_path) + buf_set_u64(ug, 168, cl_slen(etc_path)) +
             buf_set_u64(ug, 176, ug + 4096) + buf_set_u64(ug, 184, ug + 4608) in
    let _wk = iterate(ug_wtop_batch_step, 32, ug + (_w & 0), 0) in
    let _cl = sys_close(fd) in
    buf_u64(ug, 240) + ((_wk + _cl) & 0)
  );

/// Read cgroup.freeze first byte: 0=running, 1=frozen, 2=unknown.
effect(mmap, fs_ro, openat, read, close) fn ug_read_freezer(ug:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 524288, 0) in
  fd < 0 ? 2 : (
    let b = ug + 4864 in
    let nr = sys_read(fd, b, 16) in
    let _cl = sys_close(fd) in
    nr <= 0 ? (2 + (_cl & 0)) : (
      let c = tr_ub(b, 0) in
      c == 48 ? (0 + (_cl & 0)) : (c == 49 ? (1 + (_cl & 0)) : (2 + (_cl & 0)))
    )
  );

/// Match needle of len pl at buf+pos, preserving accumulator pointer st.
effect(mmap) fn ug_match_at_step(st:int, i:int, _u:int) -> int =
  buf_u64(st, 0) == 0 ? st : (
    tr_ub(buf_u64(st, 8) + buf_u64(st, 16) + i, 0) == tr_ub(buf_u64(st, 24) + i, 0) ? st : (
      let _z = buf_set_u64(st, 0, 0) in st + (_z & 0)
    )
  );

/// gs_tunnel_resilience_audit: ug match at [effect(mmap)] (buf, pos, pat, pl, st) -> int.
effect(mmap) fn ug_match_at(buf:int, pos:int, pat:int, pl:int, st:int) -> int =
  let _w = buf_set_u64(st, 0, 1) + buf_set_u64(st, 8, buf) + buf_set_u64(st, 16, pos) + buf_set_u64(st, 24, pat) in
  let _wk = iterate(ug_match_at_step, pl, st + (_w & 0), 0) in
  buf_u64(st, 0) + (_wk & 0);

/// Scan chunk of usage-graph.json for '"last_seen_epoch":' followed by non-zero digit.
effect(mmap) fn ug_lse_scan_step(ug:int, _k:int, _u:int) -> int =
  let pos = buf_u64(ug, 320) in
  let nr = buf_u64(ug, 312) in
  let pl = buf_u64(ug, 336) in
  pos + pl + 1 >= nr ? ug : (
    let buf = buf_u64(ug, 304) in
    tr_ub(buf, pos) != 34 ? (
      let _w = buf_set_u64(ug, 320, pos + 1) in ug + (_w & 0)
    ) : (
      ug_match_at(buf, pos, buf_u64(ug, 328), pl, buf_u64(ug, 352)) == 1 ? (
        let q0 = pos + pl in
        let q = tr_ub(buf, q0) == 32 ? (q0 + 1) : q0 in
        let d = tr_ub(buf, q) in
        let inc = (d >= 49 && d <= 57) ? 1 : 0 in
        let _w = buf_set_u64(ug, 344, buf_u64(ug, 344) + inc) + buf_set_u64(ug, 320, q + 1) in
        ug + (_w & 0)
      ) : (
        let _w = buf_set_u64(ug, 320, pos + 1) in ug + (_w & 0)
      )
    )
  );

/// Read up to 1 MiB of previous usage-graph.json; write total bytes to [360], seen count to [344].
effect(mmap, fs_ro, openat, read, close) fn ug_read_prev_step(ug:int, _k:int, _u:int) -> int =
  let fd = buf_u64(ug, 368) in
  fd < 0 ? ug : (
    let buf = buf_u64(ug, 304) in
    let tot = buf_u64(ug, 360) in
    let rem = 1048576 - tot in
    rem <= 0 ? (let _w = buf_set_u64(ug, 368, 0 - 1) in ug + (_w & 0)) : (
      let nr = sys_read(fd, buf + tot, rem) in
      nr <= 0 ? (let _w = buf_set_u64(ug, 368, 0 - 1) in ug + (_w & 0)) : (
        let _w = buf_set_u64(ug, 360, tot + nr) in ug + (_w & 0)
      )
    )
  );

/// gs_tunnel_resilience_audit: ug scan prev [effect(mmap, fs_ro, openat, read, close)] (ug, path) -> int.
effect(mmap, fs_ro, openat, read, close) fn ug_scan_prev(ug:int, path:int) -> int =
  let _r0 = buf_set_u64(ug, 344, 0) + buf_set_u64(ug, 360, 0) in
  let fd = sys_openat(0 - 100, path, 524288, 0) in
  fd < 0 ? (0 + (_r0 & 0)) : (
    let buf = ug + 262144 in
    let pat = ug + 5120 in
    let pl = ug_p_pat_lse(pat) in
    let _w0 = buf_set_u64(ug, 304, buf) + buf_set_u64(ug, 328, pat) + buf_set_u64(ug, 336, pl) +
              buf_set_u64(ug, 352, ug + 5248) + buf_set_u64(ug, 368, fd) in
    let _rd = iterate(ug_read_prev_step, 64, ug + (_w0 & 0), 0) in
    let _cl = sys_close(fd) in
    let tot = buf_u64(ug, 360) in
    let _w1 = buf_set_u64(ug, 312, tot) + buf_set_u64(ug, 320, 0) in
    let _sc = tot > 0 ? iterate(ug_lse_scan_step, tot, ug + ((_rd + _cl + _w1) & 0), 0) : 0 in
    buf_u64(ug, 344) + (_sc & 0)
  );

/// Execute Phase A scan against root paths at ug+1024(proj), ug+1536(etc), ug+2048(frz), ug+2560(state).
effect(mmap, fs_ro, openat, read, write, close, getdents64) fn ug_exec_phase_a(ug:int, dry:int, emit:int) -> int =
  let proj = ug + 1024 in
  let etcp = ug + 1536 in
  let frzp = ug + 2048 in
  let stp = ug + 2560 in
  let np = ug_scan_proj(ug, proj) in
  np < 0 ? (
    emit == 1 ? (
      66 + (sys_write(2, "WHAT: cannot open projects directory\nWHY: openat(O_RDONLY|O_DIRECTORY|O_NOFOLLOW) failed\nFIX: ensure /srv/projects or <check-root>/srv/projects exists\n", 150) & 0)
    ) : 66
  ) : (
    let nw = ug_scan_wants(ug, etcp) in
    let frz = ug_read_freezer(ug, frzp) in
    let ps = ug_scan_prev(ug, stp) in
    let pb = buf_u64(ug, 360) in
    let _s0 = buf_set_u64(ug, 400, np) + buf_set_u64(ug, 408, nw) + buf_set_u64(ug, 416, ps) +
              buf_set_u64(ug, 424, pb) + buf_set_u64(ug, 432, frz) in
    emit == 0 ? (0 + (_s0 & 0)) : (
      let ob = ug + 6144 in
      let sc = ug + 6400 in
      let _w0 = sys_write(1, "USAGE_GRAPH_PHASE_A ok=true proj_dirs=", 38) in
      let n1 = tr_wr_dec(ob, 0, np, sc) in
      let _w1 = sys_write(1, ob, n1) + sys_write(1, " wants_links=", 13) in
      let n2 = tr_wr_dec(ob, 0, nw, sc) in
      let _w2 = sys_write(1, ob, n2) + sys_write(1, " prev_seen=", 11) in
      let n3 = tr_wr_dec(ob, 0, ps, sc) in
      let _w3 = sys_write(1, ob, n3) + sys_write(1, " prev_bytes=", 12) in
      let n4 = tr_wr_dec(ob, 0, pb, sc) in
      let _w4 = sys_write(1, ob, n4) + sys_write(1, " freezer=", 9) in
      let _w5 = frz == 0 ? sys_write(1, "running", 7) : (frz == 1 ? sys_write(1, "frozen", 6) : sys_write(1, "unknown", 7)) in
      let _w6 = sys_write(1, " dry_run=", 9) + (dry == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, "\n", 1) in
      0 + ((_s0 + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0)
    )
  );

/// CLI handler for --usage-graph-phase-a [--dry-run] [--check-root <dir>].
effect(mmap, fs_ro, openat, read, write, close, getdents64) fn tr_do_usage_graph_phase_a(argc:int) -> int =
  let ug = sys_mmap_rw(1572864) in
  let _init = buf_set_u64(ug, 0, 2) + buf_set_u64(ug, 8, argc) + buf_set_u64(ug, 16, 0) +
              buf_set_u64(ug, 24, 0) + buf_set_u64(ug, 32, 0) + buf_set_u64(ug, 40, 0) in
  let _pa = iterate(ug_parse_step, 16, ug + (_init & 0), 0) in
  let err = buf_u64(ug, 40) in
  err != 0 ? (
    err + (sys_write(2, "WHAT: invalid arguments\nWHY: bad flag or missing --check-root value\nFIX: use --usage-graph-phase-a [--dry-run] [--check-root <dir>]\n", 136) & 0)
  ) : (
    let sc = ug + 4608 in
    let rel = ug + 5632 in
    let _rp = buf_u64(ug, 24) == 0 ? (
      ug_p_proj_def(ug + 1024) + ug_p_etc_def(ug + 1536) + ug_p_frz_def(ug + 2048) + ug_p_st_def(ug + 2560)
    ) : (
      let rb = buf_u64(ug, 32) in
      let rl = cl_slen(rb) in
      let _a = ug_p_proj_rel(rel) + ug_cat(ug + 1024, rb, rl, rel, sc) in
      let _b = ug_p_etc_rel(rel) + ug_cat(ug + 1536, rb, rl, rel, sc) in
      let _c = ug_p_frz_rel(rel) + ug_cat(ug + 2048, rb, rl, rel, sc) in
      let _d = ug_p_st_rel(rel) + ug_cat(ug + 2560, rb, rl, rel, sc) in
      (_a + _b + _c + _d) & 0
    ) in
    ug_exec_phase_a(ug + ((_pa + _rp) & 0), buf_u64(ug, 16), 1)
  );

/// Write bytes to a new file (O_CREAT|O_WRONLY|O_TRUNC|O_NOFOLLOW). Returns 1 on success.
effect(mmap, fs_rw, openat, write, close) fn ug_st_write(p:int, data:int, n:int) -> int =
  let fd = sys_openat(0 - 100, p, 131649, 420) in
  fd < 0 ? 0 : (
    let nw = sys_write(fd, data, n) in
    let _cl = sys_close(fd) in
    nw == n ? (1 + (_cl & 0)) : (0 + (_cl & 0))
  );

/// Self-test for --usage-graph-phase-a in an isolated /tmp directory.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64) fn tr_do_usage_graph_phase_a_selftest() -> int =
  let ug = sys_mmap_rw(1572864) in
  let sc = ug + 4608 in
  let lit = ug + 6656 in
  let root = ug + 7168 in
  let d1 = ug + 7424 in
  let d2 = ug + 7680 in
  let d3 = ug + 7936 in
  let d4 = ug + 8192 in
  let d5 = ug + 8448 in
  let d6 = ug + 8704 in
  let f1 = ug + 8960 in
  let f2 = ug + 9216 in
  let f3 = ug + 9472 in
  let txt = ug + 10240 in
  let p0 = ug_st_prefix(root) in
  let rl = tr_wr_dec(root, p0, sys_getpid(), sc) in
  let _rz = buf_set_byte(root, rl, 0) in
  let _a1 = ug_p_proj_rel(lit) + ug_cat(ug + 1024, root, rl, lit, sc) in
  let _a2 = ug_p_etc_rel(lit) + ug_cat(ug + 1536, root, rl, lit, sc) in
  let _a3 = ug_p_frz_rel(lit) + ug_cat(ug + 2048, root, rl, lit, sc) in
  let _a4 = ug_p_st_rel(lit) + ug_cat(ug + 2560, root, rl, lit, sc) in
  let _m0 = sys_mkdir(root, 448) in
  let _m1 = ug_st_s_srv(lit) + ug_cat(d1, root, rl, lit, sc) + sys_mkdir(d1, 448) + sys_mkdir(ug + 1024, 448) in
  let _m2 = ug_st_s_etc(lit) + ug_cat(d2, root, rl, lit, sc) + sys_mkdir(d2, 448) +
            ug_st_s_sysd(lit) + ug_cat(d3, root, rl, lit, sc) + sys_mkdir(d3, 448) +
            sys_mkdir(ug + 1536, 448) in
  let pl = cl_slen(ug + 1024) in
  let _m3 = ug_st_s_alpha(lit) + ug_cat(d4, ug + 1024, pl, lit, sc) + sys_mkdir(d4, 448) in
  let _m4 = ug_st_s_beta(lit) + ug_cat(d5, ug + 1024, pl, lit, sc) + sys_mkdir(d5, 448) in
  let _s1 = ug_st_s_symdir(lit) + ug_cat(f1, ug + 1024, pl, lit, sc) + sys_symlink(d4, f1) in
  let _m5 = ug_st_s_tw(lit) + ug_cat(d6, ug + 1536, cl_slen(ug + 1536), lit, sc) + sys_mkdir(d6, 448) in
  let d6l = cl_slen(d6) in
  let _s2 = ug_st_s_at(lit) + ug_cat(f2, d6, d6l, lit, sc) + sys_symlink(d4, f2) in
  let _s3 = ug_st_s_bs(lit) + ug_cat(f3, d6, d6l, lit, sc) + sys_symlink(d4, f3) in
  let _w1 = buf_set_byte(txt, 0, 48) + buf_set_byte(txt, 1, 10) + ug_st_write(ug + 2048, txt, 2) in
  let jlen = ug_st_s_json(txt) in
  let _w2 = ug_st_write(ug + 2560, txt, jlen) in
  let rc = ug_exec_phase_a(ug + ((_rz + _a1 + _a2 + _a3 + _a4 + _m0 + _m1 + _m2 + _m3 + _m4 + _s1 + _m5 + _s2 + _s3 + _w1 + _w2) & 0), 1, 0) in
  let np = buf_u64(ug, 400) in
  let nw = buf_u64(ug, 408) in
  let ps = buf_u64(ug, 416) in
  let frz = buf_u64(ug, 432) in
  let _cl = sys_unlinkat(0 - 100, f2, 0) + sys_unlinkat(0 - 100, f3, 0) +
            sys_unlinkat(0 - 100, d6, 512) + sys_unlinkat(0 - 100, ug + 1536, 512) +
            sys_unlinkat(0 - 100, d3, 512) + sys_unlinkat(0 - 100, d2, 512) +
            sys_unlinkat(0 - 100, f1, 0) + sys_unlinkat(0 - 100, d4, 512) +
            sys_unlinkat(0 - 100, d5, 512) + sys_unlinkat(0 - 100, ug + 1024, 512) +
            sys_unlinkat(0 - 100, d1, 512) + sys_unlinkat(0 - 100, ug + 2048, 0) +
            sys_unlinkat(0 - 100, ug + 2560, 0) + sys_unlinkat(0 - 100, root, 512) in
  let ok = (rc == 0 && np == 2 && nw == 2 && ps == 1 && frz == 0) ? 1 : 0 in
  ok == 1 ? (
    0 + ((sys_write(1, "USAGE_GRAPH_PHASE_A_SELFTEST=PASS\n", 34) + _cl) & 0)
  ) : (
    let ob = ug + 6144 in
    let _e1 = sys_write(2, "USAGE_GRAPH_PHASE_A_SELFTEST=FAIL np=", 37) in
    let _e2 = sys_write(2, ob, tr_wr_dec(ob, 0, np, sc)) + sys_write(2, " nw=", 4) in
    let _e3 = sys_write(2, ob, tr_wr_dec(ob, 0, nw, sc)) + sys_write(2, " ps=", 4) in
    let _e4 = sys_write(2, ob, tr_wr_dec(ob, 0, ps, sc)) + sys_write(2, " frz=", 5) in
    let _e5 = sys_write(2, ob, tr_wr_dec(ob, 0, frz, sc)) + sys_write(2, "\n", 1) in
    1 + ((_e1 + _e2 + _e3 + _e4 + _e5 + _cl) & 0)
  );


// === --omniroute-db-plan & --omniroute-hc-eval (pure-GS zero-libc P1 ports) ===
/// Return 1 if CLI arg matches "--omniroute-db-plan".

// === Usage Graph Phase B (read-only zero-libc sampler) ===
/// Exact CLI flag check for --usage-graph-phase-b.
effect(mmap) fn ugb_eq_flag(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 3271134372601081133 && buf_u64(p, 8) == 7525564903921381991 && tr_ub(p, 16) == 97 && tr_ub(p, 17) == 115 && tr_ub(p, 18) == 101 && tr_ub(p, 19) == 45 && tr_ub(p, 20) == 98 && tr_ub(p, 21) == 0 ? 1 : 0);
/// Exact CLI flag check for --usage-graph-phase-b-selftest.
effect(mmap) fn ugb_eq_selftest(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 3271134372601081133 && buf_u64(p, 8) == 7525564903921381991 && buf_u64(p, 16) == 7310236519844115297 && tr_ub(p, 24) == 108 && tr_ub(p, 25) == 102 && tr_ub(p, 26) == 116 && tr_ub(p, 27) == 101 && tr_ub(p, 28) == 115 && tr_ub(p, 29) == 116 && tr_ub(p, 30) == 0 ? 1 : 0);
/// Write workspace ELF path literal into buffer.
effect(mmap) fn ugb_w_ws_elf(d:int) -> int = ((buf_set_u64(d, 0, 8243121340625743663) + buf_set_u64(d, 8, 8245937480771200374) + buf_set_u64(d, 16, 7074982834416740193) + buf_set_u64(d, 24, 6873451201848897129) + buf_set_u64(d, 32, 7161128523522010999) + buf_set_u64(d, 40, 3347132607453683557) + buf_set_u64(d, 48, 6712421)) & 0) + 51;
/// Write workspace CLI argument literal into buffer.
effect(mmap) fn ugb_w_ws_arg(d:int) -> int = ((buf_set_u64(d, 0, 8386094384959873379) + buf_set_u64(d, 8, 32484471381962085)) & 0) + 15;
/// Write default /proc root path literal into buffer.
effect(mmap) fn ugb_w_proc_def(d:int) -> int = ((buf_set_u64(d, 0, 427071533103)) & 0) + 5;
/// Write relative proc path literal into buffer.
effect(mmap) fn ugb_w_proc_rel(d:int) -> int = ((buf_set_u64(d, 0, 427071533103)) & 0) + 5;
/// Write cgroup file suffix literal into buffer.
effect(mmap) fn ugb_w_cg_sfx(d:int) -> int = ((buf_set_u64(d, 0, 31654318912791343)) & 0) + 7;
/// Write cwd symlink suffix literal into buffer.
effect(mmap) fn ugb_w_cwd_sfx(d:int) -> int = ((buf_set_u64(d, 0, 1685545775)) & 0) + 4;
/// Write fd directory suffix literal into buffer.
effect(mmap) fn ugb_w_fd_sfx(d:int) -> int = ((buf_set_u64(d, 0, 6579759)) & 0) + 3;
/// Match exact MAINT_UNIT_RE from usage-graph.py.
effect(mmap) fn ugb_is_maint_unit(p:int, n:int) -> int =
  (n >= 18 ? ((buf_u64(p, 0) == 8299415468418164083 && buf_u64(p, 8) == 7434710054549483380 && tr_ub(p, 16) == 99 && tr_ub(p, 17) == 45) ? 1 : 0) : 0) == 1 ? 1 : (
  (n >= 19 ? ((buf_u64(p, 0) == 7017282731934507885 && buf_u64(p, 8) == 8675390231097009511 && tr_ub(p, 16) == 101 && tr_ub(p, 17) == 99 && tr_ub(p, 18) == 45) ? 1 : 0) : 0) == 1 ? 1 : (
  (n >= 21 ? ((buf_u64(p, 0) == 7017282731934507885 && buf_u64(p, 8) == 8462032198750332263 && tr_ub(p, 16) == 116 && tr_ub(p, 17) == 112 && tr_ub(p, 18) == 117 && tr_ub(p, 19) == 116 && tr_ub(p, 20) == 45) ? 1 : 0) : 0) == 1 ? 1 : (
  (n >= 15 ? (tr_ub(p, n - 15) == 99 && tr_ub(p, n - 14) == 108 && tr_ub(p, n - 13) == 101 && tr_ub(p, n - 12) == 97 && tr_ub(p, n - 11) == 110 && tr_ub(p, n - 10) == 117 && tr_ub(p, n - 9) == 112 && tr_ub(p, n - 8) == 46 && tr_ub(p, n - 7) == 115 && tr_ub(p, n - 6) == 101 && tr_ub(p, n - 5) == 114 && tr_ub(p, n - 4) == 118 && tr_ub(p, n - 3) == 105 && tr_ub(p, n - 2) == 99 && tr_ub(p, n - 1) == 101 ? 1 : 0) : 0) == 1 ? 1 : (
  (n >= 15 ? (tr_ub(p, n - 15) == 106 && tr_ub(p, n - 14) == 97 && tr_ub(p, n - 13) == 110 && tr_ub(p, n - 12) == 105 && tr_ub(p, n - 11) == 116 && tr_ub(p, n - 10) == 111 && tr_ub(p, n - 9) == 114 && tr_ub(p, n - 8) == 46 && tr_ub(p, n - 7) == 115 && tr_ub(p, n - 6) == 101 && tr_ub(p, n - 5) == 114 && tr_ub(p, n - 4) == 118 && tr_ub(p, n - 3) == 105 && tr_ub(p, n - 2) == 99 && tr_ub(p, n - 1) == 101 ? 1 : 0) : 0) == 1 ? 1 : (
  (n >= 17 ? (tr_ub(p, n - 17) == 114 && tr_ub(p, n - 16) == 101 && tr_ub(p, n - 15) == 116 && tr_ub(p, n - 14) == 101 && tr_ub(p, n - 13) == 110 && tr_ub(p, n - 12) == 116 && tr_ub(p, n - 11) == 105 && tr_ub(p, n - 10) == 111 && tr_ub(p, n - 9) == 110 && tr_ub(p, n - 8) == 46 && tr_ub(p, n - 7) == 115 && tr_ub(p, n - 6) == 101 && tr_ub(p, n - 5) == 114 && tr_ub(p, n - 4) == 118 && tr_ub(p, n - 3) == 105 && tr_ub(p, n - 2) == 99 && tr_ub(p, n - 1) == 101 ? 1 : 0) : 0) == 1 ? 1 : (
  (n >= 10 ? (tr_ub(p, n - 10) == 103 && tr_ub(p, n - 9) == 99 && tr_ub(p, n - 8) == 46 && tr_ub(p, n - 7) == 115 && tr_ub(p, n - 6) == 101 && tr_ub(p, n - 5) == 114 && tr_ub(p, n - 4) == 118 && tr_ub(p, n - 3) == 105 && tr_ub(p, n - 2) == 99 && tr_ub(p, n - 1) == 101 ? 1 : 0) : 0) == 1 ? 1 : 0))))));

/// Advance digit-check loop over one byte.
effect(mmap) fn ugb_dig_step(st:int, i:int, _u:int) -> int =
  let n = buf_u64(st, 8) in
  i >= n ? st : (
    let ch = tr_ub(buf_u64(st, 0), i) in
    let _s = (ch < 48 || ch > 57) ? buf_set_u64(st, 16, 0) : 0 in
    st + (_s & 0)
  );

/// Return 1 if byte range consists solely of ASCII digits.
effect(mmap) fn ugb_is_digits(p:int, n:int, st:int) -> int =
  n <= 0 || n > 12 ? 0 : (
    let _i = buf_set_u64(st, 0, p) + buf_set_u64(st, 8, n) + buf_set_u64(st, 16, 1) in
    let _r = iterate(ugb_dig_step, 12, st + (_i & 0), 0) in
    buf_u64(st, 16) + (_r & 0)
  );

/// Return 1 if resolved path is under /srv/projects/, /a0/usr/projects/, or /srv/worktrees/.
effect(mmap) fn ugb_is_monitored_ref(p:int, n:int) -> int =
  let n2 = n >= 10 ? ((tr_ub(p, n - 10) == 32 && tr_ub(p, n - 9) == 40 && tr_ub(p, n - 8) == 100 && tr_ub(p, n - 1) == 41) ? (n - 10) : n) : n in
  (n2 >= 14 ? ((buf_u64(p, 0) == 8030604434708001583 && tr_ub(p, 8) == 106 && tr_ub(p, 9) == 101 && tr_ub(p, 10) == 99 && tr_ub(p, 11) == 116 && tr_ub(p, 12) == 115 && tr_ub(p, 13) == 47) ? 1 : 0) : 0) == 1 ? 1 : (
  (n2 >= 17 ? ((buf_u64(p, 0) == 3418922014267695407 && buf_u64(p, 8) == 8319383698888684144 && tr_ub(p, 16) == 47) ? 1 : 0) : 0) == 1 ? 1 : (
  (n2 >= 15 ? ((buf_u64(p, 0) == 8245940488473047855 && tr_ub(p, 8) == 107 && tr_ub(p, 9) == 116 && tr_ub(p, 10) == 114 && tr_ub(p, 11) == 101 && tr_ub(p, 12) == 101 && tr_ub(p, 13) == 115 && tr_ub(p, 14) == 47) ? 1 : 0) : 0) == 1 ? 1 : 0));

/// Locate next newline byte in cgroup buffer.
effect(mmap) fn ugb_cg_nl_step(st:int, i:int, _u:int) -> int =
  let n = buf_u64(st, 8) in
  let done = buf_u64(st, 16) in
  done != 0 || i >= n ? st : (
    let ch = tr_ub(buf_u64(st, 0), i) in
    let _s = ch == 10 ? buf_set_u64(st, 16, 1) : (
      let _sl = ch == 47 ? buf_set_u64(st, 24, i + 1) : 0 in
      buf_set_u64(st, 32, i + 1) + (_sl & 0)
    ) in
    st + (_s & 0)
  );

/// Copy cgroup line slice into output buffer.
effect(mmap) fn ugb_cg_cp_step(st:int, i:int, _u:int) -> int =
  let clen = buf_u64(st, 40) in
  let _s = i >= clen ? 0 : tr_sb(buf_u64(st, 48), i, tr_ub(buf_u64(st, 0), buf_u64(st, 24) + i)) in
  st + (_s & 0);

/// Extract systemd unit basename from first line of /proc/<pid>/cgroup.
effect(mmap) fn ugb_extract_cg_unit(buf:int, blen:int, dst:int, st:int) -> int =
  blen <= 0 ? 0 : (
    let _i = buf_set_u64(st, 0, buf) + buf_set_u64(st, 8, blen) + buf_set_u64(st, 16, 0) +
             buf_set_u64(st, 24, 0) + buf_set_u64(st, 32, 0) + buf_set_u64(st, 48, dst) in
    let _f = iterate(ugb_cg_nl_step, 512, st + (_i & 0), 0) in
    let start = buf_u64(st, 24) in
    let endp = buf_u64(st, 32) in
    let raw_len = endp - start in
    let clen = raw_len > 120 ? 120 : (raw_len < 0 ? 0 : raw_len) in
    let _s = buf_set_u64(st, 40, clen) in
    let _c = iterate(ugb_cg_cp_step, 128, st + ((_f + _s) & 0), 0) in
    let _z = buf_set_byte(dst, clen, 0) in
    clen + ((_c + _z) & 0)
  );

/// Count leading-slash workspace candidate lines in buffer.
effect(mmap) fn ugb_cnt_ws_step(st:int, i:int, _u:int) -> int =
  let n = buf_u64(st, 8) in
  i >= n ? st : (
    let b = buf_u64(st, 0) in
    let ch = tr_ub(b, i) in
    let at_sol = buf_u64(st, 16) in
    let _s = at_sol == 1 ? (
      let _c = ch == 47 ? buf_set_u64(st, 24, buf_u64(st, 24) + 1) : 0 in
      buf_set_u64(st, 16, ch == 10 ? 1 : 0) + (_c & 0)
    ) : (
      buf_set_u64(st, 16, ch == 10 ? 1 : 0) & 0
    ) in
    st + (_s & 0)
  );

/// Run workspace candidate helper subprocess and capture output.
effect(mmap, fs_ro, openat, read, write, close, proc, fork, dup2, execve, wait4) fn ugb_run_ws_candidates(ug:int, bin_p:int, arg_p:int, obuf:int, ocap:int, sc:int) -> int =
  let pfds = sc in
  let prc = sys_pipe2(pfds, 0) in
  prc < 0 ? 0 : (
    let pr = buf_u64(pfds, 0) & 4294967295 in
    let pw = (buf_u64(pfds, 0) >> 32) & 4294967295 in
    let argv = sc + 32 in
    let envp = sc + 64 in
    let _av = buf_set_u64(argv, 0, bin_p) + buf_set_u64(argv, 8, arg_p) + buf_set_u64(argv, 16, 0) + buf_set_u64(envp, 0, 0) in
    let pid = sys_fork() + (_av & 0) in
    pid < 0 ? (0 + ((sys_close(pr) + sys_close(pw)) & 0)) : (
      pid == 0 ? (
        let _cr = sys_close(pr) in
        let _d1 = sys_dup2(pw + (_cr & 0), 1) in
        let _cw = sys_close(pw + (_d1 & 0)) in
        let _ex = sys_execve(bin_p + (_cw & 0), argv, envp) in
        let _e = sys_exit(127 + (_ex & 0)) in
        0
      ) : (
        let _cw = sys_close(pw) in
        let nr = sys_read(pr + (_cw & 0), obuf, ocap - 1) in
        let _cr = sys_close(pr) in
        let wstat = sc + 80 in
        let _wp = sys_wait4(pid, wstat, 0, 0) in
        let ecode = ((buf_u64(wstat, 0) & 4294967295) >> 8) & 255 in
        (nr <= 0 || ecode != 0) ? (0 + ((_cr + _wp) & 0)) : (
          let st = sc + 96 in
          let _z = buf_set_byte(obuf, nr, 0) + buf_set_u64(st, 0, obuf) + buf_set_u64(st, 8, nr) + buf_set_u64(st, 16, 1) + buf_set_u64(st, 24, 0) in
          let _c = iterate(ugb_cnt_ws_step, 4096, st + ((_z + _cr + _wp) & 0), 0) in
          buf_u64(st, 24) + (_c & 0)
        )
      )
    )
  );

/// Process one proc fd directory entry for graph references.
effect(mmap, readlink) fn ugb_fd_ent_step(ug:int, _k:int, _u:int) -> int =
  let st = ug + 68352 in
  let dn = buf_u64(st, 80) in
  let pos = buf_u64(st, 88) in
  let seen = buf_u64(st, 96) in
  (pos >= dn || seen >= 512) ? ug : (
    let ent = ug + 32768 + pos in
    let reclen = tr_u16(ent, 16) in
    reclen <= 0 ? (ug + (buf_set_u64(st, 88, dn) & 0)) : (
      let np = buf_set_u64(st, 88, pos + reclen) in
      let nm = ent + 19 in
      let nl = cl_slen(nm) in
      ug_is_dot(nm, nl) == 1 ? (ug + (np & 0)) : (
        let _ns = buf_set_u64(st, 96, seen + 1) in
        let base = ug + 66048 in
        let bl = cl_slen(base) in
        let lp = ug + 66560 in
        let _jn = ug_join(lp, base, bl, nm, nl, ug + 68928) in
        let lbuf = ug + 67840 in
        let rn = sys_readlink(lp + ((np + _ns + _jn) & 0), lbuf, 511) in
        let _fi = rn > 0 ? (ugb_is_monitored_ref(lbuf, rn) == 1 ? buf_set_u64(st, 64, buf_u64(st, 64) + 1) : 0) : 0 in
        ug + (_fi & 0)
      )
    )
  );

/// Process one proc PID entry for cwd, fd, and cgroup refs.
effect(mmap, fs_ro, openat, read, close, getdents64, readlink) fn ugb_proc_ent_step(ug:int, _k:int, _u:int) -> int =
  let st = ug + 68352 in
  let dn = buf_u64(st, 8) in
  let pos = buf_u64(st, 16) in
  pos >= dn ? ug : (
    let ent = ug + 0 + pos in
    let reclen = tr_u16(ent, 16) in
    reclen <= 0 ? (ug + (buf_set_u64(st, 16, dn) & 0)) : (
      let np = buf_set_u64(st, 16, pos + reclen) in
      let nm = ent + 19 in
      let nl = cl_slen(nm) in
      ugb_is_digits(nm, nl, ug + 68608) == 0 ? (ug + (np & 0)) : (
        let _pinc = buf_set_u64(st, 40, buf_u64(st, 40) + 1) in
        let pdir = ug + 65536 in
        let pl = ug_join(pdir, buf_u64(st, 24), buf_u64(st, 32), nm, nl, ug + 68928) in
        let sub = ug + 66048 in
        let sfx = ug + 68864 in
        let _cs = ugb_w_cg_sfx(sfx) + ug_cat(sub, pdir, pl, sfx, ug + 68928) in
        let cfd = sys_openat(0 - 100, sub + ((np + _pinc + _cs) & 0), 131072, 0) in
        let is_m = cfd < 0 ? 0 : (
          let cn = sys_read(cfd, ug + 66560, 1023) in
          let _cc = sys_close(cfd) in
          cn <= 0 ? (0 + (_cc & 0)) : (
            let ulen = ugb_extract_cg_unit(ug + 66560, cn, ug + 67584, ug + 68608) in
            ugb_is_maint_unit(ug + 67584, ulen) + (_cc & 0)
          )
        ) in
        let _done = is_m == 1 ? buf_set_u64(st, 48, buf_u64(st, 48) + 1) : (
          let _ws = ugb_w_cwd_sfx(sfx) + ug_cat(sub, pdir, pl, sfx, ug + 68928) in
          let lbuf = ug + 67840 in
          let cr = sys_readlink(sub + (_ws & 0), lbuf, 511) in
          let _cw = cr > 0 ? (ugb_is_monitored_ref(lbuf, cr) == 1 ? buf_set_u64(st, 56, buf_u64(st, 56) + 1) : 0) : 0 in
          let _fs = ugb_w_fd_sfx(sfx) + ug_cat(sub, pdir, pl, sfx, ug + 68928) in
          let fdfd = sys_openat(0 - 100, sub + ((_cw + _fs) & 0), 196608, 0) in
          fdfd < 0 ? 0 : (
            let fdn = sys_getdents64(fdfd, ug + 32768, 32768) in
            let _fcl = sys_close(fdfd) in
            fdn <= 0 ? (0 + (_fcl & 0)) : (
              let _fi = buf_set_u64(st, 80, fdn) + buf_set_u64(st, 88, 0) + buf_set_u64(st, 96, 0) in
              let _fe = iterate(ugb_fd_ent_step, 520, ug + ((_fi + _fcl) & 0), 0) in
              0 + (_fe & 0)
            )
          )
        ) in
        ug + (_done & 0)
      )
    )
  );

/// Iterate a batch of proc directory entries.
effect(mmap, fs_ro, openat, read, close, getdents64, readlink) fn ugb_proc_batch_step(ug:int, _k:int, _u:int) -> int =
  let st = ug + 68352 in
  let fd = buf_u64(st, 0) in
  let dn = sys_getdents64(fd, ug + 0, 32768) in
  dn <= 0 ? ug : (
    let _si = buf_set_u64(st, 8, dn) + buf_set_u64(st, 16, 0) in
    let _pe = iterate(ugb_proc_ent_step, 1024, ug + (_si & 0), 0) in
    ug + (_pe & 0)
  );

/// Scan /proc/<pid>/{cgroup,cwd,fd} (cap 512 fds/pid, never reads cmdline).
effect(mmap, fs_ro, openat, read, close, getdents64, readlink) fn ugb_scan_proc(ug:int, proc_root:int) -> int =
  let st = ug + 68352 in
  let _z = buf_set_u64(st, 24, proc_root) + buf_set_u64(st, 32, cl_slen(proc_root)) +
           buf_set_u64(st, 40, 0) + buf_set_u64(st, 48, 0) + buf_set_u64(st, 56, 0) + buf_set_u64(st, 64, 0) in
  let fd = sys_openat(0 - 100, proc_root + (_z & 0), 196608, 0) in
  fd < 0 ? (0 - 1) : (
    let _sf = buf_set_u64(st, 0, fd) in
    let _b = iterate(ugb_proc_batch_step, 32, ug + (_sf & 0), 0) in
    let _cl = sys_close(fd) in
    0 + ((_b + _cl) & 0)
  );

/// CLI handler for --usage-graph-phase-b [--dry-run] [--check-root <dir>].
effect(mmap, fs_ro, openat, read, write, close, getdents64, readlink, proc, fork, dup2, execve, wait4) fn tr_do_usage_graph_phase_b(argc:int) -> int =
  let ug = sys_mmap_rw(1572864) in
  let _init = buf_set_u64(ug, 0, 2) + buf_set_u64(ug, 8, argc) + buf_set_u64(ug, 16, 0) +
              buf_set_u64(ug, 24, 0) + buf_set_u64(ug, 32, 0) + buf_set_u64(ug, 40, 0) in
  let _pa = iterate(ug_parse_step, 16, ug + (_init & 0), 0) in
  let err = buf_u64(ug, 40) in
  err != 0 ? (
    err + (sys_write(2, "WHAT: invalid arguments\nWHY: bad flag or missing --check-root value\nFIX: use --usage-graph-phase-b [--dry-run] [--check-root <dir>]\n", 136) & 0)
  ) : (
    let sc = ug + 4608 in
    let rel = ug + 5632 in
    let is_custom = buf_u64(ug, 24) in
    let pbb = sys_mmap_rw(131072) in
    let proc_root = pbb + 69632 in
    let _rp = is_custom == 0 ? (
      ug_p_proj_def(ug + 1024) + ug_p_etc_def(ug + 1536) + ug_p_frz_def(ug + 2048) + ug_p_st_def(ug + 2560) + ugb_w_proc_def(proc_root)
    ) : (
      let rb = buf_u64(ug, 32) in
      let rl = cl_slen(rb) in
      let _a = ug_p_proj_rel(rel) + ug_cat(ug + 1024, rb, rl, rel, sc) in
      let _b = ug_p_etc_rel(rel) + ug_cat(ug + 1536, rb, rl, rel, sc) in
      let _c = ug_p_frz_rel(rel) + ug_cat(ug + 2048, rb, rl, rel, sc) in
      let _d = ug_p_st_rel(rel) + ug_cat(ug + 2560, rb, rl, rel, sc) in
      let _e = ugb_w_proc_rel(rel) + ug_cat(proc_root, rb, rl, rel, sc) in
      (_a + _b + _c + _d + _e) & 0
    ) in
    let rc_a = ug_exec_phase_a(ug + ((_pa + _rp) & 0), buf_u64(ug, 16), 0) in
    rc_a != 0 ? rc_a : (
      let ws_elf = pbb + 70144 in
      let ws_arg = pbb + 70656 in
      let _we = ugb_w_ws_elf(ws_elf) + ugb_w_ws_arg(ws_arg) in
      let wsc = is_custom == 1 ? 0 : ugb_run_ws_candidates(pbb, ws_elf + (_we & 0), ws_arg, pbb + 71680, 16384, pbb + 88064) in
      let prc = ugb_scan_proc(pbb, proc_root) in
      let st = pbb + 68352 in
      let np = buf_u64(ug, 400) in
      let nw = buf_u64(ug, 408) in
      let ps = buf_u64(ug, 416) in
      let pb = buf_u64(ug, 424) in
      let frz = buf_u64(ug, 432) in
      let dry = buf_u64(ug, 16) in
      let ob = ug + 6144 in
      let _o0 = sys_write(1, "USAGE_GRAPH_PHASE_B ok=true proj_dirs=", 38) in
      let _o1 = sys_write(1, ob, tr_wr_dec(ob, 0, np, sc)) + sys_write(1, " ws_candidates=", 15) in
      let _o2 = sys_write(1, ob, tr_wr_dec(ob, 0, wsc, sc)) + sys_write(1, " total_nodes=", 13) in
      let _o3 = sys_write(1, ob, tr_wr_dec(ob, 0, np + wsc, sc)) + sys_write(1, " wants_links=", 13) in
      let _o4 = sys_write(1, ob, tr_wr_dec(ob, 0, nw, sc)) + sys_write(1, " prev_seen=", 11) in
      let _o5 = sys_write(1, ob, tr_wr_dec(ob, 0, ps, sc)) + sys_write(1, " prev_bytes=", 12) in
      let _o6 = sys_write(1, ob, tr_wr_dec(ob, 0, pb, sc)) + sys_write(1, " freezer=", 9) in
      let _o7 = frz == 0 ? sys_write(1, "running", 7) : (frz == 1 ? sys_write(1, "frozen", 6) : sys_write(1, "unknown", 7)) in
      let _o8 = sys_write(1, " pids=", 6) + sys_write(1, ob, tr_wr_dec(ob, 0, buf_u64(st, 40), sc)) in
      let _o9 = sys_write(1, " maint_pids=", 12) + sys_write(1, ob, tr_wr_dec(ob, 0, buf_u64(st, 48), sc)) in
      let _oa = sys_write(1, " cwd_refs=", 10) + sys_write(1, ob, tr_wr_dec(ob, 0, buf_u64(st, 56), sc)) in
      let _ob = sys_write(1, " fd_refs=", 9) + sys_write(1, ob, tr_wr_dec(ob, 0, buf_u64(st, 64), sc)) in
      let _oc = sys_write(1, " dry_run=", 9) + (dry == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, "\n", 1) in
      0 + ((prc + _o0 + _o1 + _o2 + _o3 + _o4 + _o5 + _o6 + _o7 + _o8 + _o9 + _oa + _ob + _oc) & 0)
    )
  );

/// Self-test for --usage-graph-phase-b pure classifiers and cgroup extractor.
effect(mmap, write) fn tr_do_usage_graph_phase_b_selftest() -> int =
  let mem = sys_mmap_rw(16384) in
  let b = mem in
  let dst = mem + 2048 in
  let st = mem + 4096 in
  let _m1 = buf_set_u64(b, 0, 8299415468418164083) + buf_set_u64(b, 8, 7434710054549483380) + buf_set_u64(b, 16, 11619) in
  let ok_m1 = ugb_is_maint_unit(b, 18 + (_m1 & 0)) in
  let _m2 = buf_set_u64(b, 0, 8534995789195210598) + buf_set_u64(b, 8, 6644585) in
  let ok_m2 = ugb_is_maint_unit(b, 11 + (_m2 & 0)) == 0 ? 1 : 0 in
  let _r1 = buf_set_u64(b, 0, 8030604434708001583) + buf_set_u64(b, 8, 27355245661349226) + buf_set_u64(b, 16, 0) in
  let ok_r1 = ugb_is_monitored_ref(b, 15 + (_r1 & 0)) in
  let _r2 = buf_set_u64(b, 0, 8314049735936992559) + buf_set_u64(b, 8, 6584179) in
  let ok_r2 = ugb_is_monitored_ref(b, 11 + (_r2 & 0)) == 0 ? 1 : 0 in
  let _d2 = buf_set_byte(b, 0, 49) + buf_set_byte(b, 1, 50) + buf_set_byte(b, 2, 51) + buf_set_byte(b, 3, 0) in
  let ok_d1 = ugb_is_digits(b, 3 + (_d2 & 0), st) in
  let _d3 = buf_set_byte(b, 0, 49) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 0) in
  let ok_d2 = ugb_is_digits(b, 2 + (_d3 & 0), st) == 0 ? 1 : 0 in
  let _cg = buf_set_byte(b, 0, 48) + buf_set_byte(b, 1, 58) + buf_set_byte(b, 2, 58) + buf_set_byte(b, 3, 47) + buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 46) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 10) in
  let cl = ugb_extract_cg_unit(b, 8 + (_cg & 0), dst, st) in
  let ok_cg = (cl == 3 && tr_ub(dst, 0) == 102 && tr_ub(dst, 1) == 46 && tr_ub(dst, 2) == 115) ? 1 : 0 in
  let ok = (ok_m1 == 1 && ok_m2 == 1 && ok_r1 == 1 && ok_r2 == 1 && ok_d1 == 1 && ok_d2 == 1 && ok_cg == 1) ? 1 : 0 in
  ok == 1 ? (0 + (sys_write(1, "USAGE_GRAPH_PHASE_B_SELFTEST=PASS\n", 34) & 0)) : (1 + (sys_write(2, "USAGE_GRAPH_PHASE_B_SELFTEST=FAIL\n", 34) & 0));


// === --usage-graph-phase-c & --usage-graph-phase-c-selftest (pure-GS zero-libc schema-v1 JSON atomic writer) ===
/// Write static JSON fields for a single node object.
effect(mmap) fn ugc_w_node_tail(d:int, o:int) -> int = o + 191 + ((buf_set_u64(d, o + 0, 8030594761032940066) + buf_set_u64(d, o + 8, 3196811615747141749) + buf_set_u64(d, o + 16, 7955997369423586082) + buf_set_u64(d, o + 24, 3196811615747142245) + buf_set_u64(d, o + 32, 7018360988960253986) + buf_set_u64(d, o + 40, 8390039126797546348) + buf_set_u64(d, o + 48, 8317708103145845343) + buf_set_u64(d, o + 56, 8027703909728074274) + buf_set_u64(d, o + 64, 7164780001436594805) + buf_set_u64(d, o + 72, 4189031985180794725) + buf_set_u64(d, o + 80, 7020023493356713326) + buf_set_u64(d, o + 88, 6876545167443063923) + buf_set_u64(d, o + 96, 3475127894209949797) + buf_set_u64(d, o + 104, 8391157647779049518) + buf_set_u64(d, o + 112, 8391718408426976095) + buf_set_u64(d, o + 120, 3201052686769857123) + buf_set_u64(d, o + 128, 7449340160881291298) + buf_set_u64(d, o + 136, 2482453668317126501) + buf_set_u64(d, o + 144, 7959305489629458490) + buf_set_u64(d, o + 152, 3196811615747142761) + buf_set_u64(d, o + 160, 7366237993983637282) + buf_set_u64(d, o + 168, 7023119717983546465) + buf_set_u64(d, o + 176, 8030869648870174066) + buf_set_u64(d, o + 184, 35287018487575406)) & 0);

/// Write JSON header up to gc_slice_freezer value.
effect(mmap) fn ugc_w_hdr(d:int, o:int) -> int = o + 56 + ((buf_set_u64(d, o + 0, 8243112767786328699) + buf_set_u64(d, o + 8, 8458923574048799266) + buf_set_u64(d, o + 16, 8313484861938884978) + buf_set_u64(d, o + 24, 4189037478594700133) + buf_set_u64(d, o + 32, 6873450852765412912) + buf_set_u64(d, o + 40, 8243381057012460659) + buf_set_u64(d, o + 48, 2466321620662904165)) & 0);

/// Write JSON generated_epoch key.
effect(mmap) fn ugc_w_mid1(d:int, o:int) -> int = o + 20 + ((buf_set_u64(d, o + 0, 8243116074772605986) + buf_set_u64(d, o + 8, 8030029595982263393) + buf_set_u64(d, o + 16, 975333475)) & 0);

/// Write JSON generated_utc, hot_nodes, node_count prefix.
effect(mmap) fn ugc_w_mid2(d:int, o:int) -> int = o + 47 + ((buf_set_u64(d, o + 0, 7021786293846090284) + buf_set_u64(d, o + 8, 2477952267444315508) + buf_set_u64(d, o + 16, 8390039126793134650) + buf_set_u64(d, o + 24, 4189037482721898079) + buf_set_u64(d, o + 32, 6874010836002810928) + buf_set_u64(d, o + 40, 16363432113958755)) & 0);

/// Write JSON nodes object opening.
effect(mmap) fn ugc_w_mid3(d:int, o:int) -> int = o + 10 + ((buf_set_u64(d, o + 0, 2482439301651898924) + buf_set_u64(d, o + 8, 31546)) & 0);

/// Write JSON notes and project_root prefix.
effect(mmap) fn ugc_w_mid4(d:int, o:int) -> int = o + 56 + ((buf_set_u64(d, o + 0, 8315180308947414141) + buf_set_u64(d, o + 8, 7310034269648927266) + buf_set_u64(d, o + 16, 8314041217892706093) + buf_set_u64(d, o + 24, 7307199741524389221) + buf_set_u64(d, o + 32, 3196748906334347629) + buf_set_u64(d, o + 40, 8386658438904705058) + buf_set_u64(d, o + 48, 2466321629419893343)) & 0);

/// Write JSON schema, units, warm_nodes, workspace_candidates opening.
effect(mmap) fn ugc_w_mid5(d:int, o:int) -> int = o + 87 + ((buf_set_u64(d, o + 0, 7310590632427400226) + buf_set_u64(d, o + 8, 7310028700184310883) + buf_set_u64(d, o + 16, 8879447494333327718) + buf_set_u64(d, o + 24, 7882821499124591741) + buf_set_u64(d, o + 32, 7959305489647018593) + buf_set_u64(d, o + 40, 3205853999373972585) + buf_set_u64(d, o + 48, 8029460109323237154) + buf_set_u64(d, o + 56, 2462396122509043044) + buf_set_u64(d, o + 64, 7161128523522010999) + buf_set_u64(d, o + 72, 7235424701590495077) + buf_set_u64(d, o + 80, 34685341774738529)) & 0);

/// Write JSON freezer state running.
effect(mmap) fn ugc_w_run(d:int, o:int) -> int = o + 7 + ((buf_set_u64(d, o + 0, 29113321704551794)) & 0);

/// Write JSON freezer state frozen.
effect(mmap) fn ugc_w_frz(d:int, o:int) -> int = o + 6 + ((buf_set_u64(d, o + 0, 121382124876390)) & 0);

/// Write JSON freezer state unknown.
effect(mmap) fn ugc_w_unk(d:int, o:int) -> int = o + 7 + ((buf_set_u64(d, o + 0, 31093567915781749)) & 0);

/// Return 1 if CLI arg matches "--usage-graph-phase-c".
effect(mmap) fn ugc_eq_flag(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 3271134372601081133 && buf_u64(p, 8) == 7525564903921381991 && tr_ub(p, 16) == 97 && tr_ub(p, 17) == 115 && tr_ub(p, 18) == 101 && tr_ub(p, 19) == 45 && tr_ub(p, 20) == 99 && tr_ub(p, 21) == 0 ? 1 : 0);

/// Return 1 if CLI arg matches "--usage-graph-phase-c-selftest".
effect(mmap) fn ugc_eq_selftest(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 3271134372601081133 && buf_u64(p, 8) == 7525564903921381991 && buf_u64(p, 16) == 7310236524139082593 && tr_ub(p, 24) == 108 && tr_ub(p, 25) == 102 && tr_ub(p, 26) == 116 && tr_ub(p, 27) == 101 && tr_ub(p, 28) == 115 && tr_ub(p, 29) == 116 && tr_ub(p, 30) == 0 ? 1 : 0);

/// Return 1 if CLI arg matches "--out".
effect(mmap) fn ugc_eq_out(p:int) -> int =
  p == 0 ? 0 : (tr_ub(p, 0) == 45 && tr_ub(p, 1) == 45 && tr_ub(p, 2) == 111 && tr_ub(p, 3) == 117 && tr_ub(p, 4) == 116 && tr_ub(p, 5) == 0 ? 1 : 0);

/// Step helper copying bytes from src into dst using state struct st.
effect(mmap) fn ugc_cp_step(st:int, i:int, _u:int) -> int =
  let n = buf_u64(st, 16) in
  i >= n ? st : (
    let _w = buf_set_byte(buf_u64(st, 0), buf_u64(st, 24) + i, tr_ub(buf_u64(st, 8), i)) in
    st + (_w & 0)
  );

/// Copy n bytes from s to d+off and return new offset.
effect(mmap) fn ugc_ap_mem(d:int, off:int, s:int, n:int, st:int) -> int =
  n <= 0 ? off : (
    let _z = buf_set_u64(st, 0, d) + buf_set_u64(st, 8, s) + buf_set_u64(st, 16, n) + buf_set_u64(st, 24, off) in
    let _r = iterate(ugc_cp_step, 4096, st + (_z & 0), 0) in
    off + n + (_r & 0)
  );

/// Append a single byte b at d+off and return off+1.
effect(mmap) fn ugc_ap_b(d:int, off:int, b:int) -> int =
  off + 1 + (buf_set_byte(d, off, b) & 0);

/// Append a decimal unsigned integer v at d+off and return new offset.
effect(mmap) fn ugc_ap_dec(d:int, off:int, v:int, sc:int) -> int =
  tr_wr_dec(d, off, v, sc);

/// Append a null-terminated C string s at d+off and return new offset.
effect(mmap) fn ugc_ap_cstr(d:int, off:int, s:int, st:int) -> int =
  ugc_ap_mem(d, off, s, cl_slen(s), st);

/// Append JSON-escaped string bytes from s[0..n) to d+off and return new offset.
effect(mmap) fn ugc_esc_step(st:int, i:int, _u:int) -> int =
  let n = buf_u64(st, 16) in
  i >= n ? st : (
    let ch = tr_ub(buf_u64(st, 8), i) in
    let d = buf_u64(st, 0) in
    let off = buf_u64(st, 24) in
    let n_off = (ch == 34 || ch == 92) ? (
      let _w = buf_set_byte(d, off, 92) + buf_set_byte(d, off + 1, ch) in
      off + 2 + (_w & 0)
    ) : (
      ch < 32 ? off : (off + 1 + (buf_set_byte(d, off, ch) & 0))
    ) in
    st + (buf_set_u64(st, 24, n_off) & 0)
  );

/// Append JSON-escaped slice s[0..n) to d+off and return new offset.
effect(mmap) fn ugc_ap_esc(d:int, off:int, s:int, n:int, st:int) -> int =
  n <= 0 ? off : (
    let _z = buf_set_u64(st, 0, d) + buf_set_u64(st, 8, s) + buf_set_u64(st, 16, n) + buf_set_u64(st, 24, off) in
    let _r = iterate(ugc_esc_step, 4096, st + (_z & 0), 0) in
    buf_u64(st, 24) + (_r & 0)
  );

/// Build "<out>.tmp.<pid>\0" in dst and return length.
effect(mmap) fn ugc_build_tmp(dst:int, out_p:int, pid:int, st:int) -> int =
  let p0 = ugc_ap_cstr(dst, 0, out_p, st) in
  let p1 = ugc_ap_b(dst, p0, 46) in
  let p2 = ugc_ap_b(dst, p1, 116) in
  let p3 = ugc_ap_b(dst, p2, 109) in
  let p4 = ugc_ap_b(dst, p3, 112) in
  let p5 = ugc_ap_b(dst, p4, 46) in
  let p6 = ugc_ap_dec(dst, p5, pid, st + 64) in
  p6 + (buf_set_byte(dst, p6, 0) & 0);

/// Atomically write data[0..dlen) to dst via temp file tmp with mode 0600, fsync, and rename.
effect(mmap, fs_rw, openat, write, close) fn ugc_write_atomic(dst:int, tmp:int, data:int, dlen:int) -> int =
  let u0 = sys_unlinkat(0 - 100, tmp, 0) in
  let fd = sys_openat(0 - 100, tmp, 1 | 64 | 128 | 524288 | 131072, 384) in
  fd < 0 ? ((0 - 1) + (u0 & 0)) : (
    let w = sys_write(fd, data, dlen) in
    let fm = w == dlen ? sys_fchmod(fd, 384) : (0 - 1) in
    let fs = fm == 0 ? sys_fsync(fd) : (0 - 1) in
    let cl = sys_close(fd + ((w + fm + fs) & 0)) in
    fs != 0 ? (let u1 = sys_unlinkat(0 - 100, tmp, 0) in (0 - 1) + ((cl + u1) & 0)) : (
      let rn = sys_rename(tmp, dst) in
      rn != 0 ? (let u2 = sys_unlinkat(0 - 100, tmp, 0) in (0 - 1) + ((cl + u2) & 0)) : (0 + ((cl + rn) & 0))
    )
  );

/// Parse CLI flags for --usage-graph-phase-c into ug state struct.
effect(mmap) fn ugc_parse_step(ug:int, _k:int, _u:int) -> int =
  let i = buf_u64(ug, 0) in
  let argc = buf_u64(ug, 8) in
  let err = buf_u64(ug, 40) in
  (err != 0 || i >= argc) ? ug : (
    let ap = cli_argv_ptr(i) in
    ug_eq_dry(ap) == 1 ? (
      ug + ((buf_set_u64(ug, 16, 1) + buf_set_u64(ug, 0, i + 1)) & 0)
    ) : (
    ug_eq_root(ap) == 1 ? (
      i + 1 >= argc ? (ug + (buf_set_u64(ug, 40, 64) & 0)) : (
        ug + ((buf_set_u64(ug, 24, 1) + buf_set_u64(ug, 32, cli_argv_ptr(i + 1)) + buf_set_u64(ug, 0, i + 2)) & 0)
      )
    ) : (
    ugc_eq_out(ap) == 1 ? (
      i + 1 >= argc ? (ug + (buf_set_u64(ug, 40, 64) & 0)) : (
        ug + ((buf_set_u64(ug, 48, 1) + buf_set_u64(ug, 56, cli_argv_ptr(i + 1)) + buf_set_u64(ug, 0, i + 2)) & 0)
      )
    ) : (
      ug + (buf_set_u64(ug, 40, 64) & 0)
    )))
  );

/// Collect one directory entry name from getdents64 batch into proj_names buffer.
effect(mmap) fn ugc_pdir_ent_step(st:int, _k:int, _u:int) -> int =
  let pos = buf_u64(st, 8) in
  let n = buf_u64(st, 16) in
  pos >= n ? st : (
    let db = buf_u64(st, 24) in
    let reclen = (tr_ub(db, pos + 16) | (tr_ub(db, pos + 17) << 8)) in
    reclen <= 0 ? (st + (buf_set_u64(st, 8, n) & 0)) : (
      let dtype = tr_ub(db, pos + 18) in
      let np = db + pos + 19 in
      let nl = cl_slen(np) in
      let inc = (dtype == 4 && ug_is_dot(np, nl) == 0) ? 1 : 0 in
      let _w = inc == 1 ? (
        let nb = buf_u64(st, 32) in
        let npos = buf_u64(st, 40) in
        let ncap = buf_u64(st, 48) in
        (npos + nl + 2 < ncap) ? (
          let p1 = ugc_ap_mem(nb, npos, np, nl, st + 64) in
          let p2 = ugc_ap_b(nb, p1, 10) in
          buf_set_u64(st, 40, p2) + buf_set_u64(st, 56, buf_u64(st, 56) + 1)
        ) : 0
      ) : 0 in
      st + ((buf_set_u64(st, 8, pos + reclen) + _w) & 0)
    )
  );

/// Read one getdents64 batch from project root directory fd.
effect(mmap, fs_ro, getdents64) fn ugc_pdir_batch_step(st:int, _k:int, _u:int) -> int =
  let fd = buf_u64(st, 0) in
  let db = buf_u64(st, 24) in
  let n = sys_getdents64(fd, db, 32768) in
  n <= 0 ? st : (
    let _z = buf_set_u64(st, 8, 0) + buf_set_u64(st, 16, n) in
    let _r = iterate(ugc_pdir_ent_step, 1024, st + (_z & 0), 0) in
    st + (_r & 0)
  );

/// Scan directory dir_path and record top-level subdir names separated by LF into nbuf.
effect(mmap, fs_ro, openat, close, getdents64) fn ugc_scan_proj_names(dir_path:int, dbuf:int, nbuf:int, ncap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, dir_path, 196608, 0) in
  fd < 0 ? 0 : (
    let _z = buf_set_u64(st, 0, fd) + buf_set_u64(st, 8, 0) + buf_set_u64(st, 16, 0) +
             buf_set_u64(st, 24, dbuf) + buf_set_u64(st, 32, nbuf) + buf_set_u64(st, 40, 0) +
             buf_set_u64(st, 48, ncap) + buf_set_u64(st, 56, 0) in
    let _r = iterate(ugc_pdir_batch_step, 16, st + (_z & 0), 0) in
    let _cl = sys_close(fd) in
    buf_u64(st, 40) + ((_r + _cl) & 0)
  );

/// Emit one node JSON object entry for key k[0..kl).
effect(mmap) fn ugc_emit_node_entry(jb:int, off:int, pfx:int, pl:int, k:int, kl:int, first:int, st:int) -> int =
  let p0 = first == 1 ? off : ugc_ap_b(jb, off, 44) in
  let p1 = ugc_ap_b(jb, p0, 34) in
  let p2 = pl > 0 ? (
    let q0 = ugc_ap_esc(jb, p1, pfx, pl, st) in
    let q1 = ugc_ap_b(jb, q0, 47) in
    ugc_ap_esc(jb, q1, k, kl, st)
  ) : ugc_ap_esc(jb, p1, k, kl, st) in
  ugc_w_node_tail(jb, p2);

/// Emit all LF-delimited project dir entries from pbuf[0..plen) into nodes object.
effect(mmap) fn ugc_emit_pdir_step(ctx:int, _k:int, _u:int) -> int =
  let pos = buf_u64(ctx, 16) in
  let plen = buf_u64(ctx, 24) in
  pos >= plen ? ctx : (
    let pbuf = buf_u64(ctx, 8) in
    let nl_i = buf_u64(ctx, 32) in
    let endp = pos + nl_i in
    (endp >= plen || tr_ub(pbuf, endp) == 10) ? (
      let kl = nl_i in
      let _e = kl > 0 ? (
        let jb = buf_u64(ctx, 0) in
        let off = buf_u64(ctx, 40) in
        let pfx = buf_u64(ctx, 48) in
        let pl = buf_u64(ctx, 56) in
        let first = buf_u64(ctx, 64) in
        let noff = ugc_emit_node_entry(jb, off, pfx, pl, pbuf + pos, kl, first, ctx + 96) in
        buf_set_u64(ctx, 40, noff) + buf_set_u64(ctx, 64, 0)
      ) : 0 in
      ctx + ((buf_set_u64(ctx, 16, endp + 1) + buf_set_u64(ctx, 32, 0) + _e) & 0)
    ) : (
      ctx + (buf_set_u64(ctx, 32, nl_i + 1) & 0)
    )
  );

/// Emit workspace candidate entries (path TAB parent LF) into nodes (mode=0) or workspace_candidates (mode=1).
effect(mmap) fn ugc_emit_ws_step(ctx:int, _k:int, _u:int) -> int =
  let pos = buf_u64(ctx, 16) in
  let wlen = buf_u64(ctx, 24) in
  pos >= wlen ? ctx : (
    let wb = buf_u64(ctx, 8) in
    let i = buf_u64(ctx, 32) in
    let tab = buf_u64(ctx, 72) in
    let cur = pos + i in
    let ch = cur >= wlen ? 10 : tr_ub(wb, cur) in
    ch == 9 ? (
      ctx + ((buf_set_u64(ctx, 72, i) + buf_set_u64(ctx, 32, i + 1)) & 0)
    ) : (
    ch == 10 ? (
      let kl = tab > 0 ? tab : i in
      let _e = (kl > 0 && tr_ub(wb, pos) == 47) ? (
        let jb = buf_u64(ctx, 0) in
        let off = buf_u64(ctx, 40) in
        let first = buf_u64(ctx, 64) in
        let mode = buf_u64(ctx, 80) in
        let noff = mode == 0 ? (
          ugc_emit_node_entry(jb, off, 0, 0, wb + pos, kl, first, ctx + 96)
        ) : (
          let p0 = first == 1 ? off : ugc_ap_b(jb, off, 44) in
          let p1 = ugc_ap_b(jb, p0, 34) in
          let p2 = ugc_ap_esc(jb, p1, wb + pos, kl, ctx + 96) in
          let p3 = ugc_ap_b(jb, ugc_ap_b(jb, ugc_ap_b(jb, p2, 34), 58), 34) in
          let vl = tab > 0 ? (i - tab - 1) : 0 in
          let p4 = tab > 0 ? ugc_ap_esc(jb, p3, wb + pos + tab + 1, vl, ctx + 96) : p3 in
          ugc_ap_b(jb, p4, 34)
        ) in
        buf_set_u64(ctx, 40, noff) + buf_set_u64(ctx, 64, 0)
      ) : 0 in
      ctx + ((buf_set_u64(ctx, 16, cur + 1) + buf_set_u64(ctx, 32, 0) + buf_set_u64(ctx, 72, 0) + _e) & 0)
    ) : (
      ctx + (buf_set_u64(ctx, 32, i + 1) & 0)
    ))
  );


/// Write JSON literal fragment (36 B).
effect(mmap) fn ugd_l_n_open(d:int, o:int) -> int = o + 36 + ((buf_set_u64(d, o + 0, 8103505641674580603) + buf_set_u64(d, o + 8, 7143320738437145203) + buf_set_u64(d, o + 16, 8243116091857202799) + buf_set_u64(d, o + 24, 7503608708626784883) + tr_sb(d, o + 32, 111) + tr_sb(d, o + 33, 116) + tr_sb(d, o + 34, 34) + tr_sb(d, o + 35, 58)) & 0);
/// Write JSON literal fragment (4 B).
effect(mmap) fn ugd_l_true(d:int, o:int) -> int = o + 4 + ((tr_sb(d, o + 0, 116) + tr_sb(d, o + 1, 114) + tr_sb(d, o + 2, 117) + tr_sb(d, o + 3, 101)) & 0);
/// Write JSON literal fragment (5 B).
effect(mmap) fn ugd_l_false(d:int, o:int) -> int = o + 5 + ((tr_sb(d, o + 0, 102) + tr_sb(d, o + 1, 97) + tr_sb(d, o + 2, 108) + tr_sb(d, o + 3, 115) + tr_sb(d, o + 4, 101)) & 0);
/// Write JSON literal fragment (4 B).
effect(mmap) fn ugd_l_null(d:int, o:int) -> int = o + 4 + ((tr_sb(d, o + 0, 110) + tr_sb(d, o + 1, 117) + tr_sb(d, o + 2, 108) + tr_sb(d, o + 3, 108)) & 0);
/// Write JSON literal fragment (37 B).
effect(mmap) fn ugd_l_n_hr(d:int, o:int) -> int = o + 37 + ((buf_set_u64(d, o + 0, 7310010098865676844) + buf_set_u64(d, o + 8, 6573604485270041441) + buf_set_u64(d, o + 16, 8318840583055617117) + buf_set_u64(d, o + 24, 8313474914877797215) + tr_sb(d, o + 32, 101) + tr_sb(d, o + 33, 101) + tr_sb(d, o + 34, 110) + tr_sb(d, o + 35, 34) + tr_sb(d, o + 36, 58)) & 0);
/// Write JSON literal fragment (19 B).
effect(mmap) fn ugd_l_n_lse(d:int, o:int) -> int = o + 19 + ((buf_set_u64(d, o + 0, 8313491476053762604) + buf_set_u64(d, o + 8, 7165069112864826725) + tr_sb(d, o + 16, 104) + tr_sb(d, o + 17, 34) + tr_sb(d, o + 18, 58)) & 0);
/// Write JSON literal fragment (17 B).
effect(mmap) fn ugd_l_n_lsu(d:int, o:int) -> int = o + 17 + ((buf_set_u64(d, o + 0, 8313491476053762604) + buf_set_u64(d, o + 8, 2477952267444970853) + tr_sb(d, o + 16, 58)) & 0);
/// Write JSON literal fragment (38 B).
effect(mmap) fn ugd_l_n_pah(d:int, o:int) -> int = o + 38 + ((buf_set_u64(d, o + 0, 7016441593526755884) + buf_set_u64(d, o + 8, 8318840583059629415) + buf_set_u64(d, o + 16, 7597138411051301410) + buf_set_u64(d, o + 24, 2462445742663562100) + tr_sb(d, o + 32, 119) + tr_sb(d, o + 33, 97) + tr_sb(d, o + 34, 114) + tr_sb(d, o + 35, 109) + tr_sb(d, o + 36, 34) + tr_sb(d, o + 37, 58)) & 0);
/// Write JSON literal fragment (19 B).
effect(mmap) fn ugd_l_n_wr(d:int, o:int) -> int = o + 19 + ((buf_set_u64(d, o + 0, 8241426181140193836) + buf_set_u64(d, o + 8, 4189037521561411941) + tr_sb(d, o + 16, 91) + tr_sb(d, o + 17, 93) + tr_sb(d, o + 18, 125)) & 0);
/// Write JSON literal fragment (10 B).
effect(mmap) fn ugd_l_j_dk(d:int, o:int) -> int = o + 10 + ((buf_set_u64(d, o + 0, 8243112767786328699) + tr_sb(d, o + 8, 34) + tr_sb(d, o + 9, 58)) & 0);
/// Write JSON literal fragment (42 B).
effect(mmap) fn ugd_l_j_ds(d:int, o:int) -> int = o + 42 + ((buf_set_u64(d, o + 0, 7598805615504532012) + buf_set_u64(d, o + 8, 7957688353965436527) + buf_set_u64(d, o + 16, 7431550920760128356) + buf_set_u64(d, o + 24, 6874009710693146467) + buf_set_u64(d, o + 32, 2482157920996127334) + tr_sb(d, o + 40, 58) + tr_sb(d, o + 41, 34)) & 0);
/// Write JSON literal fragment (18 B).
effect(mmap) fn ugd_l_j_gu(d:int, o:int) -> int = o + 18 + ((buf_set_u64(d, o + 0, 7021786293846090284) + buf_set_u64(d, o + 8, 2477952267444315508) + tr_sb(d, o + 16, 58) + tr_sb(d, o + 17, 34)) & 0);
/// Write JSON literal fragment (14 B).
effect(mmap) fn ugd_l_j_hn(d:int, o:int) -> int = o + 14 + ((buf_set_u64(d, o + 0, 7953203488796847138) + tr_sb(d, o + 8, 111) + tr_sb(d, o + 9, 100) + tr_sb(d, o + 10, 101) + tr_sb(d, o + 11, 115) + tr_sb(d, o + 12, 34) + tr_sb(d, o + 13, 58)) & 0);
/// Write JSON literal fragment (14 B).
effect(mmap) fn ugd_l_j_nc(d:int, o:int) -> int = o + 14 + ((buf_set_u64(d, o + 0, 7160553414583001644) + tr_sb(d, o + 8, 111) + tr_sb(d, o + 9, 117) + tr_sb(d, o + 10, 110) + tr_sb(d, o + 11, 116) + tr_sb(d, o + 12, 34) + tr_sb(d, o + 13, 58)) & 0);
/// Write JSON literal fragment (10 B).
effect(mmap) fn ugd_l_j_nd(d:int, o:int) -> int = o + 10 + ((buf_set_u64(d, o + 0, 2482439301651898924) + tr_sb(d, o + 8, 58) + tr_sb(d, o + 9, 123)) & 0);
/// Write JSON literal fragment (29 B).
effect(mmap) fn ugd_l_j_nt(d:int, o:int) -> int = o + 29 + ((buf_set_u64(d, o + 0, 8315180308947414141) + buf_set_u64(d, o + 8, 8246128491655543330) + buf_set_u64(d, o + 16, 8030586039043451503) + tr_sb(d, o + 24, 111) + tr_sb(d, o + 25, 116) + tr_sb(d, o + 26, 34) + tr_sb(d, o + 27, 58) + tr_sb(d, o + 28, 34)) & 0);
/// Write JSON literal fragment (23 B).
effect(mmap) fn ugd_l_j_pp(d:int, o:int) -> int = o + 23 + ((buf_set_u64(d, o + 0, 7310590632427400226) + buf_set_u64(d, o + 8, 7310028700184310883) + tr_sb(d, o + 16, 102) + tr_sb(d, o + 17, 105) + tr_sb(d, o + 18, 120) + tr_sb(d, o + 19, 101) + tr_sb(d, o + 20, 115) + tr_sb(d, o + 21, 34) + tr_sb(d, o + 22, 58)) & 0);
/// Write JSON literal fragment (20 B).
effect(mmap) fn ugd_l_j_sc(d:int, o:int) -> int = o + 20 + ((buf_set_u64(d, o + 0, 7020378893159965228) + buf_set_u64(d, o + 8, 7597138411051366946) + tr_sb(d, o + 16, 116) + tr_sb(d, o + 17, 115) + tr_sb(d, o + 18, 34) + tr_sb(d, o + 19, 58)) & 0);
/// Write JSON literal fragment (14 B).
effect(mmap) fn ugd_l_j_wn(d:int, o:int) -> int = o + 14 + ((buf_set_u64(d, o + 0, 7953195804988482092) + tr_sb(d, o + 8, 111) + tr_sb(d, o + 9, 100) + tr_sb(d, o + 10, 101) + tr_sb(d, o + 11, 115) + tr_sb(d, o + 12, 34) + tr_sb(d, o + 13, 58)) & 0);
/// Write JSON literal fragment (25 B).
effect(mmap) fn ugd_l_j_wc(d:int, o:int) -> int = o + 25 + ((buf_set_u64(d, o + 0, 8102938293810176556) + buf_set_u64(d, o + 8, 7236828730661102433) + buf_set_u64(d, o + 16, 4189037482989413481) + tr_sb(d, o + 24, 123)) & 0);

/// Key literal helpers for prev JSON lookups.
effect(mmap) fn ugd_k_nodes(d:int) -> int = 5 + ((tr_sb(d,0,110)+tr_sb(d,1,111)+tr_sb(d,2,100)+tr_sb(d,3,101)+tr_sb(d,4,115)) & 0);
/// Write JSON key literal for docker usage graph node count.
effect(mmap) fn ugd_k_docker(d:int) -> int = 6 + ((tr_sb(d,0,100)+tr_sb(d,1,111)+tr_sb(d,2,99)+tr_sb(d,3,107)+tr_sb(d,4,101)+tr_sb(d,5,114)) & 0);
/// Write JSON key literal for systemd units usage graph node count.
effect(mmap) fn ugd_k_units(d:int) -> int = 5 + ((tr_sb(d,0,117)+tr_sb(d,1,110)+tr_sb(d,2,105)+tr_sb(d,3,116)+tr_sb(d,4,115)) & 0);
/// Write JSON key literal for pending-prune usage graph count.
effect(mmap) fn ugd_k_pp(d:int) -> int = 18 + ((tr_sb(d,0,112)+tr_sb(d,1,114)+tr_sb(d,2,111)+tr_sb(d,3,116)+tr_sb(d,4,101)+tr_sb(d,5,99)+tr_sb(d,6,116)+tr_sb(d,7,101)+tr_sb(d,8,100)+tr_sb(d,9,95)+tr_sb(d,10,112)+tr_sb(d,11,114)+tr_sb(d,12,101)+tr_sb(d,13,102)+tr_sb(d,14,105)+tr_sb(d,15,120)+tr_sb(d,16,101)+tr_sb(d,17,115)) & 0);
/// Write JSON key literal for hot-set usage graph count.
effect(mmap) fn ugd_k_hot(d:int) -> int = 3 + ((tr_sb(d,0,104)+tr_sb(d,1,111)+tr_sb(d,2,116)) & 0);
/// Write JSON key literal for warm-set usage graph count.
effect(mmap) fn ugd_k_warm(d:int) -> int = 4 + ((tr_sb(d,0,119)+tr_sb(d,1,97)+tr_sb(d,2,114)+tr_sb(d,3,109)) & 0);
/// Write JSON key literal for last-seen epoch usage graph field.
effect(mmap) fn ugd_k_lse(d:int) -> int = 15 + ((tr_sb(d,0,108)+tr_sb(d,1,97)+tr_sb(d,2,115)+tr_sb(d,3,116)+tr_sb(d,4,95)+tr_sb(d,5,115)+tr_sb(d,6,101)+tr_sb(d,7,101)+tr_sb(d,8,110)+tr_sb(d,9,95)+tr_sb(d,10,101)+tr_sb(d,11,112)+tr_sb(d,12,111)+tr_sb(d,13,99)+tr_sb(d,14,104)) & 0);

/// Offset-safe decimal writer (avoids tr_wr_dec 16-bit offset limit on buffers > 64 KiB).
effect(mmap) fn ugd_ap_dec(d:int, o:int, v:int, sc:int) -> int =
  o + tr_wr_dec(d + o, 0, v, sc);

/// Write zero-padded 2-digit decimal number at dst+o; return o+2.
effect(mmap) fn ugd_wr_d2(dst:int, o:int, v:int) -> int =
  let _w = tr_sb(dst, o, 48 + ((v / 10) % 10)) + tr_sb(dst, o + 1, 48 + (v % 10)) in
  (o + 2) + (_w & 0);

/// Write zero-padded 4-digit decimal number at dst+o; return o+4.
effect(mmap) fn ugd_wr_d4(dst:int, o:int, v:int) -> int =
  let _w = tr_sb(dst, o, 48 + ((v / 1000) % 10)) +
           tr_sb(dst, o + 1, 48 + ((v / 100) % 10)) +
           tr_sb(dst, o + 2, 48 + ((v / 10) % 10)) +
           tr_sb(dst, o + 3, 48 + (v % 10)) in
  (o + 4) + (_w & 0);

/// Format UTC epoch seconds as YYYY-MM-DDTHH:MM:SS+00:00 at dst+o; return o+25.
effect(mmap) fn ugd_fmt_utc(dst:int, o:int, epoch:int) -> int =
  let z0 = (epoch / 86400) + 719468 in
  let sod = epoch % 86400 in
  let era = (z0 >= 0 ? z0 : (z0 - 146096)) / 146097 in
  let doe = z0 - era * 146097 in
  let yoe = (doe - (doe / 1460) + (doe / 36524) - (doe / 146096)) / 365 in
  let y0 = yoe + era * 400 in
  let doy = doe - (365 * yoe + (yoe / 4) - (yoe / 100)) in
  let mp = (5 * doy + 2) / 153 in
  let d = doy - ((153 * mp + 2) / 5) + 1 in
  let m = mp < 10 ? (mp + 3) : (mp - 9) in
  let y = m <= 2 ? (y0 + 1) : y0 in
  let hh = sod / 3600 in
  let mm = (sod % 3600) / 60 in
  let ss = sod % 60 in
  let p0 = ugd_wr_d4(dst, o, y) in
  let p1 = ugc_ap_b(dst, p0, 45) in
  let p2 = ugd_wr_d2(dst, p1, m) in
  let p3 = ugc_ap_b(dst, p2, 45) in
  let p4 = ugd_wr_d2(dst, p3, d) in
  let p5 = ugc_ap_b(dst, p4, 84) in
  let p6 = ugd_wr_d2(dst, p5, hh) in
  let p7 = ugc_ap_b(dst, p6, 58) in
  let p8 = ugd_wr_d2(dst, p7, mm) in
  let p9 = ugc_ap_b(dst, p8, 58) in
  let pa = ugd_wr_d2(dst, p9, ss) in
  let _tz = tr_sb(dst, pa, 43) + tr_sb(dst, pa + 1, 48) + tr_sb(dst, pa + 2, 48) +
            tr_sb(dst, pa + 3, 58) + tr_sb(dst, pa + 4, 48) + tr_sb(dst, pa + 5, 48) in
  (pa + 6) + (_tz & 0);

/// Copy 64 bytes per step from src to dst using u64 stores (state: dst, off, src, n).
effect(mmap) fn ugd_cp64_step(st:int, i:int, _u:int) -> int =
  let n = buf_u64(st, 24) in
  let b = i * 64 in
  (b + 64 > n) ? st : (
    let d = buf_u64(st, 0) + buf_u64(st, 8) + b in
    let s = buf_u64(st, 16) + b in
    let _w = buf_set_u64(d, 0, buf_u64(s, 0)) + buf_set_u64(d, 8, buf_u64(s, 8)) +
             buf_set_u64(d, 16, buf_u64(s, 16)) + buf_set_u64(d, 24, buf_u64(s, 24)) +
             buf_set_u64(d, 32, buf_u64(s, 32)) + buf_set_u64(d, 40, buf_u64(s, 40)) +
             buf_set_u64(d, 48, buf_u64(s, 48)) + buf_set_u64(d, 56, buf_u64(s, 56)) in
    st + (_w & 0)
  );

/// Copy remaining tail bytes (up to 63) from src to dst (state: dst, off, src, n, base).
effect(mmap) fn ugd_cptail_step(st:int, i:int, _u:int) -> int =
  let base = buf_u64(st, 32) in
  let n = buf_u64(st, 24) in
  let idx = base + i in
  idx >= n ? st : (
    let _w = buf_set_byte(buf_u64(st, 0), buf_u64(st, 8) + idx, tr_ub(buf_u64(st, 16), idx)) in
    st + (_w & 0)
  );

/// Copy n bytes (up to 2 MiB) from src to dst+off and return off+n.
effect(mmap) fn ugd_ap_big(dst:int, off:int, src:int, n:int, st:int) -> int =
  n <= 0 ? off : (
    let chunks = n / 64 in
    let base = chunks * 64 in
    let _z = buf_set_u64(st, 0, dst) + buf_set_u64(st, 8, off) + buf_set_u64(st, 16, src) +
             buf_set_u64(st, 24, n) + buf_set_u64(st, 32, base) in
    let _r1 = chunks > 0 ? iterate(ugd_cp64_step, 32768, st + (_z & 0), 0) : 0 in
    let _r2 = base < n ? iterate(ugd_cptail_step, 64, st + (_z & 0), 0) : 0 in
    off + n + ((_r1 + _r2) & 0)
  );

/// Read chunk loop for ugd_read_all (state: fd, dst, off, cap, eof).
effect(mmap, fs_ro, read) fn ugd_read_step(st:int, _k:int, _u:int) -> int =
  buf_u64(st, 32) != 0 ? st : (
    let fd = buf_u64(st, 0) in
    let dst = buf_u64(st, 8) in
    let off = buf_u64(st, 16) in
    let cap = buf_u64(st, 24) in
    let rem = cap - off in
    rem <= 0 ? (st + (buf_set_u64(st, 32, 1) & 0)) : (
      let want = rem > 65536 ? 65536 : rem in
      let n = sys_read(fd, dst + off, want) in
      n <= 0 ? (st + (buf_set_u64(st, 32, 1) & 0)) : (st + (buf_set_u64(st, 16, off + n) & 0))
    )
  );

/// Read up to cap bytes from path into dst; return bytes read (0 on error).
effect(mmap, fs_ro, openat, read, close) fn ugd_read_all(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 524288, 0) in
  fd < 0 ? 0 : (
    let _z = buf_set_u64(st, 0, fd) + buf_set_u64(st, 8, dst) + buf_set_u64(st, 16, 0) +
             buf_set_u64(st, 24, cap) + buf_set_u64(st, 32, 0) in
    let _r = iterate(ugd_read_step, 64, st + (_z & 0), 0) in
    let _cl = sys_close(fd) in
    buf_u64(st, 16) + ((_r + _cl) & 0)
  );

/// Skip ASCII JSON whitespace starting at pos (state: buf, pos, len, done).
effect(mmap) fn ugd_ws_step(st:int, _k:int, _u:int) -> int =
  buf_u64(st, 24) != 0 ? st : (
    let pos = buf_u64(st, 8) in
    let blen = buf_u64(st, 16) in
    pos >= blen ? (st + (buf_set_u64(st, 24, 1) & 0)) : (
      let ch = tr_ub(buf_u64(st, 0), pos) in
      (ch == 32 || ch == 9 || ch == 10 || ch == 13) ?
        (st + (buf_set_u64(st, 8, pos + 1) & 0)) :
        (st + (buf_set_u64(st, 24, 1) & 0))
    )
  );

/// Return first non-whitespace index in buf[pos..blen).
effect(mmap) fn ugd_skip_ws(buf:int, pos:int, blen:int, st:int) -> int =
  let _z = buf_set_u64(st, 0, buf) + buf_set_u64(st, 8, pos) + buf_set_u64(st, 16, blen) + buf_set_u64(st, 24, 0) in
  let _r = iterate(ugd_ws_step, 64, st + (_z & 0), 0) in
  buf_u64(st, 8) + (_r & 0);

/// Return 1 if buf[pos..pos+kl) matches key[0..kl) byte-for-byte.
effect(mmap) fn ugd_eq_step(st:int, i:int, _u:int) -> int =
  buf_u64(st, 24) == 0 ? st : (
    i >= buf_u64(st, 16) ? st : (
      tr_ub(buf_u64(st, 0), i) == tr_ub(buf_u64(st, 8), i) ? st :
        (st + (buf_set_u64(st, 24, 0) & 0))
    )
  );

/// Return 1 if buf[pos..pos+kl) equals key[0..kl).
effect(mmap) fn ugd_slice_eq(buf:int, pos:int, blen:int, key:int, kl:int, st:int) -> int =
  (pos < 0 || pos + kl > blen) ? 0 : (
    let _z = buf_set_u64(st, 0, buf + pos) + buf_set_u64(st, 8, key) + buf_set_u64(st, 16, kl) + buf_set_u64(st, 24, 1) in
    let _r = iterate(ugd_eq_step, 256, st + (_z & 0), 0) in
    buf_u64(st, 24) + (_r & 0)
  );

/// Step helper to locate JSON key at depth=target_depth within buf[pos..endp).
effect(mmap) fn ugd_find_key_step(st:int, _k:int, _u:int) -> int =
  buf_u64(st, 40) != (0 - 1) ? st : (
    let pos = buf_u64(st, 8) in
    let endp = buf_u64(st, 16) in
    pos >= endp ? st : (
      let buf = buf_u64(st, 0) in
      let ch = tr_ub(buf, pos) in
      let esc = buf_u64(st, 64) in
      let in_str = buf_u64(st, 56) in
      esc == 1 ? (st + ((buf_set_u64(st, 64, 0) + buf_set_u64(st, 8, pos + 1)) & 0)) : (
        in_str == 1 ? (
          ch == 92 ? (st + ((buf_set_u64(st, 64, 1) + buf_set_u64(st, 8, pos + 1)) & 0)) :
          ch == 34 ? (st + ((buf_set_u64(st, 56, 0) + buf_set_u64(st, 8, pos + 1)) & 0)) :
          (st + (buf_set_u64(st, 8, pos + 1) & 0))
        ) : (
          let depth = buf_u64(st, 48) in
          let td = buf_u64(st, 72) in
          (ch == 34 && depth == td) ? (
            let key = buf_u64(st, 24) in
            let kl = buf_u64(st, 32) in
            let hit = (pos + 1 + kl < endp && tr_ub(buf, pos + 1 + kl) == 34 &&
                       ugd_slice_eq(buf, pos + 1, endp, key, kl, st + 96) == 1) ? 1 : 0 in
            hit == 1 ? (
              let after_q = ugd_skip_ws(buf, pos + 2 + kl, endp, st + 96) in
              (after_q < endp && tr_ub(buf, after_q) == 58) ? (
                let vpos = ugd_skip_ws(buf, after_q + 1, endp, st + 96) in
                st + (buf_set_u64(st, 40, vpos) & 0)
              ) : (st + ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 8, pos + 1)) & 0))
            ) : (st + ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 8, pos + 1)) & 0))
          ) : (
            ch == 34 ? (st + ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 8, pos + 1)) & 0)) :
            (ch == 123 || ch == 91) ? (st + ((buf_set_u64(st, 48, depth + 1) + buf_set_u64(st, 8, pos + 1)) & 0)) :
            (ch == 125 || ch == 93) ? (st + ((buf_set_u64(st, 48, depth > 0 ? depth - 1 : 0) + buf_set_u64(st, 8, pos + 1)) & 0)) :
            (st + (buf_set_u64(st, 8, pos + 1) & 0))
          )
        )
      )
    )
  );

/// Find value offset for key at depth=target_depth inside buf[start..endp), or -1 (fast bounded).
effect(mmap) fn ugd_find_key_at(buf:int, start:int, endp:int, key:int, kl:int, td:int, st:int) -> int =
  let span = endp - start in
  let _z = buf_set_u64(st, 0, buf) + buf_set_u64(st, 8, start) + buf_set_u64(st, 16, endp) +
           buf_set_u64(st, 24, key) + buf_set_u64(st, 32, kl) + buf_set_u64(st, 40, 0 - 1) +
           buf_set_u64(st, 48, 0) + buf_set_u64(st, 56, 0) + buf_set_u64(st, 64, 0) + buf_set_u64(st, 72, td) in
  let _r = span <= 1024 ? iterate(ugd_find_key_step, 1024, st + (_z & 0), 0) :
           span <= 65536 ? iterate(ugd_find_key_step, 65536, st + (_z & 0), 0) :
           iterate(ugd_find_key_step, 1048576, st + (_z & 0), 0) in
  buf_u64(st, 40) + (_r & 0);

/// Find matching end index (exclusive) for JSON object/array starting at buf[pos].
effect(mmap) fn ugd_match_step(st:int, _k:int, _u:int) -> int =
  buf_u64(st, 48) != (0 - 1) ? st : (
    let pos = buf_u64(st, 8) in
    let endp = buf_u64(st, 16) in
    pos >= endp ? st : (
      let ch = tr_ub(buf_u64(st, 0), pos) in
      let esc = buf_u64(st, 40) in
      let in_str = buf_u64(st, 32) in
      esc == 1 ? (st + ((buf_set_u64(st, 40, 0) + buf_set_u64(st, 8, pos + 1)) & 0)) : (
        in_str == 1 ? (
          ch == 92 ? (st + ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 8, pos + 1)) & 0)) :
          ch == 34 ? (st + ((buf_set_u64(st, 32, 0) + buf_set_u64(st, 8, pos + 1)) & 0)) :
          (st + (buf_set_u64(st, 8, pos + 1) & 0))
        ) : (
          let depth = buf_u64(st, 24) in
          ch == 34 ? (st + ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 8, pos + 1)) & 0)) :
          (ch == 123 || ch == 91) ? (st + ((buf_set_u64(st, 24, depth + 1) + buf_set_u64(st, 8, pos + 1)) & 0)) :
          (ch == 125 || ch == 93) ? (
            let nd = depth - 1 in
            nd == 0 ? (st + (buf_set_u64(st, 48, pos + 1) & 0)) :
                      (st + ((buf_set_u64(st, 24, nd) + buf_set_u64(st, 8, pos + 1)) & 0))
          ) : (st + (buf_set_u64(st, 8, pos + 1) & 0))
        )
      )
    )
  );

/// Return exclusive end offset of JSON object/array starting at pos, or -1.
effect(mmap) fn ugd_match_end(buf:int, pos:int, endp:int, st:int) -> int =
  (pos < 0 || pos >= endp) ? (0 - 1) : (
    let c0 = tr_ub(buf, pos) in
    (c0 != 123 && c0 != 91) ? (0 - 1) : (
      let span = endp - pos in
      let _z = buf_set_u64(st, 0, buf) + buf_set_u64(st, 8, pos) + buf_set_u64(st, 16, endp) +
               buf_set_u64(st, 24, 0) + buf_set_u64(st, 32, 0) + buf_set_u64(st, 40, 0) + buf_set_u64(st, 48, 0 - 1) in
      let _r = span <= 1024 ? iterate(ugd_match_step, 1024, st + (_z & 0), 0) :
               span <= 65536 ? iterate(ugd_match_step, 65536, st + (_z & 0), 0) :
               iterate(ugd_match_step, 1048576, st + (_z & 0), 0) in
      buf_u64(st, 48) + (_r & 0)
    )
  );

/// Parse unsigned decimal integer prefix at buf[pos..endp) (stops at '.').
effect(mmap) fn ugd_pu_step(st:int, i:int, _u:int) -> int =
  buf_u64(st, 24) != 0 ? st : (
    let pos = buf_u64(st, 8) + i in
    pos >= buf_u64(st, 16) ? (st + (buf_set_u64(st, 24, 1) & 0)) : (
      let ch = tr_ub(buf_u64(st, 0), pos) in
      (ch >= 48 && ch <= 57) ?
        (st + (buf_set_u64(st, 32, buf_u64(st, 32) * 10 + (ch - 48)) & 0)) :
        (st + (buf_set_u64(st, 24, 1) & 0))
    )
  );

/// Parse unsigned decimal integer starting at buf[pos..endp).
effect(mmap) fn ugd_parse_u64_at(buf:int, pos:int, endp:int, st:int) -> int =
  (pos < 0 || pos >= endp) ? 0 : (
    let _z = buf_set_u64(st, 0, buf) + buf_set_u64(st, 8, pos) + buf_set_u64(st, 16, endp) +
             buf_set_u64(st, 24, 0) + buf_set_u64(st, 32, 0) in
    let _r = iterate(ugd_pu_step, 24, st + (_z & 0), 0) in
    buf_u64(st, 32) + (_r & 0)
  );

/// Return 1 if buf[pos..pos+4) == "true".
effect(mmap) fn ugd_is_true(buf:int, pos:int, endp:int) -> int =
  (pos >= 0 && pos + 4 <= endp &&
   tr_ub(buf, pos) == 116 && tr_ub(buf, pos + 1) == 114 &&
   tr_ub(buf, pos + 2) == 117 && tr_ub(buf, pos + 3) == 101) ? 1 : 0;

/// Copy balanced JSON slice for key at depth=1 in prev[0..prev_len) or write fallback (empty_mode: 0="[]", 1="{}").
effect(mmap) fn ugd_copy_slice(jb:int, off:int, prev:int, plen:int, key:int, kl:int, empty_mode:int, st:int) -> int =
  let vp = plen > 0 ? ugd_find_key_at(prev, 0, plen, key, kl, 1, st) : (0 - 1) in
  let ve = vp >= 0 ? ugd_match_end(prev, vp, plen, st) : (0 - 1) in
  (vp >= 0 && ve > vp) ? ugd_ap_big(jb, off, prev + vp, ve - vp, st + 192) : (
    empty_mode == 0 ? ugc_ap_b(jb, ugc_ap_b(jb, off, 91), 93) : ugc_ap_b(jb, ugc_ap_b(jb, off, 123), 125)
  );

/// Emit one node entry with semantic carry-over from prev[ns..ne).
/// Uses ctx offsets: 352=prev, 360=ns, 368=ne, 376=epoch, 960=hot_n, 968=warm_n, 400=key buf.
effect(mmap) fn ugd_emit_node_entry(jb:int, off:int, pfx:int, pl:int, k:int, kl:int, first:int, ctx:int) -> int =
  let st = ctx + 96 in
  let kb = ctx + 400 in
  let klen = pl > 0 ? (
    let o0 = ugc_ap_mem(kb, 0, pfx, pl, st) in
    let o1 = ugc_ap_b(kb, o0, 47) in
    ugc_ap_mem(kb, o1, k, kl, st)
  ) : ugc_ap_mem(kb, 0, k, kl, st) in
  let prev = buf_u64(ctx, 352) in
  let ns = buf_u64(ctx, 360) in
  let ne = buf_u64(ctx, 368) in
  let epoch = buf_u64(ctx, 376) in
  let vp = (prev != 0 && ne > ns) ? ugd_find_key_at(prev, ns, ne, kb, klen, 1, st) : (0 - 1) in
  let ve = vp >= 0 ? ugd_match_end(prev, vp, ne, st) : (0 - 1) in
  let kw = st + 160 in
  let hot = (vp >= 0 && ve > vp) ? (
    let hp = ugd_find_key_at(prev, vp, ve, kw, ugd_k_hot(kw), 1, st) in
    ugd_is_true(prev, hp, ve)
  ) : 0 in
  let warm = (vp >= 0 && ve > vp) ? (
    let wp = ugd_find_key_at(prev, vp, ve, kw, ugd_k_warm(kw), 1, st) in
    ugd_is_true(prev, wp, ve)
  ) : 0 in
  let prev_lse = (vp >= 0 && ve > vp) ? (
    let lp = ugd_find_key_at(prev, vp, ve, kw, ugd_k_lse(kw), 1, st) in
    ugd_parse_u64_at(prev, lp, ve, st)
  ) : 0 in
  let lse = hot == 1 ? epoch : prev_lse in
  let _ch = hot == 1 ? (buf_set_u64(ctx, 960, buf_u64(ctx, 960) + 1) & 0) : 0 in
  let _cw = warm == 1 ? (buf_set_u64(ctx, 968, buf_u64(ctx, 968) + 1) & 0) : 0 in
  let p0 = first == 1 ? off : ugc_ap_b(jb, off, 44) in
  let p1 = ugc_ap_b(jb, p0, 34) in
  let p2 = ugc_ap_esc(jb, p1, kb, klen, st) in
  let p3 = ugc_ap_b(jb, ugc_ap_b(jb, p2, 34), 58) in
  let p4 = ugd_l_n_open(jb, p3) in
  let p5 = hot == 1 ? ugd_l_true(jb, p4) : ugd_l_false(jb, p4) in
  let p6 = ugd_l_n_hr(jb, p5) in
  let hss = (lse > 0 && epoch >= lse) ? ((epoch - lse) / 3600) : 0 in
  let p7 = lse > 0 ? ugd_ap_dec(jb, p6, hss, st + 64) : ugd_l_null(jb, p6) in
  let p8 = ugd_l_n_lse(jb, p7) in
  let p9 = lse > 0 ? ugd_ap_dec(jb, p8, lse, st + 64) : ugd_l_null(jb, p8) in
  let pa = ugd_l_n_lsu(jb, p9) in
  let pb = lse > 0 ? (
    let q0 = ugc_ap_b(jb, pa, 34) in
    let q1 = ugd_fmt_utc(jb, q0, lse) in
    ugc_ap_b(jb, q1, 34)
  ) : ugd_l_null(jb, pa) in
  let pc = ugd_l_n_pah(jb, pb) in
  let pd = warm == 1 ? ugd_l_true(jb, pc) : ugd_l_false(jb, pc) in
  let pe = ugd_l_n_wr(jb, pd) in
  pe + ((_ch + _cw) & 0);

/// Emit all LF-delimited project dir entries into nodes buffer with semantic carry-over.
effect(mmap) fn ugd_emit_pdir_step(ctx:int, _k:int, _u:int) -> int =
  let pos = buf_u64(ctx, 16) in
  let plen = buf_u64(ctx, 24) in
  pos >= plen ? ctx : (
    let pbuf = buf_u64(ctx, 8) in
    let nl_i = buf_u64(ctx, 32) in
    let endp = pos + nl_i in
    (endp >= plen || tr_ub(pbuf, endp) == 10) ? (
      let kl = nl_i in
      let _e = kl > 0 ? (
        let jb = buf_u64(ctx, 0) in
        let off = buf_u64(ctx, 40) in
        let pfx = buf_u64(ctx, 48) in
        let pl = buf_u64(ctx, 56) in
        let first = buf_u64(ctx, 64) in
        let noff = ugd_emit_node_entry(jb, off, pfx, pl, pbuf + pos, kl, first, ctx) in
        buf_set_u64(ctx, 40, noff) + buf_set_u64(ctx, 64, 0)
      ) : 0 in
      ctx + ((buf_set_u64(ctx, 16, endp + 1) + buf_set_u64(ctx, 32, 0) + _e) & 0)
    ) : (
      ctx + (buf_set_u64(ctx, 32, nl_i + 1) & 0)
    )
  );

/// Emit workspace candidate entries into nodes buffer with semantic carry-over.
effect(mmap) fn ugd_emit_ws_nodes_step(ctx:int, _k:int, _u:int) -> int =
  let pos = buf_u64(ctx, 16) in
  let wlen = buf_u64(ctx, 24) in
  pos >= wlen ? ctx : (
    let wb = buf_u64(ctx, 8) in
    let i = buf_u64(ctx, 32) in
    let tab = buf_u64(ctx, 72) in
    let cur = pos + i in
    let ch = cur >= wlen ? 10 : tr_ub(wb, cur) in
    ch == 9 ? (
      ctx + ((buf_set_u64(ctx, 72, i) + buf_set_u64(ctx, 32, i + 1)) & 0)
    ) : (
    ch == 10 ? (
      let kl = tab > 0 ? tab : i in
      let _e = (kl > 0 && tr_ub(wb, pos) == 47) ? (
        let jb = buf_u64(ctx, 0) in
        let off = buf_u64(ctx, 40) in
        let first = buf_u64(ctx, 64) in
        let noff = ugd_emit_node_entry(jb, off, 0, 0, wb + pos, kl, first, ctx) in
        buf_set_u64(ctx, 40, noff) + buf_set_u64(ctx, 64, 0)
      ) : 0 in
      ctx + ((buf_set_u64(ctx, 16, cur + 1) + buf_set_u64(ctx, 32, 0) + buf_set_u64(ctx, 72, 0) + _e) & 0)
    ) : (
      ctx + (buf_set_u64(ctx, 32, i + 1) & 0)
    ))
  );

/// Emit complete Phase D schema-v1 usage-graph JSON with semantic carry-over into jb; return byte length.
effect(mmap) fn ugd_emit_json(jb:int, nb:int, proj_root:int, pbuf:int, plen:int, wb:int, wlen:int, np:int, wsc:int, frz:int, epoch:int, prev:int, prev_len:int, ctx:int) -> int =
  let st = ctx + 96 in
  let kw = st + 160 in
  let ns = prev_len > 0 ? ugd_find_key_at(prev, 0, prev_len, kw, ugd_k_nodes(kw), 1, st) : (0 - 1) in
  let ne = ns >= 0 ? ugd_match_end(prev, ns, prev_len, st) : (0 - 1) in
  let _init_s = buf_set_u64(ctx, 352, prev) + buf_set_u64(ctx, 360, ns >= 0 ? ns : 0) +
                buf_set_u64(ctx, 368, ne > ns ? ne : 0) + buf_set_u64(ctx, 376, epoch) +
                buf_set_u64(ctx, 960, 0) + buf_set_u64(ctx, 968, 0) in
  let _c1 = buf_set_u64(ctx, 0, nb) + buf_set_u64(ctx, 8, pbuf) + buf_set_u64(ctx, 16, 0) +
            buf_set_u64(ctx, 24, plen) + buf_set_u64(ctx, 32, 0) + buf_set_u64(ctx, 40, 0) +
            buf_set_u64(ctx, 48, proj_root) + buf_set_u64(ctx, 56, cl_slen(proj_root)) + buf_set_u64(ctx, 64, 1) in
  let _r1 = iterate(ugd_emit_pdir_step, 8192, ctx + ((_init_s + _c1) & 0), 0) in
  let n_off1 = buf_u64(ctx, 40) + (_r1 & 0) in
  let first_after_p = buf_u64(ctx, 64) in
  let _c2 = buf_set_u64(ctx, 0, nb) + buf_set_u64(ctx, 8, wb) + buf_set_u64(ctx, 16, 0) +
            buf_set_u64(ctx, 24, wlen) + buf_set_u64(ctx, 32, 0) + buf_set_u64(ctx, 40, n_off1) +
            buf_set_u64(ctx, 64, first_after_p) + buf_set_u64(ctx, 72, 0) in
  let _r2 = iterate(ugd_emit_ws_nodes_step, 16384, ctx + (_c2 & 0), 0) in
  let n_len = buf_u64(ctx, 40) + (_r2 & 0) in
  let hot_n = buf_u64(ctx, 960) in
  let warm_n = buf_u64(ctx, 968) in
  let p0 = ugd_l_j_dk(jb, 0) in
  let p1 = ugd_copy_slice(jb, p0, prev, prev_len, kw, ugd_k_docker(kw), 0, st) in
  let p2 = ugd_l_j_ds(jb, p1) in
  let p3 = frz == 0 ? ugc_w_run(jb, p2) : (frz == 1 ? ugc_w_frz(jb, p2) : ugc_w_unk(jb, p2)) in
  let p4 = ugc_w_mid1(jb, p3) in
  let p5 = ugd_ap_dec(jb, p4, epoch, st + 64) in
  let p6 = ugd_l_j_gu(jb, p5) in
  let p7 = ugd_fmt_utc(jb, p6, epoch) in
  let p8 = ugd_l_j_hn(jb, p7) in
  let p9 = ugd_ap_dec(jb, p8, hot_n, st + 64) in
  let pa = ugd_l_j_nc(jb, p9) in
  let pb = ugd_ap_dec(jb, pa, np + wsc, st + 64) in
  let pc = ugd_l_j_nd(jb, pb) in
  let pd = ugd_ap_big(jb, pc, nb, n_len, st + 192) in
  let pe = ugd_l_j_nt(jb, pd) in
  let pf = ugc_ap_esc(jb, pe, proj_root, cl_slen(proj_root), st) in
  let pg = ugd_l_j_pp(jb, pf) in
  let ph = ugd_copy_slice(jb, pg, prev, prev_len, kw, ugd_k_pp(kw), 1, st) in
  let pi = ugd_l_j_sc(jb, ph) in
  let pj = ugd_copy_slice(jb, pi, prev, prev_len, kw, ugd_k_units(kw), 1, st) in
  let pk = ugd_l_j_wn(jb, pj) in
  let pl = ugd_ap_dec(jb, pk, warm_n, st + 64) in
  let pm = ugd_l_j_wc(jb, pl) in
  let _c3 = buf_set_u64(ctx, 0, jb) + buf_set_u64(ctx, 8, wb) + buf_set_u64(ctx, 16, 0) +
            buf_set_u64(ctx, 24, wlen) + buf_set_u64(ctx, 32, 0) + buf_set_u64(ctx, 40, pm) +
            buf_set_u64(ctx, 64, 1) + buf_set_u64(ctx, 72, 0) + buf_set_u64(ctx, 80, 1) in
  let _r3 = iterate(ugc_emit_ws_step, 16384, ctx + (_c3 & 0), 0) in
  let pn = buf_u64(ctx, 40) + (_r3 & 0) in
  ugc_ap_b(jb, ugc_ap_b(jb, ugc_ap_b(jb, pn, 125), 125), 10);

/// Emit complete schema-v1 usage-graph JSON into jb and return byte length.
effect(mmap) fn ugc_emit_json(jb:int, proj_root:int, pbuf:int, plen:int, wb:int, wlen:int, np:int, wsc:int, frz:int, epoch:int, ctx:int) -> int =
  let st = ctx + 96 in
  let p0 = ugc_w_hdr(jb, 0) in
  let p1 = frz == 0 ? ugc_w_run(jb, p0) : (frz == 1 ? ugc_w_frz(jb, p0) : ugc_w_unk(jb, p0)) in
  let p2 = ugc_w_mid1(jb, p1) in
  let p3 = ugc_ap_dec(jb, p2, epoch, st + 64) in
  let p4 = ugc_w_mid2(jb, p3) in
  let p5 = ugc_ap_dec(jb, p4, np + wsc, st + 64) in
  let p6 = ugc_w_mid3(jb, p5) in
  let _c1 = buf_set_u64(ctx, 0, jb) + buf_set_u64(ctx, 8, pbuf) + buf_set_u64(ctx, 16, 0) +
            buf_set_u64(ctx, 24, plen) + buf_set_u64(ctx, 32, 0) + buf_set_u64(ctx, 40, p6) +
            buf_set_u64(ctx, 48, proj_root) + buf_set_u64(ctx, 56, cl_slen(proj_root)) + buf_set_u64(ctx, 64, 1) in
  let _r1 = iterate(ugc_emit_pdir_step, 8192, ctx + (_c1 & 0), 0) in
  let p7 = buf_u64(ctx, 40) + (_r1 & 0) in
  let first_after_p = buf_u64(ctx, 64) in
  let _c2 = buf_set_u64(ctx, 0, jb) + buf_set_u64(ctx, 8, wb) + buf_set_u64(ctx, 16, 0) +
            buf_set_u64(ctx, 24, wlen) + buf_set_u64(ctx, 32, 0) + buf_set_u64(ctx, 40, p7) +
            buf_set_u64(ctx, 64, first_after_p) + buf_set_u64(ctx, 72, 0) + buf_set_u64(ctx, 80, 0) in
  let _r2 = iterate(ugc_emit_ws_step, 16384, ctx + (_c2 & 0), 0) in
  let p8 = buf_u64(ctx, 40) + (_r2 & 0) in
  let p9 = ugc_w_mid4(jb, p8) in
  let pa = ugc_ap_esc(jb, p9, proj_root, cl_slen(proj_root), st) in
  let pb = ugc_w_mid5(jb, pa) in
  let _c3 = buf_set_u64(ctx, 0, jb) + buf_set_u64(ctx, 8, wb) + buf_set_u64(ctx, 16, 0) +
            buf_set_u64(ctx, 24, wlen) + buf_set_u64(ctx, 32, 0) + buf_set_u64(ctx, 40, pb) +
            buf_set_u64(ctx, 64, 1) + buf_set_u64(ctx, 72, 0) + buf_set_u64(ctx, 80, 1) in
  let _r3 = iterate(ugc_emit_ws_step, 16384, ctx + (_c3 & 0), 0) in
  let pc = buf_u64(ctx, 40) + (_r3 & 0) in
  ugc_ap_b(jb, ugc_ap_b(jb, ugc_ap_b(jb, pc, 125), 125), 10);

/// CLI handler for --usage-graph-phase-c --out <path> [--dry-run] [--check-root <dir>].
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, readlink, time, proc, fork, dup2, execve, wait4) fn tr_do_usage_graph_phase_c(argc:int) -> int =
  let ug = sys_mmap_rw(1572864) in
  let _init = buf_set_u64(ug, 0, 2) + buf_set_u64(ug, 8, argc) + buf_set_u64(ug, 16, 0) +
              buf_set_u64(ug, 24, 0) + buf_set_u64(ug, 32, 0) + buf_set_u64(ug, 40, 0) +
              buf_set_u64(ug, 48, 0) + buf_set_u64(ug, 56, 0) in
  let _pa = iterate(ugc_parse_step, 16, ug + (_init & 0), 0) in
  let err = buf_u64(ug, 40) in
  let has_out = buf_u64(ug, 48) in
  (err != 0 || has_out == 0) ? (
    64 + (sys_write(2, "WHAT: invalid arguments\nWHY: missing --out <path> or unknown flag\nFIX: use --usage-graph-phase-c --out <path> [--dry-run] [--check-root <dir>]\n", 144) & 0)
  ) : (
    let sc = ug + 4608 in
    let rel = ug + 5632 in
    let is_custom = buf_u64(ug, 24) in
    let pbb = sys_mmap_rw(524288) in
    let proc_root = pbb + 69632 in
    let _rp = is_custom == 0 ? (
      ug_p_proj_def(ug + 1024) + ug_p_etc_def(ug + 1536) + ug_p_frz_def(ug + 2048) + ug_p_st_def(ug + 2560) + ugb_w_proc_def(proc_root)
    ) : (
      let rb = buf_u64(ug, 32) in
      let rl = cl_slen(rb) in
      let _a = ug_p_proj_rel(rel) + ug_cat(ug + 1024, rb, rl, rel, sc) in
      let _b = ug_p_etc_rel(rel) + ug_cat(ug + 1536, rb, rl, rel, sc) in
      let _c = ug_p_frz_rel(rel) + ug_cat(ug + 2048, rb, rl, rel, sc) in
      let _d = ug_p_st_rel(rel) + ug_cat(ug + 2560, rb, rl, rel, sc) in
      let _e = ugb_w_proc_rel(rel) + ug_cat(proc_root, rb, rl, rel, sc) in
      (_a + _b + _c + _d + _e) & 0
    ) in
    let rc_a = ug_exec_phase_a(ug + ((_pa + _rp) & 0), buf_u64(ug, 16), 0) in
    rc_a != 0 ? rc_a : (
      let ws_elf = pbb + 70144 in
      let ws_arg = pbb + 70656 in
      let ws_buf = pbb + 71680 in
      let _we = ugb_w_ws_elf(ws_elf) + ugb_w_ws_arg(ws_arg) in
      let wsc = is_custom == 1 ? 0 : ugb_run_ws_candidates(pbb, ws_elf + (_we & 0), ws_arg, ws_buf, 16384, pbb + 88064) in
      let wlen = (is_custom == 1 || wsc <= 0) ? 0 : cl_slen(ws_buf) in
      let prc = ugb_scan_proc(pbb, proc_root) in
      let ugc_ctx = pbb + 98304 in
      let tmp_path = pbb + 102400 in
      let proj_db = pbb + 106496 in
      let proj_nb = pbb + 139264 in
      let prev_buf = sys_mmap_rw(2097152) in
      let jb = sys_mmap_rw(2097152) in
      let nb = sys_mmap_rw(524288) in
      let prev_len = ugd_read_all(ug + 2560, prev_buf, 2097152, ugc_ctx + 96) in
      let plen = ugc_scan_proj_names(ug + 1024, proj_db, proj_nb, 65536, ugc_ctx) in
      let np = buf_u64(ug, 400) in
      let frz = buf_u64(ug, 432) in
      let _clk = sys_clock_gettime(0, ugc_ctx + 256) in
      let epoch = buf_u64(ugc_ctx + 256, 0) + (_clk & 0) in
      let jlen = ugd_emit_json(jb, nb, ug + 1024, proj_nb, plen, ws_buf, wlen, np, wsc, frz, epoch, prev_buf, prev_len, ugc_ctx) in
      let out_p = buf_u64(ug, 56) in
      let _tp = ugc_build_tmp(tmp_path, out_p, sys_getpid(), ugc_ctx + 96) in
      let dry = buf_u64(ug, 16) in
      let wrc = dry == 1 ? 0 : ugc_write_atomic(out_p, tmp_path + (_tp & 0), jb, jlen) in
      wrc != 0 ? (
        1 + (sys_write(2, "WHAT: atomic write failed\nWHY: temp create, write, fsync, or rename failed\nFIX: check target directory permissions\n", 115) & 0)
      ) : (
        let ob = ug + 6144 in
        let _o0 = sys_write(1, "USAGE_GRAPH_PHASE_C ok=true bytes=", 34) in
        let _o1 = sys_write(1, ob, tr_wr_dec(ob, 0, jlen, sc)) + sys_write(1, " total_nodes=", 13) in
        let _o2 = sys_write(1, ob, tr_wr_dec(ob, 0, np + wsc, sc)) + sys_write(1, " ws_candidates=", 15) in
        let _o3 = sys_write(1, ob, tr_wr_dec(ob, 0, wsc, sc)) + sys_write(1, " dry_run=", 9) in
        let _o4 = (dry == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, "\n", 1) in
        0 + ((prc + _o0 + _o1 + _o2 + _o3 + _o4) & 0)
      )
    )
  );

/// Self-test for --usage-graph-phase-c JSON emitter and CLI matchers.
effect(mmap, write) fn tr_do_usage_graph_phase_c_selftest() -> int =
  let mem = sys_mmap_rw(32768) in
  let ctx = mem in
  let jb = mem + 1024 in
  let pbuf = mem + 16384 in
  let wbuf = mem + 17408 in
  let pr = mem + 18432 in
  let _pr = buf_set_u64(pr, 0, 8030604434708001583) + buf_set_u64(pr, 8, 495873910122) in
  let _pb = buf_set_byte(pbuf, 0, 97) + buf_set_byte(pbuf, 1, 112) + buf_set_byte(pbuf, 2, 112) + buf_set_byte(pbuf, 3, 10) in
  let _wb = buf_set_byte(wbuf, 0, 47) + buf_set_byte(wbuf, 1, 119) + buf_set_byte(wbuf, 2, 47) + buf_set_byte(wbuf, 3, 97) + buf_set_byte(wbuf, 4, 9) + buf_set_byte(wbuf, 5, 47) + buf_set_byte(wbuf, 6, 119) + buf_set_byte(wbuf, 7, 10) in
  let nb_st = sys_mmap_rw(16384) in
  let jlen = ugd_emit_json(jb, nb_st, pr + ((_pr + _pb + _wb) & 0), pbuf, 4, wbuf, 8, 1, 1, 0, 1700000000, 0, 0, ctx) in
  let ok_j = (jlen > 200 && tr_ub(jb, 0) == 123 && tr_ub(jb, jlen - 1) == 10 && tr_ub(jb, jlen - 2) == 125) ? 1 : 0 in
  let f1 = mem + 19456 in
  let _f1 = buf_set_u64(f1, 0, 3271134372601081133) + buf_set_u64(f1, 8, 7525564903921381991) + buf_set_u64(f1, 16, 425963385697) in
  let f2 = mem + 19520 in
  let _f2 = buf_set_u64(f2, 0, 500186426669) in
  let ok_f = (ugc_eq_flag(f1 + (_f1 & 0)) == 1 && ugc_eq_out(f2 + (_f2 & 0)) == 1) ? 1 : 0 in
  let ok = (ok_j == 1 && ok_f == 1) ? 1 : 0 in
  ok == 1 ? (0 + (sys_write(1, "USAGE_GRAPH_PHASE_C_SELFTEST=PASS\n", 34) & 0)) : (1 + (sys_write(2, "USAGE_GRAPH_PHASE_C_SELFTEST=FAIL\n", 34) & 0));

/// Compare CLI argument buffer against NUL-terminated flag literal.
effect(mmap) fn od_eq_flag(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8030597008558337325 && buf_u64(p, 8) == 8083225088597783669 && tr_ub(p, 16) == 108 && tr_ub(p, 17) == 97 && tr_ub(p, 18) == 110 && tr_ub(p, 19) == 0 ? 1 : 0);
/// Return 1 if CLI arg matches "--omniroute-db-plan-selftest".
effect(mmap) fn od_eq_selftest(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8030597008558337325 && buf_u64(p, 8) == 8083225088597783669 && buf_u64(p, 16) == 7380385434711253356 && tr_ub(p, 24) == 116 && tr_ub(p, 25) == 101 && tr_ub(p, 26) == 115 && tr_ub(p, 27) == 116 && tr_ub(p, 28) == 0 ? 1 : 0);
/// Return 1 if CLI arg matches "--omniroute-hc-eval".
effect(mmap) fn oh_eq_flag(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8030597008558337325 && buf_u64(p, 8) == 7290592670872073333 && tr_ub(p, 16) == 118 && tr_ub(p, 17) == 97 && tr_ub(p, 18) == 108 && tr_ub(p, 19) == 0 ? 1 : 0);
/// Return 1 if CLI arg matches "--omniroute-hc-eval-selftest".
effect(mmap) fn oh_eq_selftest(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8030597008558337325 && buf_u64(p, 8) == 7290592670872073333 && buf_u64(p, 16) == 7380385434711122294 && tr_ub(p, 24) == 116 && tr_ub(p, 25) == 101 && tr_ub(p, 26) == 115 && tr_ub(p, 27) == 116 && tr_ub(p, 28) == 0 ? 1 : 0);

/// Parse unsigned decimal integer from NUL-terminated string into st[0]; return 1 if valid.
effect(mmap) fn om_parse_u64_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (
    let c = tr_ub(p, i) in
    c == 0 ? (0 - 2 - acc) : (
      (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - 1)
    )
  );

/// Return 1 if NUL-terminated decimal string parses cleanly into st[0].
effect(mmap) fn om_parse_u64(p:int, st:int) -> int =
  p == 0 ? 0 : (
    let c0 = tr_ub(p, 0) in
    (c0 < 48 || c0 > 57) ? 0 : (
      let v = iterate(om_parse_u64_step, 20, 0, p) in
      v > (0 - 2) ? 0 : (
        let _s = buf_set_u64(st, 0, 0 - 2 - v) in
        1 + (_s & 0)
      )
    )
  );

/// Write zero-padded 2-digit decimal number at dst+o; return o+2.
effect(mmap) fn om_wr_d2(dst:int, o:int, v:int) -> int =
  let _w = tr_sb(dst, o, 48 + ((v / 10) % 10)) + tr_sb(dst, o + 1, 48 + (v % 10)) in
  (o + 2) + (_w & 0);

/// Write zero-padded 4-digit decimal number at dst+o; return o+4.
effect(mmap) fn om_wr_d4(dst:int, o:int, v:int) -> int =
  let _w = tr_sb(dst, o, 48 + ((v / 1000) % 10)) +
           tr_sb(dst, o + 1, 48 + ((v / 100) % 10)) +
           tr_sb(dst, o + 2, 48 + ((v / 10) % 10)) +
           tr_sb(dst, o + 3, 48 + (v % 10)) in
  (o + 4) + (_w & 0);

/// Format UTC epoch seconds as YYYY-MM-DDTHH:MM:SS.000Z at dst+o; return o+24.
effect(mmap) fn om_fmt_utc(dst:int, o:int, epoch:int) -> int =
  let z0 = (epoch / 86400) + 719468 in
  let sod = epoch % 86400 in
  let era = (z0 >= 0 ? z0 : (z0 - 146096)) / 146097 in
  let doe = z0 - era * 146097 in
  let yoe = (doe - (doe / 1460) + (doe / 36524) - (doe / 146096)) / 365 in
  let y0 = yoe + era * 400 in
  let doy = doe - (365 * yoe + (yoe / 4) - (yoe / 100)) in
  let mp = (5 * doy + 2) / 153 in
  let d = doy - ((153 * mp + 2) / 5) + 1 in
  let m = mp < 10 ? (mp + 3) : (mp - 9) in
  let y = m <= 2 ? (y0 + 1) : y0 in
  let hh = sod / 3600 in
  let mm = (sod % 3600) / 60 in
  let ss = sod % 60 in
  let o1 = om_wr_d4(dst, o, y) in
  let _d1 = buf_set_byte(dst, o1, 45) in
  let o2 = om_wr_d2(dst, o1 + 1, m) in
  let _d2 = buf_set_byte(dst, o2, 45) in
  let o3 = om_wr_d2(dst, o2 + 1, d) in
  let _t = buf_set_byte(dst, o3, 84) in
  let o4 = om_wr_d2(dst, o3 + 1, hh) in
  let _c1 = buf_set_byte(dst, o4, 58) in
  let o5 = om_wr_d2(dst, o4 + 1, mm) in
  let _c2 = buf_set_byte(dst, o5, 58) in
  let o6 = om_wr_d2(dst, o5 + 1, ss) in
  let _ms = buf_set_u64(dst, o6, 387355521070) in
  (o6 + 5) + ((_d1 + _d2 + _t + _c1 + _c2 + _ms) & 0);

/// Pure decision function for omniroute-db-maintenance retention loop; return 1 to continue, 0 to stop, -1 invalid.
fn od_eval_continue(now_ep:int, ret_days:int, batch:int, last_del:int) -> int =
  (now_ep < 0 || ret_days < 0 || batch <= 0 || last_del < 0 || now_ep < ret_days * 86400) ? (0 - 1) : (
    last_del == batch ? 1 : 0
  );

/// Pure decision function for omniroute-healthcheck-safe policy; writes action_id/failures/remaining to st.
effect(mmap) fn oh_eval_policy(http_c:int, age_s:int, grace_s:int, prev_f:int, max_f:int, now_ep:int, last_r:int, cool_s:int, st:int) -> int =
  (max_f <= 0 || http_c < 0 || age_s < 0 || grace_s < 0 || prev_f < 0 || now_ep < 0 || last_r < 0 || cool_s < 0) ? (0 - 1) : (
    (http_c >= 200 && http_c <= 299) ? (
      let _w = buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, 0) + buf_set_u64(st, 16, 0) in 0 + (_w & 0)
    ) : (
      age_s < grace_s ? (
        let _w = buf_set_u64(st, 0, 1) + buf_set_u64(st, 8, prev_f) + buf_set_u64(st, 16, 0) in 1 + (_w & 0)
      ) : (
        let nf = prev_f + 1 in
        nf < max_f ? (
          let _w = buf_set_u64(st, 0, 2) + buf_set_u64(st, 8, nf) + buf_set_u64(st, 16, 0) in 2 + (_w & 0)
        ) : (
          (last_r > 0 && now_ep >= last_r && (now_ep - last_r) < cool_s) ? (
            let rem = cool_s - (now_ep - last_r) in
            let _w = buf_set_u64(st, 0, 3) + buf_set_u64(st, 8, nf) + buf_set_u64(st, 16, rem) in 3 + (_w & 0)
          ) : (
            let _w = buf_set_u64(st, 0, 4) + buf_set_u64(st, 8, nf) + buf_set_u64(st, 16, 0) in 4 + (_w & 0)
          )
        )
      )
    )
  );
/// Append "'OMNIROUTE_DB_PLAN cutoff='" bytes at dst+o.
effect(mmap) fn od_w_hdr(dst:int, o:int) -> int =
  let _w = buf_set_u64(dst, o + 0, 6076850487042133327) + buf_set_u64(dst, o + 8, 4705224080759217989) + buf_set_u64(dst, o + 16, 7378707585469456462) + buf_set_byte(dst, o + 24, 61) in (o + 25) + (_w & 0);
/// Append "' retention_days='" bytes at dst+o.
effect(mmap) fn od_w_rd(dst:int, o:int) -> int =
  let _w = buf_set_u64(dst, o + 0, 7598819853304427040) + buf_set_u64(dst, o + 8, 4428016317838093935) in (o + 16) + (_w & 0);
/// Append "' batch_size='" bytes at dst+o.
effect(mmap) fn od_w_bs(dst:int, o:int) -> int =
  let _w = buf_set_u64(dst, o + 0, 8313478213512815136) + buf_set_byte(dst, o + 8, 105) + buf_set_byte(dst, o + 9, 122) + buf_set_byte(dst, o + 10, 101) + buf_set_byte(dst, o + 11, 61) in (o + 12) + (_w & 0);
/// Append "' last_deleted='" bytes at dst+o.
effect(mmap) fn od_w_ld(dst:int, o:int) -> int =
  let _w = buf_set_u64(dst, o + 0, 7306069449258396704) + buf_set_byte(dst, o + 8, 108) + buf_set_byte(dst, o + 9, 101) + buf_set_byte(dst, o + 10, 116) + buf_set_byte(dst, o + 11, 101) + buf_set_byte(dst, o + 12, 100) + buf_set_byte(dst, o + 13, 61) in (o + 14) + (_w & 0);
/// Append "' continue='" bytes at dst+o.
effect(mmap) fn od_w_ct(dst:int, o:int) -> int =
  let _w = buf_set_u64(dst, o + 0, 8461816698665657120) + buf_set_byte(dst, o + 8, 101) + buf_set_byte(dst, o + 9, 61) in (o + 10) + (_w & 0);
/// Append "'{"action":"'" bytes at dst+o.
effect(mmap) fn oh_w_j0(dst:int, o:int) -> int =
  let _w = buf_set_u64(dst, o + 0, 7957695015191388795) + buf_set_byte(dst, o + 8, 34) + buf_set_byte(dst, o + 9, 58) + buf_set_byte(dst, o + 10, 34) in (o + 11) + (_w & 0);
/// Append "'ok'" bytes at dst+o.
effect(mmap) fn oh_w_ok(dst:int, o:int) -> int =
  let _w = buf_set_byte(dst, o + 0, 111) + buf_set_byte(dst, o + 1, 107) in (o + 2) + (_w & 0);
/// Append "'grace_skip'" bytes at dst+o.
effect(mmap) fn oh_w_gs(dst:int, o:int) -> int =
  let _w = buf_set_u64(dst, o + 0, 7742637073443680871) + buf_set_byte(dst, o + 8, 105) + buf_set_byte(dst, o + 9, 112) in (o + 10) + (_w & 0);
/// Append "'wait'" bytes at dst+o.
effect(mmap) fn oh_w_wt(dst:int, o:int) -> int =
  let _w = buf_set_byte(dst, o + 0, 119) + buf_set_byte(dst, o + 1, 97) + buf_set_byte(dst, o + 2, 105) + buf_set_byte(dst, o + 3, 116) in (o + 4) + (_w & 0);
/// Append "'cooldown'" bytes at dst+o.
effect(mmap) fn oh_w_cd(dst:int, o:int) -> int =
  let _w = buf_set_u64(dst, o + 0, 7959953343507296099) in (o + 8) + (_w & 0);
/// Append "'restart'" bytes at dst+o.
effect(mmap) fn oh_w_rs(dst:int, o:int) -> int =
  let _w = buf_set_byte(dst, o + 0, 114) + buf_set_byte(dst, o + 1, 101) + buf_set_byte(dst, o + 2, 115) + buf_set_byte(dst, o + 3, 116) + buf_set_byte(dst, o + 4, 97) + buf_set_byte(dst, o + 5, 114) + buf_set_byte(dst, o + 6, 116) in (o + 7) + (_w & 0);
/// Append "'","failures":'" bytes at dst+o.
effect(mmap) fn oh_w_j1(dst:int, o:int) -> int =
  let _w = buf_set_u64(dst, o + 0, 8461253666968579106) + buf_set_byte(dst, o + 8, 114) + buf_set_byte(dst, o + 9, 101) + buf_set_byte(dst, o + 10, 115) + buf_set_byte(dst, o + 11, 34) + buf_set_byte(dst, o + 12, 58) in (o + 13) + (_w & 0);
/// Append "',"remaining":'" bytes at dst+o.
effect(mmap) fn oh_w_j2(dst:int, o:int) -> int =
  let _w = buf_set_u64(dst, o + 0, 7955997339208000044) + buf_set_byte(dst, o + 8, 105) + buf_set_byte(dst, o + 9, 110) + buf_set_byte(dst, o + 10, 103) + buf_set_byte(dst, o + 11, 34) + buf_set_byte(dst, o + 12, 58) in (o + 13) + (_w & 0);

/// Handle --omniroute-db-plan <now_epoch> <retention_days> <batch_size> <last_deleted>.
effect(mmap, write) fn tr_do_omniroute_db_plan(argc:int) -> int =
  argc != 6 ? (
    let _e = sys_write(2, "WHAT: invalid arguments\nWHY: expected 4 numeric args\nFIX: --omniroute-db-plan <now_epoch> <retention_days> <batch_size> <last_deleted>\n", 137) in
    64 + (_e & 0)
  ) : (
    let mem = sys_mmap_rw(16384) in
    let st = mem in
    let out = mem + 4096 in
    let sc = mem + 8192 in
    let ok0 = om_parse_u64(cli_argv_ptr(2), st) in
    let now_ep = buf_u64(st, 0) in
    let ok1 = om_parse_u64(cli_argv_ptr(3), st) in
    let ret_d = buf_u64(st, 0) in
    let ok2 = om_parse_u64(cli_argv_ptr(4), st) in
    let batch = buf_u64(st, 0) in
    let ok3 = om_parse_u64(cli_argv_ptr(5), st) in
    let last_d = buf_u64(st, 0) in
    let cont = (ok0 == 1 && ok1 == 1 && ok2 == 1 && ok3 == 1) ? od_eval_continue(now_ep, ret_d, batch, last_d) : (0 - 1) in
    cont < 0 ? (
      let _e = sys_write(2, "WHAT: invalid db plan parameters\nWHY: non-numeric, batch_size=0, or cutoff underflow\nFIX: pass valid non-negative integers with batch_size>=1\n", 142) in
      64 + (_e & 0)
    ) : (
      let o0 = od_w_hdr(out, 0) in
      let o1 = om_fmt_utc(out, o0, now_ep - ret_d * 86400) in
      let o2 = od_w_rd(out, o1) in
      let o3 = tr_wr_dec(out, o2, ret_d, sc) in
      let o4 = od_w_bs(out, o3) in
      let o5 = tr_wr_dec(out, o4, batch, sc) in
      let o6 = od_w_ld(out, o5) in
      let o7 = tr_wr_dec(out, o6, last_d, sc) in
      let o8 = od_w_ct(out, o7) in
      let o9 = tr_wr_dec(out, o8, cont, sc) in
      let _nl = buf_set_byte(out, o9, 10) in
      let _w = sys_write(1, out, o9 + 1) in
      0 + ((_nl + _w) & 0)
    )
  );

/// Run deterministic positive and negative selftests for --omniroute-db-plan.
effect(mmap, write) fn tr_do_omniroute_db_plan_selftest() -> int =
  let mem = sys_mmap_rw(4096) in
  let p1 = od_eval_continue(1766820000, 7, 25000, 25000) == 1 ? 1 : 0 in
  let p2 = od_eval_continue(1766820000, 7, 25000, 123) == 0 ? 1 : 0 in
  let n1 = od_eval_continue(1766820000, 7, 0, 0) == (0 - 1) ? 1 : 0 in
  let n2 = od_eval_continue(100, 7, 25000, 0) == (0 - 1) ? 1 : 0 in
  let _f = om_fmt_utc(mem, 0, 1709164800) in
  let leap_ok = (buf_u64(mem, 0) == 3256718451249655858 && tr_ub(mem, 8) == 50 && tr_ub(mem, 9) == 57 && tr_ub(mem, 19) == 46 && tr_ub(mem, 20) == 48 && tr_ub(mem, 21) == 48 && tr_ub(mem, 22) == 48 && tr_ub(mem, 23) == 90) ? 1 : 0 in
  let ok = (p1 + p2 + n1 + n2 + leap_ok) == 5 ? 1 : 0 in
  ok == 1 ? (
    let _w = sys_write(1, "OMNIROUTE_DB_PLAN_SELFTEST=PASS\n", 32) in 0 + (_w & 0)
  ) : (
    let _w = sys_write(2, "OMNIROUTE_DB_PLAN_SELFTEST=FAIL\n", 32) in 1 + (_w & 0)
  );

/// Handle --omniroute-hc-eval <http> <age> <grace> <prev_fail> <max_fail> <now> <last_restart> <cooldown>.
effect(mmap, write) fn tr_do_omniroute_hc_eval(argc:int) -> int =
  argc != 10 ? (
    let _e = sys_write(2, "WHAT: invalid arguments\nWHY: expected 8 numeric args\nFIX: --omniroute-hc-eval <http> <age> <grace> <prev_fail> <max_fail> <now> <last_restart> <cooldown>\n", 155) in
    64 + (_e & 0)
  ) : (
    let mem = sys_mmap_rw(16384) in
    let st = mem in
    let out = mem + 4096 in
    let sc = mem + 8192 in
    let k0 = om_parse_u64(cli_argv_ptr(2), st) in let http_c = buf_u64(st, 0) in
    let k1 = om_parse_u64(cli_argv_ptr(3), st) in let age_s = buf_u64(st, 0) in
    let k2 = om_parse_u64(cli_argv_ptr(4), st) in let grace_s = buf_u64(st, 0) in
    let k3 = om_parse_u64(cli_argv_ptr(5), st) in let prev_f = buf_u64(st, 0) in
    let k4 = om_parse_u64(cli_argv_ptr(6), st) in let max_f = buf_u64(st, 0) in
    let k5 = om_parse_u64(cli_argv_ptr(7), st) in let now_ep = buf_u64(st, 0) in
    let k6 = om_parse_u64(cli_argv_ptr(8), st) in let last_r = buf_u64(st, 0) in
    let k7 = om_parse_u64(cli_argv_ptr(9), st) in let cool_s = buf_u64(st, 0) in
    let act = (k0 + k1 + k2 + k3 + k4 + k5 + k6 + k7) == 8 ?
      oh_eval_policy(http_c, age_s, grace_s, prev_f, max_f, now_ep, last_r, cool_s, st + 64) : (0 - 1) in
    act < 0 ? (
      let _e = sys_write(2, "WHAT: invalid healthcheck parameters\nWHY: non-numeric input or max_failures=0\nFIX: pass 8 valid non-negative integers with max_failures>=1\n", 139) in
      64 + (_e & 0)
    ) : (
      let fl = buf_u64(st + 64, 8) in
      let rm = buf_u64(st + 64, 16) in
      let o0 = oh_w_j0(out, 0) in
      let o1 = act == 0 ? oh_w_ok(out, o0) : (
               act == 1 ? oh_w_gs(out, o0) : (
               act == 2 ? oh_w_wt(out, o0) : (
               act == 3 ? oh_w_cd(out, o0) : oh_w_rs(out, o0)))) in
      let o2 = oh_w_j1(out, o1) in
      let o3 = tr_wr_dec(out, o2, fl, sc) in
      let o4 = oh_w_j2(out, o3) in
      let o5 = tr_wr_dec(out, o4, rm, sc) in
      let _cl = buf_set_byte(out, o5, 125) + buf_set_byte(out, o5 + 1, 10) in
      let _w = sys_write(1, out, o5 + 2) in
      0 + ((_cl + _w) & 0)
    )
  );

/// Run deterministic positive and negative selftests for --omniroute-hc-eval.
effect(mmap, write) fn tr_do_omniroute_hc_eval_selftest() -> int =
  let st = sys_mmap_rw(4096) in
  let c0 = oh_eval_policy(200, 300, 180, 2, 3, 2000, 1000, 900, st) == 0 && buf_u64(st, 8) == 0 ? 1 : 0 in
  let c1 = oh_eval_policy(503, 10, 180, 0, 3, 2000, 0, 900, st) == 1 ? 1 : 0 in
  let c2 = oh_eval_policy(503, 300, 180, 1, 3, 2000, 0, 900, st) == 2 && buf_u64(st, 8) == 2 ? 1 : 0 in
  let c3 = oh_eval_policy(0, 300, 180, 2, 3, 2000, 1500, 900, st) == 3 && buf_u64(st, 16) == 400 ? 1 : 0 in
  let c4 = oh_eval_policy(500, 300, 180, 2, 3, 2500, 1500, 900, st) == 4 && buf_u64(st, 16) == 0 ? 1 : 0 in
  let n0 = oh_eval_policy(200, 300, 180, 0, 0, 2000, 0, 900, st) == (0 - 1) ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + n0) == 6 ? 1 : 0 in
  ok == 1 ? (
    let _w = sys_write(1, "OMNIROUTE_HC_EVAL_SELFTEST=PASS\n", 32) in 0 + (_w & 0)
  ) : (
    let _w = sys_write(2, "OMNIROUTE_HC_EVAL_SELFTEST=FAIL\n", 32) in 1 + (_w & 0)
  );

/// Return 1 if CLI arg matches '--peer-tunnel-guard'.
effect(mmap) fn ptg_eq_flag(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 8371473062170733869 && buf_u64(p, 8) == 8459780368620220021 && tr_ub(p, 16) == 97 && tr_ub(p, 17) == 114 && tr_ub(p, 18) == 100 && tr_ub(p, 19) == 0 ? 1 : 0);

/// Return 1 if CLI arg matches '--peer-tunnel-guard-selftest'.
effect(mmap) fn ptg_eq_selftest_flag(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 8371473062170733869 && buf_u64(p, 8) == 8459780368620220021 && buf_u64(p, 16) == 7380385434710602337 && tr_ub(p, 24) == 116 && tr_ub(p, 25) == 101 && tr_ub(p, 26) == 115 && tr_ub(p, 27) == 116 && tr_ub(p, 28) == 0 ? 1 : 0);

/// Return 1 if CLI arg matches '--selftest'.
effect(mmap) fn ptg_eq_selftest(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 7310580710873705773 && tr_ub(p, 8) == 115 && tr_ub(p, 9) == 116 && tr_ub(p, 10) == 0 ? 1 : 0);

/// Return 1 if CLI arg matches '--env-file'.
effect(mmap) fn ptg_eq_env_file(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 7594807808288435501 && tr_ub(p, 8) == 108 && tr_ub(p, 9) == 101 && tr_ub(p, 10) == 0 ? 1 : 0);

/// Write constant 'LOCAL_PORT' into buffer b.
effect(mmap) fn ptg_k_lp(b:int) -> int = ((buf_set_u64(b, 0, 5715172708250242892) + buf_set_u64(b, 8, 21586)) & 0) + 10;

/// Write constant 'REMOTE_PORT' into buffer b.
effect(mmap) fn ptg_k_rp(b:int) -> int = ((buf_set_u64(b, 0, 5791423874231780690) + buf_set_u64(b, 8, 5526095)) & 0) + 11;

/// Write constant 'REMOTE_SSH_PORT' into buffer b.
effect(mmap) fn ptg_k_rsp(b:int) -> int = ((buf_set_u64(b, 0, 6007596656345564498) + buf_set_u64(b, 8, 23734398648010835)) & 0) + 15;

/// Write constant 'REMOTE_HOST' into buffer b.
effect(mmap) fn ptg_k_rh(b:int) -> int = ((buf_set_u64(b, 0, 5214963121928357202) + buf_set_u64(b, 8, 5526351)) & 0) + 11;

/// Write constant 'REMOTE_HOST_KEY_ALIAS' into buffer b.
effect(mmap) fn ptg_k_ra(b:int) -> int = ((buf_set_u64(b, 0, 5214963121928357202) + buf_set_u64(b, 8, 6870598896554627919) + buf_set_u64(b, 16, 357577608257)) & 0) + 21;

/// Write constant 'REMOTE_USER' into buffer b.
effect(mmap) fn ptg_k_ru(b:int) -> int = ((buf_set_u64(b, 0, 6151711844421420370) + buf_set_u64(b, 8, 5391699)) & 0) + 11;

/// Write constant 'SSH_IDENTITY_FILE' into buffer b.
effect(mmap) fn ptg_k_id(b:int) -> int = ((buf_set_u64(b, 0, 5639989190273291091) + buf_set_u64(b, 8, 5497002195516934484) + buf_set_u64(b, 16, 69)) & 0) + 17;

/// Write constant '/usr/bin/ssh' into buffer b.
effect(mmap) fn ptg_s_ssh(b:int) -> int = ((buf_set_u64(b, 0, 7955998172649846063) + buf_set_u64(b, 8, 1752396591)) & 0) + 12;

/// Write constant '/root/.ssh/mcp_fleet_known_hosts' into buffer b.
effect(mmap) fn ptg_s_kh(b:int) -> int = ((buf_set_u64(b, 0, 8299623340422689327) + buf_set_u64(b, 8, 7376738286992058483) + buf_set_u64(b, 16, 8029473243367040364) + buf_set_u64(b, 24, 8319401333989797495) + buf_set_u64(b, 32, 0)) & 0) + 32;

/// Write constant '/proc/self/environ' into buffer b.
effect(mmap) fn ptg_s_penv(b:int) -> int = ((buf_set_u64(b, 0, 7310238724270485551) + buf_set_u64(b, 8, 8244250809394488940) + buf_set_u64(b, 16, 28271)) & 0) + 18;

/// Write constant '/tmp/gs-ptg-st-' into buffer b.
effect(mmap) fn ptg_s_stpfx(b:int) -> int = ((buf_set_u64(b, 0, 3275074807475827759) + buf_set_u64(b, 8, 12794411983795312)) & 0) + 15;

/// Write constant '/e.env' into buffer b.
effect(mmap) fn ptg_s_eenv(b:int) -> int = ((buf_set_u64(b, 0, 130216516019503)) & 0) + 6;

/// Write constant '/id' into buffer b.
effect(mmap) fn ptg_s_id(b:int) -> int = ((buf_set_u64(b, 0, 6580527)) & 0) + 3;

/// Write constant '/bad' into buffer b.
effect(mmap) fn ptg_s_bad(b:int) -> int = ((buf_set_u64(b, 0, 1684103727)) & 0) + 4;

/// Write constant '/sym' into buffer b.
effect(mmap) fn ptg_s_sym(b:int) -> int = ((buf_set_u64(b, 0, 1836675887)) & 0) + 4;

/// Write constant '/ssh' into buffer b.
effect(mmap) fn ptg_s_sshf(b:int) -> int = ((buf_set_u64(b, 0, 1752396591)) & 0) + 4;

/// Write constant '/kh' into buffer b.
effect(mmap) fn ptg_s_khf(b:int) -> int = ((buf_set_u64(b, 0, 6843183)) & 0) + 3;

/// Write constant '/no' into buffer b.
effect(mmap) fn ptg_s_no(b:int) -> int = ((buf_set_u64(b, 0, 7302703)) & 0) + 3;

/// Write constant 'LOCAL_PORT=19001\nREMOTE_PORT=19002\nREMOTE_SSH_PORT=22\nREMOTE_HOST=10.66.0.2\nREMOTE_HOST_KEY_ALIAS=de2-peer\nREMOTE_USER=tunnel\nSSH_IDENTITY_FILE=' into buffer b.
effect(mmap) fn ptg_s_envtpl(b:int) -> int = ((buf_set_u64(b, 0, 5715172708250242892) + buf_set_u64(b, 8, 3544385928937952338) + buf_set_u64(b, 16, 6864985906571727370) + buf_set_u64(b, 24, 3474862726970494800) + buf_set_u64(b, 32, 6075159382470570544) + buf_set_u64(b, 40, 5715172691373416261) + buf_set_u64(b, 48, 4995066147414824018) + buf_set_u64(b, 56, 6003096402330406733) + buf_set_u64(b, 64, 3329908546491989332) + buf_set_u64(b, 72, 5714299720863723056) + buf_set_u64(b, 80, 6869206931628574036) + buf_set_u64(b, 88, 4704375129421464907) + buf_set_u64(b, 96, 7309391889694997843) + buf_set_u64(b, 104, 6075159382470586981) + buf_set_u64(b, 112, 8375941339683315525) + buf_set_u64(b, 120, 6004154188889484917) + buf_set_u64(b, 128, 5283934322217803592) + buf_set_u64(b, 136, 4415018887303616852)) & 0) + 144;

/// Write constant 'REMOTE_PORT=22\n' into buffer b.
effect(mmap) fn ptg_s_badenv(b:int) -> int = ((buf_set_u64(b, 0, 5791423874231780690) + buf_set_u64(b, 8, 2869941125796431)) & 0) + 15;

/// Write constant '0' into buffer b.
effect(mmap) fn ptg_s_p0(b:int) -> int = ((buf_set_u64(b, 0, 48)) & 0) + 1;

/// Write constant '65536' into buffer b.
effect(mmap) fn ptg_s_p65536(b:int) -> int = ((buf_set_u64(b, 0, 232787359030)) & 0) + 5;

/// Write constant '22a' into buffer b.
effect(mmap) fn ptg_s_p22a(b:int) -> int = ((buf_set_u64(b, 0, 6369842)) & 0) + 3;

/// Write constant '65535' into buffer b.
effect(mmap) fn ptg_s_p65535(b:int) -> int = ((buf_set_u64(b, 0, 228492391734)) & 0) + 5;

/// Write constant '-bad.host' into buffer b.
effect(mmap) fn ptg_s_hbad1(b:int) -> int = ((buf_set_u64(b, 0, 8317981585238483501) + buf_set_u64(b, 8, 116)) & 0) + 9;

/// Write constant 'bad host' into buffer b.
effect(mmap) fn ptg_s_hbad2(b:int) -> int = ((buf_set_u64(b, 0, 8391173023732097378)) & 0) + 8;

/// Write constant 'user:name' into buffer b.
effect(mmap) fn ptg_s_ubad(b:int) -> int = ((buf_set_u64(b, 0, 7881702020181488501) + buf_set_u64(b, 8, 101)) & 0) + 9;

/// Write constant 'k\n' into buffer b.
effect(mmap) fn ptg_s_kdata(b:int) -> int = ((buf_set_u64(b, 0, 2667)) & 0) + 2;

/// Return 1 if byte is ASCII digit 0..9.
effect(mmap) fn ptg_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Return 1 if byte is ASCII alpha A..Z or a..z.
effect(mmap) fn ptg_is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;

/// Return 1 if byte is valid for REMOTE_HOST or REMOTE_HOST_KEY_ALIAS ([A-Za-z0-9._:-]).
effect(mmap) fn ptg_is_host_ch(c:int) -> int =
  (ptg_is_alpha(c) == 1 || ptg_is_digit(c) == 1 || c == 46 || c == 95 || c == 58 || c == 45) ? 1 : 0;

/// Return 1 if byte is valid for REMOTE_USER ([A-Za-z0-9._-]).
effect(mmap) fn ptg_is_user_ch(c:int) -> int =
  (ptg_is_alpha(c) == 1 || ptg_is_digit(c) == 1 || c == 46 || c == 95 || c == 45) ? 1 : 0;

/// Return 1 if byte is valid for SSH_IDENTITY_FILE path (printable ASCII, no whitespace).
effect(mmap) fn ptg_is_path_ch(c:int) -> int = (c >= 33 && c <= 126) ? 1 : 0;

/// Advance port validation by one byte; acc packs (bad:1 | (val<<1)).
effect(mmap) fn ptg_val_port_step(acc:int, i:int, cfg:int) -> int =
  let bad = acc & 1 in
  let val = acc >> 1 in
  let len = buf_u64(cfg, 8) in
  (bad != 0 || i >= len) ? acc : (
    let ch = tr_ub(buf_u64(cfg, 0), i) in
    ptg_is_digit(ch) == 0 ? 1 : (
      let nv = (val * 10) + (ch - 48) in
      nv > 65535 ? 1 : (nv << 1)
    )
  );

/// Validate ASCII decimal port string in [1, 65535].
effect(mmap) fn ptg_val_port(p:int, len:int, sc:int) -> int =
  (len <= 0 || len > 5) ? 0 : (
    let u = buf_set_u64(sc, 0, p) + buf_set_u64(sc, 8, len) in
    let r = iterate(ptg_val_port_step, 6, 0, sc) in
    ((r & 1) == 0 && (r >> 1) >= 1 && (r >> 1) <= 65535 ? 1 : 0) + (u & 0)
  );

/// Advance character-class validation by one byte.
effect(mmap) fn ptg_val_cls_step(acc:int, i:int, cfg:int) -> int =
  let len = buf_u64(cfg, 8) in
  (acc != 0 || i >= len) ? acc : (
    let ch = tr_ub(buf_u64(cfg, 0), i) in
    let cls = buf_u64(cfg, 16) in
    let ok = cls == 0 ? ptg_is_host_ch(ch) : (cls == 1 ? ptg_is_user_ch(ch) : ptg_is_path_ch(ch)) in
    ok == 1 ? 0 : 1
  );

/// Validate non-empty value against class (0=host/alias, 1=user, 2=path) with no leading '-'.
effect(mmap) fn ptg_val_cls(p:int, len:int, cls:int, sc:int) -> int =
  (len <= 0 || len > 255) ? 0 : (
    (cls != 2 && tr_ub(p, 0) == 45) ? 0 : (
      let u = buf_set_u64(sc, 0, p) + buf_set_u64(sc, 8, len) + buf_set_u64(sc, 16, cls) in
      (iterate(ptg_val_cls_step, 256, 0, sc) == 0 ? 1 : 0) + (u & 0)
    )
  );

/// Emit fixed value-free JSON failure and return 78.
effect(fs_rw, write) fn ptg_fail_id(code:int) -> int =
  let w1 = sys_write(2, "{\"ok\":false,\"guard\":\"peer_tunnel_guard\",\"state\":\"FAIL\",\"reason\":\"", 65) in
  let w2 = code == 0 ? sys_write(2, "missing_key", 11) : (
           code == 1 ? sys_write(2, "bad_port", 8) : (
           code == 2 ? sys_write(2, "bad_host", 8) : (
           code == 3 ? sys_write(2, "bad_alias", 9) : (
           code == 4 ? sys_write(2, "bad_user", 8) : (
           code == 5 ? sys_write(2, "bad_id_path", 11) : (
           code == 6 ? sys_write(2, "id_file_stat", 12) : (
           code == 7 ? sys_write(2, "ssh_bin_missing", 15) : (
           code == 8 ? sys_write(2, "known_hosts_missing", 19) : (
           code == 9 ? sys_write(2, "env_file_stat", 13) : sys_write(2, "bad_args", 8)
           ))))))))) in
  let w3 = sys_write(2, "\",\"code\":78}\n", 13) in
  78 + ((w1 + w2 + w3) & 0);

/// Emit fixed value-free JSON pass and return 0.
effect(fs_rw, write) fn ptg_ok() -> int =
  0 + (sys_write(1, "{\"ok\":true,\"guard\":\"peer_tunnel_guard\",\"state\":\"PASS\",\"keys\":7}\n", 64) & 0);

/// Check O_NOFOLLOW regular file; when strict0600==1 require uid==0 and mode==0600.
effect(mmap, fs_ro, openat, close) fn ptg_check_file(path:int, strict0600:int, sbuf:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (
    let fs = sys_fstat(fd, sbuf) in
    let _cl = sys_close(fd) in
    fs != 0 ? (0 + (_cl & 0)) : (
      let word = buf_u64(sbuf, 24) in
      let mode = word & 65535 in
      let uid = (word >> 32) & 4294967295 in
      let is_reg = (mode & 61440) == 32768 ? 1 : 0 in
      let perm_ok = strict0600 == 0 ? 1 : ((uid == 0 && (mode & 4095) == 384) ? 1 : 0) in
      (is_reg == 1 && perm_ok == 1 ? 1 : 0) + (_cl & 0)
    )
  );

/// Return 1 if slice buf[off..off+klen) matches key buffer and is followed by '='.
effect(mmap) fn ptg_key_eq(buf:int, off:int, blen:int, kbuf:int, klen:int, sc:int) -> int =
  (off + klen >= blen) ? 0 : (
    tr_ub(buf, off + klen) != 61 ? 0 : tr_eq_at(buf, off, kbuf, klen, sc)
  );

/// Copy one byte from src[soff+i] to dst[i].
effect(mmap) fn ptg_copy_z_step(cfg:int, i:int, _u:int) -> int =
  let u = tr_sb(buf_u64(cfg, 0), i, tr_ub(buf_u64(cfg, 8), buf_u64(cfg, 16) + i)) in
  cfg + (u & 0);

/// Copy slice src[soff..soff+n) to dst as NUL-terminated string.
effect(mmap) fn ptg_copy_z(dst:int, src:int, soff:int, n:int, sc:int) -> int =
  let u = buf_set_u64(sc, 0, dst) + buf_set_u64(sc, 8, src) + buf_set_u64(sc, 16, soff) in
  let _c = n > 0 ? iterate(ptg_copy_z_step, n, sc, 0) : 0 in
  let _z = buf_set_byte(dst, n, 0) in
  n + ((u + _c + _z) & 0);

/// Advance entry scan to next separator byte (0 for environ, 10 for env file).
effect(mmap) fn ptg_find_sep_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let pos = buf_u64(cfg, 8) + i in
    pos >= buf_u64(cfg, 16) ? pos : (
      tr_ub(buf_u64(cfg, 0), pos) == buf_u64(cfg, 24) ? pos : (0 - 1)
    )
  );

/// Find offset of separator byte in buf[off..blen) or blen if absent.
effect(mmap) fn ptg_find_sep(buf:int, off:int, blen:int, sep:int, sc:int) -> int =
  let u = buf_set_u64(sc, 0, buf) + buf_set_u64(sc, 8, off) + buf_set_u64(sc, 16, blen) + buf_set_u64(sc, 24, sep) in
  let r = iterate(ptg_find_sep_step, 512, 0 - 1, sc) in
  (r < 0 ? blen : r) + (u & 0);

/// Return value start offset after stripping matching surrounding single quotes.
effect(mmap) fn ptg_unq_off(buf:int, off:int, len:int) -> int =
  (len >= 2 && tr_ub(buf, off) == 39 && tr_ub(buf, off + len - 1) == 39) ? (off + 1) : off;

/// Return value length after stripping matching surrounding single quotes.
effect(mmap) fn ptg_unq_len(buf:int, off:int, len:int) -> int =
  (len >= 2 && tr_ub(buf, off) == 39 && tr_ub(buf, off + len - 1) == 39) ? (len - 2) : len;

/// Write constant "LOCAL_PORT='19001'\nREMOTE_PORT='19002'\nREMOTE_SSH_PORT='22'\nREMOTE_HOST='10.66.0.2'\nREMOTE_HOST_KEY_ALIAS='de2-peer'\nREMOTE_USER='tunnel'\nSSH_IDENTITY_FILE=" into buffer b.
effect(mmap) fn ptg_s_qenvtpl(b:int) -> int = ((buf_set_u64(b, 0, 5715172708250242892) + buf_set_u64(b, 8, 3472338195977163858) + buf_set_u64(b, 16, 6075159382470567729) + buf_set_u64(b, 24, 2827508853553258309) + buf_set_u64(b, 32, 5911580557387512113) + buf_set_u64(b, 40, 6004247479586868549) + buf_set_u64(b, 48, 2827508853553258312) + buf_set_u64(b, 56, 5714299720863003186) + buf_set_u64(b, 64, 4419248734339024212) + buf_set_u64(b, 72, 3471771969080275239) + buf_set_u64(b, 80, 5714299720863003182) + buf_set_u64(b, 88, 6869206931628574036) + buf_set_u64(b, 96, 4704375129421464907) + buf_set_u64(b, 104, 8083172317253287251) + buf_set_u64(b, 112, 5567946717878445413) + buf_set_u64(b, 120, 5928236110638830671) + buf_set_u64(b, 128, 7810770549439997757) + buf_set_u64(b, 136, 4920568832119212583) + buf_set_u64(b, 144, 5070869923984854597) + buf_set_u64(b, 152, 1027951689)) & 0) + 156;

/// Write constant "LOCAL_PORT='19001\nREMOTE_PORT=19002\nREMOTE_SSH_PORT=22\nREMOTE_HOST=10.66.0.2\nREMOTE_HOST_KEY_ALIAS=de2-peer\nREMOTE_USER=tunnel\nSSH_IDENTITY_FILE=" into buffer b.
effect(mmap) fn ptg_s_qbad(b:int) -> int = ((buf_set_u64(b, 0, 5715172708250242892) + buf_set_u64(b, 8, 3472338195977163858) + buf_set_u64(b, 16, 4995705079954803249) + buf_set_u64(b, 24, 4121142566388191327) + buf_set_u64(b, 32, 5714299720863723568) + buf_set_u64(b, 40, 5791427168539985236) + buf_set_u64(b, 48, 5911592652235887183) + buf_set_u64(b, 56, 5712920878691339589) + buf_set_u64(b, 64, 3906360511309894739) + buf_set_u64(b, 72, 5567946718058524718) + buf_set_u64(b, 80, 6076287494507549775) + buf_set_u64(b, 88, 5281668340774161247) + buf_set_u64(b, 96, 8083172317254734657) + buf_set_u64(b, 104, 5714299720867931493) + buf_set_u64(b, 112, 4418670408620787028) + buf_set_u64(b, 120, 5983714237815354740) + buf_set_u64(b, 128, 6074869106960451667) + buf_set_u64(b, 136, 4993446653443265609) + buf_set_u64(b, 144, 61)) & 0) + 145;

/// Store parsed key presence bit and validate value into state buffer.
effect(mmap) fn ptg_record_kv(st:int, buf:int, off:int, endp:int, blen:int, sc:int, kbuf:int) -> int =
  let id_dst = st + 128 in
  ptg_key_eq(buf, off, blen, kbuf, ptg_k_lp(kbuf), sc) == 1 ? (
    let ro = off + 11 in let rl = endp - ro in
    let _b = buf_set_u64(st, 0, buf_u64(st, 0) | 1) in
    let _e = ptg_val_port(buf + ptg_unq_off(buf, ro, rl), ptg_unq_len(buf, ro, rl), sc) == 1 ? 0 : buf_set_u64(st, 8, 1) in
    (_b + _e) & 0
  ) : (ptg_key_eq(buf, off, blen, kbuf, ptg_k_rp(kbuf), sc) == 1 ? (
    let ro = off + 12 in let rl = endp - ro in
    let _b = buf_set_u64(st, 0, buf_u64(st, 0) | 2) in
    let _e = ptg_val_port(buf + ptg_unq_off(buf, ro, rl), ptg_unq_len(buf, ro, rl), sc) == 1 ? 0 : buf_set_u64(st, 8, 1) in
    (_b + _e) & 0
  ) : (ptg_key_eq(buf, off, blen, kbuf, ptg_k_rsp(kbuf), sc) == 1 ? (
    let ro = off + 16 in let rl = endp - ro in
    let _b = buf_set_u64(st, 0, buf_u64(st, 0) | 4) in
    let _e = ptg_val_port(buf + ptg_unq_off(buf, ro, rl), ptg_unq_len(buf, ro, rl), sc) == 1 ? 0 : buf_set_u64(st, 8, 1) in
    (_b + _e) & 0
  ) : (ptg_key_eq(buf, off, blen, kbuf, ptg_k_rh(kbuf), sc) == 1 ? (
    let ro = off + 12 in let rl = endp - ro in
    let _b = buf_set_u64(st, 0, buf_u64(st, 0) | 8) in
    let _e = ptg_val_cls(buf + ptg_unq_off(buf, ro, rl), ptg_unq_len(buf, ro, rl), 0, sc) == 1 ? 0 : buf_set_u64(st, 8, 2) in
    (_b + _e) & 0
  ) : (ptg_key_eq(buf, off, blen, kbuf, ptg_k_ra(kbuf), sc) == 1 ? (
    let ro = off + 22 in let rl = endp - ro in
    let _b = buf_set_u64(st, 0, buf_u64(st, 0) | 16) in
    let _e = ptg_val_cls(buf + ptg_unq_off(buf, ro, rl), ptg_unq_len(buf, ro, rl), 0, sc) == 1 ? 0 : buf_set_u64(st, 8, 3) in
    (_b + _e) & 0
  ) : (ptg_key_eq(buf, off, blen, kbuf, ptg_k_ru(kbuf), sc) == 1 ? (
    let ro = off + 12 in let rl = endp - ro in
    let _b = buf_set_u64(st, 0, buf_u64(st, 0) | 32) in
    let _e = ptg_val_cls(buf + ptg_unq_off(buf, ro, rl), ptg_unq_len(buf, ro, rl), 1, sc) == 1 ? 0 : buf_set_u64(st, 8, 4) in
    (_b + _e) & 0
  ) : (ptg_key_eq(buf, off, blen, kbuf, ptg_k_id(kbuf), sc) == 1 ? (
    let ro = off + 18 in let rl = endp - ro in
    let voff = ptg_unq_off(buf, ro, rl) in
    let vlen = ptg_unq_len(buf, ro, rl) in
    let _b = buf_set_u64(st, 0, buf_u64(st, 0) | 64) in
    let _c = ptg_val_cls(buf + voff, vlen, 2, sc) == 1 ? ptg_copy_z(id_dst, buf, voff, vlen, sc) : buf_set_u64(st, 8, 5) in
    (_b + _c) & 0
  ) : 0))))));

/// Iterate one key=value entry from buffer using separator sep.
effect(mmap) fn ptg_scan_step(off:int, _i:int, cfg:int) -> int =
  let blen = buf_u64(cfg, 8) in
  off >= blen ? off : (
    let buf = buf_u64(cfg, 0) in
    let sep = buf_u64(cfg, 16) in
    let st = buf_u64(cfg, 24) in
    let sc = buf_u64(cfg, 32) in
    let kbuf = buf_u64(cfg, 40) in
    let endp = ptg_find_sep(buf, off, blen, sep, sc) in
    let eff = (endp > off && tr_ub(buf, endp - 1) == 13) ? (endp - 1) : endp in
    let _r = (eff > off && tr_ub(buf, off) != 35) ? ptg_record_kv(st, buf, off, eff, blen, sc, kbuf) : 0 in
    (endp + 1) + (_r & 0)
  );

/// Validate peer-tunnel env buffer and required files; return 0 on PASS or 78 on FAIL.
effect(mmap, fs_ro, fs_rw, openat, read, write, close) fn ptg_validate_buf(buf:int, blen:int, sep:int, ssh_path:int, kh_path:int, mem:int, quiet:int) -> int =
  let st = mem in
  let sc = mem + 512 in
  let sbuf = mem + 1024 in
  let cfg = mem + 1280 in
  let kbuf = mem + 1536 in
  let _z = buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, 0) in
  let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, blen) +
           buf_set_u64(cfg, 16, sep) + buf_set_u64(cfg, 24, st) +
           buf_set_u64(cfg, 32, sc) + buf_set_u64(cfg, 40, kbuf) in
  let _it = blen > 0 ? iterate(ptg_scan_step, 512, 0, cfg) : 0 in
  let mask = buf_u64(st, 0) in
  let err = buf_u64(st, 8) + ((_z + _c + _it) & 0) in
  mask != 127 ? (quiet == 1 ? 78 : ptg_fail_id(0)) : (
  err >= 1 && err <= 5 ? (quiet == 1 ? 78 : ptg_fail_id(err)) : (
  ptg_check_file(st + 128, 1, sbuf) == 0 ? (quiet == 1 ? 78 : ptg_fail_id(6)) : (
  ptg_check_file(ssh_path, 0, sbuf) == 0 ? (quiet == 1 ? 78 : ptg_fail_id(7)) : (
  ptg_check_file(kh_path, 0, sbuf) == 0 ? (quiet == 1 ? 78 : ptg_fail_id(8)) : (
    quiet == 1 ? 0 : ptg_ok()
  )))));

/// Read file bytes via O_NOFOLLOW (optional strict uid=0 mode 0600 check).
effect(mmap, fs_ro, openat, read, close) fn ptg_read_file(path:int, buf:int, maxn:int, strict0600:int, sbuf:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let fs = sys_fstat(fd, sbuf) in
    let word = buf_u64(sbuf, 24) in
    let mode = word & 65535 in
    let uid = (word >> 32) & 4294967295 in
    let ok = (fs == 0 && (mode & 61440) == 32768 && (strict0600 == 0 || (uid == 0 && (mode & 4095) == 384))) ? 1 : 0 in
    let nr = ok == 1 ? sys_read(fd, buf, maxn) : (0 - 2) in
    let _cl = sys_close(fd) in
    nr + (_cl & 0)
  );

/// Write temp file with requested permission mode for selftest.
effect(mmap, fs_rw, openat, write, close) fn ptg_st_mkfile(path:int, data:int, n:int, mode:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, mode) in
  fd < 0 ? (0 - 1) : (
    let nw = sys_write(fd, data, n) in
    let fm = sys_fchmod(fd, mode) in
    let _cl = sys_close(fd) in
    (nw == n && fm == 0 ? 0 : (0 - 1)) + (_cl & 0)
  );

/// Copy valid peer-tunnel env template using id_path into out buffer.
effect(mmap) fn ptg_st_build_env(out:int, id_path:int, id_len:int, lit:int, sc:int) -> int =
  let l1 = ptg_s_envtpl(lit) in
  let _a = tr_wr_str(out, 0, lit, l1, sc) in
  let _b = tr_wr_str(out, l1, id_path, id_len, sc) in
  let _c = buf_set_byte(out, l1 + id_len, 10) in
  (l1 + id_len + 1) + ((_a + _b + _c) & 0);

/// Run --peer-tunnel-guard self-tests in an isolated /tmp directory.
effect(mmap, fs_ro, fs_rw, openat, read, write, close) fn ptg_do_selftest() -> int =
  let mem = sys_mmap_rw(131072) in
  let work = mem + 4096 in
  let sc = mem + 8192 in
  let lit = mem + 10240 in
  let root = mem + 12288 in
  let fenv = mem + 12800 in
  let fid = mem + 13312 in
  let fbad = mem + 13824 in
  let fsym = mem + 14336 in
  let fssh = mem + 14848 in
  let fkh = mem + 15360 in
  let fmiss = mem + 15872 in
  let ebuf = mem + 16384 in
  let p0 = ptg_s_stpfx(root) in
  let rl = tr_wr_dec(root, p0, sys_getpid(), sc) in
  let _rz = buf_set_byte(root, rl, 0) in
  let _mk = sys_mkdir(root, 448) in
  let _l1 = tr_wr_str(fenv, 0, root, rl, sc) + tr_wr_str(fenv, rl, lit, ptg_s_eenv(lit) + 1, sc) in
  let _l2 = tr_wr_str(fid, 0, root, rl, sc) + tr_wr_str(fid, rl, lit, ptg_s_id(lit) + 1, sc) in
  let _l3 = tr_wr_str(fbad, 0, root, rl, sc) + tr_wr_str(fbad, rl, lit, ptg_s_bad(lit) + 1, sc) in
  let _l4 = tr_wr_str(fsym, 0, root, rl, sc) + tr_wr_str(fsym, rl, lit, ptg_s_sym(lit) + 1, sc) in
  let _l5 = tr_wr_str(fssh, 0, root, rl, sc) + tr_wr_str(fssh, rl, lit, ptg_s_sshf(lit) + 1, sc) in
  let _l6 = tr_wr_str(fkh, 0, root, rl, sc) + tr_wr_str(fkh, rl, lit, ptg_s_khf(lit) + 1, sc) in
  let _l7 = tr_wr_str(fmiss, 0, root, rl, sc) + tr_wr_str(fmiss, rl, lit, ptg_s_no(lit) + 1, sc) in
  let kd = ptg_s_kdata(lit) in
  let _w1 = ptg_st_mkfile(fid, lit, kd, 384) in
  let _w2 = ptg_st_mkfile(fbad, lit, kd, 420) in
  let _w3 = sys_symlink(fid, fsym) in
  let _w4 = ptg_st_mkfile(fssh, lit, kd, 493) in
  let _w5 = ptg_st_mkfile(fkh, lit, kd, 420) in
  let el = ptg_st_build_env(ebuf, fid, rl + 3, lit, sc) in
  let _w6 = ptg_st_mkfile(fenv, ebuf, el, 384) in
  let t1 = ptg_validate_buf(ebuf, el, 10, fssh, fkh, work, 1) == 0 ? 1 : 0 in
  let t2 = ptg_val_port(lit, ptg_s_p0(lit), sc) == 0 ? 1 : 0 in
  let t3 = ptg_val_port(lit, ptg_s_p65536(lit), sc) == 0 ? 1 : 0 in
  let t4 = ptg_val_port(lit, ptg_s_p22a(lit), sc) == 0 ? 1 : 0 in
  let t5 = ptg_val_port(lit, ptg_s_p65535(lit), sc) == 1 ? 1 : 0 in
  let t6 = ptg_val_cls(lit, ptg_s_hbad1(lit), 0, sc) == 0 ? 1 : 0 in
  let t7 = ptg_val_cls(lit, ptg_s_hbad2(lit), 0, sc) == 0 ? 1 : 0 in
  let t8 = ptg_val_cls(lit, ptg_s_ubad(lit), 1, sc) == 0 ? 1 : 0 in
  let el_bad = ptg_st_build_env(ebuf, fbad, rl + 4, lit, sc) in
  let t9 = ptg_validate_buf(ebuf, el_bad, 10, fssh, fkh, work, 1) == 78 ? 1 : 0 in
  let el_sym = ptg_st_build_env(ebuf, fsym, rl + 4, lit, sc) in
  let t10 = ptg_validate_buf(ebuf, el_sym, 10, fssh, fkh, work, 1) == 78 ? 1 : 0 in
  let t11 = ptg_validate_buf(ebuf, el, 10, fssh, fmiss, work, 1) == 78 ? 1 : 0 in
  let t12 = ptg_validate_buf(lit, ptg_s_badenv(lit), 10, fssh, fkh, work, 1) == 78 ? 1 : 0 in
  let t13 = ptg_read_file(fbad, ebuf, 1024, 1, work + 1024) < 0 ? 1 : 0 in
  let t14 = ptg_read_file(fenv, ebuf, 1024, 1, work + 1024) == el ? 1 : 0 in
  let ql1 = ptg_s_qenvtpl(lit) in
  let _qa = tr_wr_str(ebuf, 0, lit, ql1, sc) + buf_set_byte(ebuf, ql1, 39) + tr_wr_str(ebuf, ql1 + 1, fid, rl + 3, sc) + buf_set_byte(ebuf, ql1 + rl + 4, 39) + buf_set_byte(ebuf, ql1 + rl + 5, 10) in
  let t15 = ptg_validate_buf(ebuf, ql1 + rl + 6, 10, fssh, fkh, work, 1) == 0 ? 1 : 0 in
  let qb1 = ptg_s_qbad(lit) in
  let _qb = tr_wr_str(ebuf, 0, lit, qb1, sc) + tr_wr_str(ebuf, qb1, fid, rl + 3, sc) + buf_set_byte(ebuf, qb1 + rl + 3, 10) in
  let t16 = ptg_validate_buf(ebuf, qb1 + rl + 4, 10, fssh, fkh, work, 1) == 78 ? 1 : 0 in
  let _cl = sys_unlinkat(0 - 100, fenv, 0) + sys_unlinkat(0 - 100, fid, 0) +
            sys_unlinkat(0 - 100, fbad, 0) + sys_unlinkat(0 - 100, fsym, 0) +
            sys_unlinkat(0 - 100, fssh, 0) + sys_unlinkat(0 - 100, fkh, 0) +
            sys_unlinkat(0 - 100, root, 512) in
  let pass = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12 + t13 + t14 + t15 + t16 in
  let _s = (_qa + _qb + _rz + _mk + _l1 + _l2 + _l3 + _l4 + _l5 + _l6 + _l7 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _cl) & 0 in
  pass == 16 ? (
    0 + (sys_write(1, "PEER_TUNNEL_GUARD_SELFTEST=PASS cases=16\n", 41) & 0) + _s
  ) : (
    let _e1 = sys_write(2, "PEER_TUNNEL_GUARD_SELFTEST=FAIL pass=", 37) in
    let _e2 = sys_write(2, sc, tr_wr_dec(sc, 0, pass, sc + 64)) in
    let _e3 = sys_write(2, "/16\n", 4) in
    1 + ((_e1 + _e2 + _e3) & 0) + _s
  );

/// Run --peer-tunnel-guard validating env file or /proc/self/environ and SSH files.
effect(mmap, fs_ro, fs_rw, openat, read, write, close) fn ptg_do_guard(argc:int) -> int =
  let mem = sys_mmap_rw(131072) in
  let buf = mem + 4096 in
  let work = mem + 69632 in
  let sbuf = mem + 70656 in
  let p_ssh = mem + 73728 in
  let p_kh = mem + 73984 in
  let p_env = mem + 74240 in
  let _lp = (ptg_s_ssh(p_ssh) + ptg_s_kh(p_kh) + ptg_s_penv(p_env)) & 0 in
  let a2 = argc >= 3 ? cli_argv_ptr(2) : 0 in
  (argc == 3 && ptg_eq_selftest(a2) == 1) ? ptg_do_selftest() : (
  (argc == 4 && ptg_eq_env_file(a2) == 1) ? (
    let nr = ptg_read_file(cli_argv_ptr(3), buf, 65536, 1, sbuf) in
    nr < 0 ? (ptg_fail_id(9) + _lp) : (ptg_validate_buf(buf, nr, 10, p_ssh, p_kh, work, 0) + _lp)
  ) : (
  argc == 2 ? (
    let nr = ptg_read_file(p_env, buf, 65536, 0, sbuf) in
    nr < 0 ? (ptg_fail_id(9) + _lp) : (ptg_validate_buf(buf, nr, 0, p_ssh, p_kh, work, 0) + _lp)
  ) : (ptg_fail_id(10) + _lp)
  ));

/// Match CLI flag --myvpn-transit-monitor.
effect(mmap) fn p1_eq_flag_mtm(p:int) -> int = (tr_ub(p,0)==45 && tr_ub(p,1)==45 && tr_ub(p,2)==109 && tr_ub(p,3)==121 && tr_ub(p,4)==118 && tr_ub(p,5)==112 && tr_ub(p,6)==110 && tr_ub(p,7)==45 && tr_ub(p,8)==116 && tr_ub(p,9)==114 && tr_ub(p,10)==97 && tr_ub(p,11)==110 && tr_ub(p,12)==115 && tr_ub(p,13)==105 && tr_ub(p,14)==116 && tr_ub(p,15)==45 && tr_ub(p,16)==109 && tr_ub(p,17)==111 && tr_ub(p,18)==110 && tr_ub(p,19)==105 && tr_ub(p,20)==116 && tr_ub(p,21)==111 && tr_ub(p,22)==114 && tr_ub(p,23)==0) ? 1 : 0;

/// Match CLI flag --myvpn-transit-monitor-selftest.
effect(mmap) fn p1_eq_flag_mtm_st(p:int) -> int = (tr_ub(p,0)==45 && tr_ub(p,1)==45 && tr_ub(p,2)==109 && tr_ub(p,3)==121 && tr_ub(p,4)==118 && tr_ub(p,5)==112 && tr_ub(p,6)==110 && tr_ub(p,7)==45 && tr_ub(p,8)==116 && tr_ub(p,9)==114 && tr_ub(p,10)==97 && tr_ub(p,11)==110 && tr_ub(p,12)==115 && tr_ub(p,13)==105 && tr_ub(p,14)==116 && tr_ub(p,15)==45 && tr_ub(p,16)==109 && tr_ub(p,17)==111 && tr_ub(p,18)==110 && tr_ub(p,19)==105 && tr_ub(p,20)==116 && tr_ub(p,21)==111 && tr_ub(p,22)==114 && tr_ub(p,23)==45 && tr_ub(p,24)==115 && tr_ub(p,25)==101 && tr_ub(p,26)==108 && tr_ub(p,27)==102 && tr_ub(p,28)==116 && tr_ub(p,29)==101 && tr_ub(p,30)==115 && tr_ub(p,31)==116 && tr_ub(p,32)==0) ? 1 : 0;

/// Match CLI flag --omniroute-cc-lenec-watchdog.
effect(mmap) fn p1_eq_flag_ocw(p:int) -> int = (tr_ub(p,0)==45 && tr_ub(p,1)==45 && tr_ub(p,2)==111 && tr_ub(p,3)==109 && tr_ub(p,4)==110 && tr_ub(p,5)==105 && tr_ub(p,6)==114 && tr_ub(p,7)==111 && tr_ub(p,8)==117 && tr_ub(p,9)==116 && tr_ub(p,10)==101 && tr_ub(p,11)==45 && tr_ub(p,12)==99 && tr_ub(p,13)==99 && tr_ub(p,14)==45 && tr_ub(p,15)==108 && tr_ub(p,16)==101 && tr_ub(p,17)==110 && tr_ub(p,18)==101 && tr_ub(p,19)==99 && tr_ub(p,20)==45 && tr_ub(p,21)==119 && tr_ub(p,22)==97 && tr_ub(p,23)==116 && tr_ub(p,24)==99 && tr_ub(p,25)==104 && tr_ub(p,26)==100 && tr_ub(p,27)==111 && tr_ub(p,28)==103 && tr_ub(p,29)==0) ? 1 : 0;

/// Match CLI flag --omniroute-cc-lenec-watchdog-selftest.
effect(mmap) fn p1_eq_flag_ocw_st(p:int) -> int = (tr_ub(p,0)==45 && tr_ub(p,1)==45 && tr_ub(p,2)==111 && tr_ub(p,3)==109 && tr_ub(p,4)==110 && tr_ub(p,5)==105 && tr_ub(p,6)==114 && tr_ub(p,7)==111 && tr_ub(p,8)==117 && tr_ub(p,9)==116 && tr_ub(p,10)==101 && tr_ub(p,11)==45 && tr_ub(p,12)==99 && tr_ub(p,13)==99 && tr_ub(p,14)==45 && tr_ub(p,15)==108 && tr_ub(p,16)==101 && tr_ub(p,17)==110 && tr_ub(p,18)==101 && tr_ub(p,19)==99 && tr_ub(p,20)==45 && tr_ub(p,21)==119 && tr_ub(p,22)==97 && tr_ub(p,23)==116 && tr_ub(p,24)==99 && tr_ub(p,25)==104 && tr_ub(p,26)==100 && tr_ub(p,27)==111 && tr_ub(p,28)==103 && tr_ub(p,29)==45 && tr_ub(p,30)==115 && tr_ub(p,31)==101 && tr_ub(p,32)==108 && tr_ub(p,33)==102 && tr_ub(p,34)==116 && tr_ub(p,35)==101 && tr_ub(p,36)==115 && tr_ub(p,37)==116 && tr_ub(p,38)==0) ? 1 : 0;

/// Match CLI flag --omniroute-provider-limits-refresh.
effect(mmap) fn p1_eq_flag_opl(p:int) -> int = (tr_ub(p,0)==45 && tr_ub(p,1)==45 && tr_ub(p,2)==111 && tr_ub(p,3)==109 && tr_ub(p,4)==110 && tr_ub(p,5)==105 && tr_ub(p,6)==114 && tr_ub(p,7)==111 && tr_ub(p,8)==117 && tr_ub(p,9)==116 && tr_ub(p,10)==101 && tr_ub(p,11)==45 && tr_ub(p,12)==112 && tr_ub(p,13)==114 && tr_ub(p,14)==111 && tr_ub(p,15)==118 && tr_ub(p,16)==105 && tr_ub(p,17)==100 && tr_ub(p,18)==101 && tr_ub(p,19)==114 && tr_ub(p,20)==45 && tr_ub(p,21)==108 && tr_ub(p,22)==105 && tr_ub(p,23)==109 && tr_ub(p,24)==105 && tr_ub(p,25)==116 && tr_ub(p,26)==115 && tr_ub(p,27)==45 && tr_ub(p,28)==114 && tr_ub(p,29)==101 && tr_ub(p,30)==102 && tr_ub(p,31)==114 && tr_ub(p,32)==101 && tr_ub(p,33)==115 && tr_ub(p,34)==104 && tr_ub(p,35)==0) ? 1 : 0;

/// Match CLI flag --omniroute-provider-limits-refresh-selftest.
effect(mmap) fn p1_eq_flag_opl_st(p:int) -> int = (tr_ub(p,0)==45 && tr_ub(p,1)==45 && tr_ub(p,2)==111 && tr_ub(p,3)==109 && tr_ub(p,4)==110 && tr_ub(p,5)==105 && tr_ub(p,6)==114 && tr_ub(p,7)==111 && tr_ub(p,8)==117 && tr_ub(p,9)==116 && tr_ub(p,10)==101 && tr_ub(p,11)==45 && tr_ub(p,12)==112 && tr_ub(p,13)==114 && tr_ub(p,14)==111 && tr_ub(p,15)==118 && tr_ub(p,16)==105 && tr_ub(p,17)==100 && tr_ub(p,18)==101 && tr_ub(p,19)==114 && tr_ub(p,20)==45 && tr_ub(p,21)==108 && tr_ub(p,22)==105 && tr_ub(p,23)==109 && tr_ub(p,24)==105 && tr_ub(p,25)==116 && tr_ub(p,26)==115 && tr_ub(p,27)==45 && tr_ub(p,28)==114 && tr_ub(p,29)==101 && tr_ub(p,30)==102 && tr_ub(p,31)==114 && tr_ub(p,32)==101 && tr_ub(p,33)==115 && tr_ub(p,34)==104 && tr_ub(p,35)==45 && tr_ub(p,36)==115 && tr_ub(p,37)==101 && tr_ub(p,38)==108 && tr_ub(p,39)==102 && tr_ub(p,40)==116 && tr_ub(p,41)==101 && tr_ub(p,42)==115 && tr_ub(p,43)==116 && tr_ub(p,44)==0) ? 1 : 0;

/// Write /etc/myvpn/transit.json path.
effect(mmap) fn p1_s_mtm_cfg(d:int) -> int = buf_set_byte(d, 0, 47) + buf_set_byte(d, 1, 101) + buf_set_byte(d, 2, 116) + buf_set_byte(d, 3, 99) + buf_set_byte(d, 4, 47) + buf_set_byte(d, 5, 109) + buf_set_byte(d, 6, 121) + buf_set_byte(d, 7, 118) + buf_set_byte(d, 8, 112) + buf_set_byte(d, 9, 110) + buf_set_byte(d, 10, 47) + buf_set_byte(d, 11, 116) + buf_set_byte(d, 12, 114) + buf_set_byte(d, 13, 97) + buf_set_byte(d, 14, 110) + buf_set_byte(d, 15, 115) + buf_set_byte(d, 16, 105) + buf_set_byte(d, 17, 116) + buf_set_byte(d, 18, 46) + buf_set_byte(d, 19, 106) + buf_set_byte(d, 20, 115) + buf_set_byte(d, 21, 111) + buf_set_byte(d, 22, 110) + buf_set_byte(d, 23, 0) + (24 & 0);

/// Write /run/myvpn-transit/streak path.
effect(mmap) fn p1_s_mtm_streak(d:int) -> int = buf_set_byte(d, 0, 47) + buf_set_byte(d, 1, 114) + buf_set_byte(d, 2, 117) + buf_set_byte(d, 3, 110) + buf_set_byte(d, 4, 47) + buf_set_byte(d, 5, 109) + buf_set_byte(d, 6, 121) + buf_set_byte(d, 7, 118) + buf_set_byte(d, 8, 112) + buf_set_byte(d, 9, 110) + buf_set_byte(d, 10, 45) + buf_set_byte(d, 11, 116) + buf_set_byte(d, 12, 114) + buf_set_byte(d, 13, 97) + buf_set_byte(d, 14, 110) + buf_set_byte(d, 15, 115) + buf_set_byte(d, 16, 105) + buf_set_byte(d, 17, 116) + buf_set_byte(d, 18, 47) + buf_set_byte(d, 19, 115) + buf_set_byte(d, 20, 116) + buf_set_byte(d, 21, 114) + buf_set_byte(d, 22, 101) + buf_set_byte(d, 23, 97) + buf_set_byte(d, 24, 107) + buf_set_byte(d, 25, 0) + (26 & 0);

/// Write /run/myvpn-transit/last_rotate path.
effect(mmap) fn p1_s_mtm_last(d:int) -> int = buf_set_byte(d, 0, 47) + buf_set_byte(d, 1, 114) + buf_set_byte(d, 2, 117) + buf_set_byte(d, 3, 110) + buf_set_byte(d, 4, 47) + buf_set_byte(d, 5, 109) + buf_set_byte(d, 6, 121) + buf_set_byte(d, 7, 118) + buf_set_byte(d, 8, 112) + buf_set_byte(d, 9, 110) + buf_set_byte(d, 10, 45) + buf_set_byte(d, 11, 116) + buf_set_byte(d, 12, 114) + buf_set_byte(d, 13, 97) + buf_set_byte(d, 14, 110) + buf_set_byte(d, 15, 115) + buf_set_byte(d, 16, 105) + buf_set_byte(d, 17, 116) + buf_set_byte(d, 18, 47) + buf_set_byte(d, 19, 108) + buf_set_byte(d, 20, 97) + buf_set_byte(d, 21, 115) + buf_set_byte(d, 22, 116) + buf_set_byte(d, 23, 95) + buf_set_byte(d, 24, 114) + buf_set_byte(d, 25, 111) + buf_set_byte(d, 26, 116) + buf_set_byte(d, 27, 97) + buf_set_byte(d, 28, 116) + buf_set_byte(d, 29, 101) + buf_set_byte(d, 30, 0) + (31 & 0);

/// Write JSON key transit_port.
effect(mmap) fn p1_s_k_tport(d:int) -> int = buf_set_byte(d, 0, 34) + buf_set_byte(d, 1, 116) + buf_set_byte(d, 2, 114) + buf_set_byte(d, 3, 97) + buf_set_byte(d, 4, 110) + buf_set_byte(d, 5, 115) + buf_set_byte(d, 6, 105) + buf_set_byte(d, 7, 116) + buf_set_byte(d, 8, 95) + buf_set_byte(d, 9, 112) + buf_set_byte(d, 10, 111) + buf_set_byte(d, 11, 114) + buf_set_byte(d, 12, 116) + buf_set_byte(d, 13, 34) + (14 & 0);

/// Write JSON key auto_rotate.
effect(mmap) fn p1_s_k_arot(d:int) -> int = buf_set_byte(d, 0, 34) + buf_set_byte(d, 1, 97) + buf_set_byte(d, 2, 117) + buf_set_byte(d, 3, 116) + buf_set_byte(d, 4, 111) + buf_set_byte(d, 5, 95) + buf_set_byte(d, 6, 114) + buf_set_byte(d, 7, 111) + buf_set_byte(d, 8, 116) + buf_set_byte(d, 9, 97) + buf_set_byte(d, 10, 116) + buf_set_byte(d, 11, 101) + buf_set_byte(d, 12, 34) + (13 & 0);

/// Write JSON literal true.
effect(mmap) fn p1_s_k_true(d:int) -> int = buf_set_byte(d, 0, 116) + buf_set_byte(d, 1, 114) + buf_set_byte(d, 2, 117) + buf_set_byte(d, 3, 101) + (4 & 0);

/// Write JSON enabled true with space.
effect(mmap) fn p1_s_k_en1(d:int) -> int = buf_set_byte(d, 0, 34) + buf_set_byte(d, 1, 101) + buf_set_byte(d, 2, 110) + buf_set_byte(d, 3, 97) + buf_set_byte(d, 4, 98) + buf_set_byte(d, 5, 108) + buf_set_byte(d, 6, 101) + buf_set_byte(d, 7, 100) + buf_set_byte(d, 8, 34) + buf_set_byte(d, 9, 58) + buf_set_byte(d, 10, 32) + buf_set_byte(d, 11, 116) + buf_set_byte(d, 12, 114) + buf_set_byte(d, 13, 117) + buf_set_byte(d, 14, 101) + (15 & 0);

/// Write JSON enabled true compact.
effect(mmap) fn p1_s_k_en2(d:int) -> int = buf_set_byte(d, 0, 34) + buf_set_byte(d, 1, 101) + buf_set_byte(d, 2, 110) + buf_set_byte(d, 3, 97) + buf_set_byte(d, 4, 98) + buf_set_byte(d, 5, 108) + buf_set_byte(d, 6, 101) + buf_set_byte(d, 7, 100) + buf_set_byte(d, 8, 34) + buf_set_byte(d, 9, 58) + buf_set_byte(d, 10, 116) + buf_set_byte(d, 11, 114) + buf_set_byte(d, 12, 117) + buf_set_byte(d, 13, 101) + (14 & 0);

/// Write JSON transport plain with space.
effect(mmap) fn p1_s_k_pl1(d:int) -> int = buf_set_byte(d, 0, 34) + buf_set_byte(d, 1, 116) + buf_set_byte(d, 2, 114) + buf_set_byte(d, 3, 97) + buf_set_byte(d, 4, 110) + buf_set_byte(d, 5, 115) + buf_set_byte(d, 6, 112) + buf_set_byte(d, 7, 111) + buf_set_byte(d, 8, 114) + buf_set_byte(d, 9, 116) + buf_set_byte(d, 10, 34) + buf_set_byte(d, 11, 58) + buf_set_byte(d, 12, 32) + buf_set_byte(d, 13, 34) + buf_set_byte(d, 14, 112) + buf_set_byte(d, 15, 108) + buf_set_byte(d, 16, 97) + buf_set_byte(d, 17, 105) + buf_set_byte(d, 18, 110) + buf_set_byte(d, 19, 34) + (20 & 0);

/// Write JSON transport plain compact.
effect(mmap) fn p1_s_k_pl2(d:int) -> int = buf_set_byte(d, 0, 34) + buf_set_byte(d, 1, 116) + buf_set_byte(d, 2, 114) + buf_set_byte(d, 3, 97) + buf_set_byte(d, 4, 110) + buf_set_byte(d, 5, 115) + buf_set_byte(d, 6, 112) + buf_set_byte(d, 7, 111) + buf_set_byte(d, 8, 114) + buf_set_byte(d, 9, 116) + buf_set_byte(d, 10, 34) + buf_set_byte(d, 11, 58) + buf_set_byte(d, 12, 34) + buf_set_byte(d, 13, 112) + buf_set_byte(d, 14, 108) + buf_set_byte(d, 15, 97) + buf_set_byte(d, 16, 105) + buf_set_byte(d, 17, 110) + buf_set_byte(d, 18, 34) + (19 & 0);

/// Write synthetic transit.json fixture.
effect(mmap) fn p1_s_mtm_sample(d:int) -> int = buf_set_byte(d, 0, 123) + buf_set_byte(d, 1, 34) + buf_set_byte(d, 2, 116) + buf_set_byte(d, 3, 114) + buf_set_byte(d, 4, 97) + buf_set_byte(d, 5, 110) + buf_set_byte(d, 6, 115) + buf_set_byte(d, 7, 105) + buf_set_byte(d, 8, 116) + buf_set_byte(d, 9, 95) + buf_set_byte(d, 10, 112) + buf_set_byte(d, 11, 111) + buf_set_byte(d, 12, 114) + buf_set_byte(d, 13, 116) + buf_set_byte(d, 14, 34) + buf_set_byte(d, 15, 58) + buf_set_byte(d, 16, 32) + buf_set_byte(d, 17, 53) + buf_set_byte(d, 18, 49) + buf_set_byte(d, 19, 56) + buf_set_byte(d, 20, 50) + buf_set_byte(d, 21, 48) + buf_set_byte(d, 22, 44) + buf_set_byte(d, 23, 32) + buf_set_byte(d, 24, 34) + buf_set_byte(d, 25, 97) + buf_set_byte(d, 26, 117) + buf_set_byte(d, 27, 116) + buf_set_byte(d, 28, 111) + buf_set_byte(d, 29, 95) + buf_set_byte(d, 30, 114) + buf_set_byte(d, 31, 111) + buf_set_byte(d, 32, 116) + buf_set_byte(d, 33, 97) + buf_set_byte(d, 34, 116) + buf_set_byte(d, 35, 101) + buf_set_byte(d, 36, 34) + buf_set_byte(d, 37, 58) + buf_set_byte(d, 38, 32) + buf_set_byte(d, 39, 116) + buf_set_byte(d, 40, 114) + buf_set_byte(d, 41, 117) + buf_set_byte(d, 42, 101) + buf_set_byte(d, 43, 44) + buf_set_byte(d, 44, 32) + buf_set_byte(d, 45, 34) + buf_set_byte(d, 46, 115) + buf_set_byte(d, 47, 101) + buf_set_byte(d, 48, 114) + buf_set_byte(d, 49, 118) + buf_set_byte(d, 50, 101) + buf_set_byte(d, 51, 114) + buf_set_byte(d, 52, 115) + buf_set_byte(d, 53, 34) + buf_set_byte(d, 54, 58) + buf_set_byte(d, 55, 32) + buf_set_byte(d, 56, 91) + buf_set_byte(d, 57, 123) + buf_set_byte(d, 58, 34) + buf_set_byte(d, 59, 101) + buf_set_byte(d, 60, 110) + buf_set_byte(d, 61, 97) + buf_set_byte(d, 62, 98) + buf_set_byte(d, 63, 108) + buf_set_byte(d, 64, 101) + buf_set_byte(d, 65, 100) + buf_set_byte(d, 66, 34) + buf_set_byte(d, 67, 58) + buf_set_byte(d, 68, 32) + buf_set_byte(d, 69, 116) + buf_set_byte(d, 70, 114) + buf_set_byte(d, 71, 117) + buf_set_byte(d, 72, 101) + buf_set_byte(d, 73, 44) + buf_set_byte(d, 74, 32) + buf_set_byte(d, 75, 34) + buf_set_byte(d, 76, 116) + buf_set_byte(d, 77, 114) + buf_set_byte(d, 78, 97) + buf_set_byte(d, 79, 110) + buf_set_byte(d, 80, 115) + buf_set_byte(d, 81, 112) + buf_set_byte(d, 82, 111) + buf_set_byte(d, 83, 114) + buf_set_byte(d, 84, 116) + buf_set_byte(d, 85, 34) + buf_set_byte(d, 86, 58) + buf_set_byte(d, 87, 32) + buf_set_byte(d, 88, 34) + buf_set_byte(d, 89, 112) + buf_set_byte(d, 90, 108) + buf_set_byte(d, 91, 97) + buf_set_byte(d, 92, 105) + buf_set_byte(d, 93, 110) + buf_set_byte(d, 94, 34) + buf_set_byte(d, 95, 125) + buf_set_byte(d, 96, 44) + buf_set_byte(d, 97, 32) + buf_set_byte(d, 98, 123) + buf_set_byte(d, 99, 34) + buf_set_byte(d, 100, 101) + buf_set_byte(d, 101, 110) + buf_set_byte(d, 102, 97) + buf_set_byte(d, 103, 98) + buf_set_byte(d, 104, 108) + buf_set_byte(d, 105, 101) + buf_set_byte(d, 106, 100) + buf_set_byte(d, 107, 34) + buf_set_byte(d, 108, 58) + buf_set_byte(d, 109, 32) + buf_set_byte(d, 110, 116) + buf_set_byte(d, 111, 114) + buf_set_byte(d, 112, 117) + buf_set_byte(d, 113, 101) + buf_set_byte(d, 114, 44) + buf_set_byte(d, 115, 32) + buf_set_byte(d, 116, 34) + buf_set_byte(d, 117, 116) + buf_set_byte(d, 118, 114) + buf_set_byte(d, 119, 97) + buf_set_byte(d, 120, 110) + buf_set_byte(d, 121, 115) + buf_set_byte(d, 122, 112) + buf_set_byte(d, 123, 111) + buf_set_byte(d, 124, 114) + buf_set_byte(d, 125, 116) + buf_set_byte(d, 126, 34) + buf_set_byte(d, 127, 58) + buf_set_byte(d, 128, 32) + buf_set_byte(d, 129, 34) + buf_set_byte(d, 130, 119) + buf_set_byte(d, 131, 97) + buf_set_byte(d, 132, 114) + buf_set_byte(d, 133, 112) + buf_set_byte(d, 134, 34) + buf_set_byte(d, 135, 125) + buf_set_byte(d, 136, 93) + buf_set_byte(d, 137, 125) + (138 & 0);

/// Write OmniRoute sqlite path.
effect(mmap) fn p1_s_ocw_db(d:int) -> int = buf_set_byte(d, 0, 47) + buf_set_byte(d, 1, 118) + buf_set_byte(d, 2, 97) + buf_set_byte(d, 3, 114) + buf_set_byte(d, 4, 47) + buf_set_byte(d, 5, 108) + buf_set_byte(d, 6, 105) + buf_set_byte(d, 7, 98) + buf_set_byte(d, 8, 47) + buf_set_byte(d, 9, 111) + buf_set_byte(d, 10, 109) + buf_set_byte(d, 11, 110) + buf_set_byte(d, 12, 105) + buf_set_byte(d, 13, 114) + buf_set_byte(d, 14, 111) + buf_set_byte(d, 15, 117) + buf_set_byte(d, 16, 116) + buf_set_byte(d, 17, 101) + buf_set_byte(d, 18, 47) + buf_set_byte(d, 19, 115) + buf_set_byte(d, 20, 116) + buf_set_byte(d, 21, 111) + buf_set_byte(d, 22, 114) + buf_set_byte(d, 23, 97) + buf_set_byte(d, 24, 103) + buf_set_byte(d, 25, 101) + buf_set_byte(d, 26, 46) + buf_set_byte(d, 27, 115) + buf_set_byte(d, 28, 113) + buf_set_byte(d, 29, 108) + buf_set_byte(d, 30, 105) + buf_set_byte(d, 31, 116) + buf_set_byte(d, 32, 101) + buf_set_byte(d, 33, 0) + (34 & 0);

/// Write OmniRoute .env path.
effect(mmap) fn p1_s_ocw_env(d:int) -> int = buf_set_byte(d, 0, 47) + buf_set_byte(d, 1, 115) + buf_set_byte(d, 2, 114) + buf_set_byte(d, 3, 118) + buf_set_byte(d, 4, 47) + buf_set_byte(d, 5, 112) + buf_set_byte(d, 6, 114) + buf_set_byte(d, 7, 111) + buf_set_byte(d, 8, 106) + buf_set_byte(d, 9, 101) + buf_set_byte(d, 10, 99) + buf_set_byte(d, 11, 116) + buf_set_byte(d, 12, 115) + buf_set_byte(d, 13, 47) + buf_set_byte(d, 14, 111) + buf_set_byte(d, 15, 109) + buf_set_byte(d, 16, 110) + buf_set_byte(d, 17, 105) + buf_set_byte(d, 18, 114) + buf_set_byte(d, 19, 111) + buf_set_byte(d, 20, 117) + buf_set_byte(d, 21, 116) + buf_set_byte(d, 22, 101) + buf_set_byte(d, 23, 47) + buf_set_byte(d, 24, 46) + buf_set_byte(d, 25, 101) + buf_set_byte(d, 26, 110) + buf_set_byte(d, 27, 118) + buf_set_byte(d, 28, 0) + (29 & 0);

/// Write watchdog lock path.
effect(mmap) fn p1_s_ocw_lock(d:int) -> int = buf_set_byte(d, 0, 47) + buf_set_byte(d, 1, 114) + buf_set_byte(d, 2, 117) + buf_set_byte(d, 3, 110) + buf_set_byte(d, 4, 47) + buf_set_byte(d, 5, 111) + buf_set_byte(d, 6, 109) + buf_set_byte(d, 7, 110) + buf_set_byte(d, 8, 105) + buf_set_byte(d, 9, 114) + buf_set_byte(d, 10, 111) + buf_set_byte(d, 11, 117) + buf_set_byte(d, 12, 116) + buf_set_byte(d, 13, 101) + buf_set_byte(d, 14, 45) + buf_set_byte(d, 15, 99) + buf_set_byte(d, 16, 99) + buf_set_byte(d, 17, 45) + buf_set_byte(d, 18, 108) + buf_set_byte(d, 19, 101) + buf_set_byte(d, 20, 110) + buf_set_byte(d, 21, 101) + buf_set_byte(d, 22, 99) + buf_set_byte(d, 23, 45) + buf_set_byte(d, 24, 119) + buf_set_byte(d, 25, 97) + buf_set_byte(d, 26, 116) + buf_set_byte(d, 27, 99) + buf_set_byte(d, 28, 104) + buf_set_byte(d, 29, 100) + buf_set_byte(d, 30, 111) + buf_set_byte(d, 31, 103) + buf_set_byte(d, 32, 46) + buf_set_byte(d, 33, 108) + buf_set_byte(d, 34, 111) + buf_set_byte(d, 35, 99) + buf_set_byte(d, 36, 107) + buf_set_byte(d, 37, 0) + (38 & 0);

/// Write watchdog log path.
effect(mmap) fn p1_s_ocw_log(d:int) -> int = buf_set_byte(d, 0, 47) + buf_set_byte(d, 1, 118) + buf_set_byte(d, 2, 97) + buf_set_byte(d, 3, 114) + buf_set_byte(d, 4, 47) + buf_set_byte(d, 5, 108) + buf_set_byte(d, 6, 111) + buf_set_byte(d, 7, 103) + buf_set_byte(d, 8, 47) + buf_set_byte(d, 9, 111) + buf_set_byte(d, 10, 109) + buf_set_byte(d, 11, 110) + buf_set_byte(d, 12, 105) + buf_set_byte(d, 13, 114) + buf_set_byte(d, 14, 111) + buf_set_byte(d, 15, 117) + buf_set_byte(d, 16, 116) + buf_set_byte(d, 17, 101) + buf_set_byte(d, 18, 45) + buf_set_byte(d, 19, 99) + buf_set_byte(d, 20, 99) + buf_set_byte(d, 21, 45) + buf_set_byte(d, 22, 108) + buf_set_byte(d, 23, 101) + buf_set_byte(d, 24, 110) + buf_set_byte(d, 25, 101) + buf_set_byte(d, 26, 99) + buf_set_byte(d, 27, 45) + buf_set_byte(d, 28, 119) + buf_set_byte(d, 29, 97) + buf_set_byte(d, 30, 116) + buf_set_byte(d, 31, 99) + buf_set_byte(d, 32, 104) + buf_set_byte(d, 33, 100) + buf_set_byte(d, 34, 111) + buf_set_byte(d, 35, 103) + buf_set_byte(d, 36, 46) + buf_set_byte(d, 37, 108) + buf_set_byte(d, 38, 111) + buf_set_byte(d, 39, 103) + buf_set_byte(d, 40, 0) + (41 & 0);

/// Write watchdog lastprobe path.
effect(mmap) fn p1_s_ocw_probe(d:int) -> int = buf_set_byte(d, 0, 47) + buf_set_byte(d, 1, 114) + buf_set_byte(d, 2, 117) + buf_set_byte(d, 3, 110) + buf_set_byte(d, 4, 47) + buf_set_byte(d, 5, 111) + buf_set_byte(d, 6, 109) + buf_set_byte(d, 7, 110) + buf_set_byte(d, 8, 105) + buf_set_byte(d, 9, 114) + buf_set_byte(d, 10, 111) + buf_set_byte(d, 11, 117) + buf_set_byte(d, 12, 116) + buf_set_byte(d, 13, 101) + buf_set_byte(d, 14, 45) + buf_set_byte(d, 15, 99) + buf_set_byte(d, 16, 99) + buf_set_byte(d, 17, 45) + buf_set_byte(d, 18, 108) + buf_set_byte(d, 19, 101) + buf_set_byte(d, 20, 110) + buf_set_byte(d, 21, 101) + buf_set_byte(d, 22, 99) + buf_set_byte(d, 23, 45) + buf_set_byte(d, 24, 119) + buf_set_byte(d, 25, 97) + buf_set_byte(d, 26, 116) + buf_set_byte(d, 27, 99) + buf_set_byte(d, 28, 104) + buf_set_byte(d, 29, 100) + buf_set_byte(d, 30, 111) + buf_set_byte(d, 31, 103) + buf_set_byte(d, 32, 46) + buf_set_byte(d, 33, 108) + buf_set_byte(d, 34, 97) + buf_set_byte(d, 35, 115) + buf_set_byte(d, 36, 116) + buf_set_byte(d, 37, 112) + buf_set_byte(d, 38, 114) + buf_set_byte(d, 39, 111) + buf_set_byte(d, 40, 98) + buf_set_byte(d, 41, 101) + buf_set_byte(d, 42, 0) + (43 & 0);

/// Write OmniRoute project directory path.
effect(mmap) fn p1_s_opl_dir(d:int) -> int = buf_set_byte(d, 0, 47) + buf_set_byte(d, 1, 115) + buf_set_byte(d, 2, 114) + buf_set_byte(d, 3, 118) + buf_set_byte(d, 4, 47) + buf_set_byte(d, 5, 112) + buf_set_byte(d, 6, 114) + buf_set_byte(d, 7, 111) + buf_set_byte(d, 8, 106) + buf_set_byte(d, 9, 101) + buf_set_byte(d, 10, 99) + buf_set_byte(d, 11, 116) + buf_set_byte(d, 12, 115) + buf_set_byte(d, 13, 47) + buf_set_byte(d, 14, 111) + buf_set_byte(d, 15, 109) + buf_set_byte(d, 16, 110) + buf_set_byte(d, 17, 105) + buf_set_byte(d, 18, 114) + buf_set_byte(d, 19, 111) + buf_set_byte(d, 20, 117) + buf_set_byte(d, 21, 116) + buf_set_byte(d, 22, 101) + buf_set_byte(d, 23, 0) + (24 & 0);

/// Write claude-oauth-sync lock directory path.
effect(mmap) fn p1_s_opl_lock(d:int) -> int = buf_set_byte(d, 0, 47) + buf_set_byte(d, 1, 116) + buf_set_byte(d, 2, 109) + buf_set_byte(d, 3, 112) + buf_set_byte(d, 4, 47) + buf_set_byte(d, 5, 99) + buf_set_byte(d, 6, 108) + buf_set_byte(d, 7, 97) + buf_set_byte(d, 8, 117) + buf_set_byte(d, 9, 100) + buf_set_byte(d, 10, 101) + buf_set_byte(d, 11, 45) + buf_set_byte(d, 12, 111) + buf_set_byte(d, 13, 97) + buf_set_byte(d, 14, 117) + buf_set_byte(d, 15, 116) + buf_set_byte(d, 16, 104) + buf_set_byte(d, 17, 45) + buf_set_byte(d, 18, 115) + buf_set_byte(d, 19, 121) + buf_set_byte(d, 20, 110) + buf_set_byte(d, 21, 99) + buf_set_byte(d, 22, 46) + buf_set_byte(d, 23, 108) + buf_set_byte(d, 24, 111) + buf_set_byte(d, 25, 99) + buf_set_byte(d, 26, 107) + buf_set_byte(d, 27, 0) + (28 & 0);

/// Write INITIAL_PASSWORD= env key.
effect(mmap) fn p1_s_k_initpw(d:int) -> int = buf_set_byte(d, 0, 73) + buf_set_byte(d, 1, 78) + buf_set_byte(d, 2, 73) + buf_set_byte(d, 3, 84) + buf_set_byte(d, 4, 73) + buf_set_byte(d, 5, 65) + buf_set_byte(d, 6, 76) + buf_set_byte(d, 7, 95) + buf_set_byte(d, 8, 80) + buf_set_byte(d, 9, 65) + buf_set_byte(d, 10, 83) + buf_set_byte(d, 11, 83) + buf_set_byte(d, 12, 87) + buf_set_byte(d, 13, 79) + buf_set_byte(d, 14, 82) + buf_set_byte(d, 15, 68) + buf_set_byte(d, 16, 61) + (17 & 0);

/// Write synthetic env fixture non-empty.
effect(mmap) fn p1_s_env_1(d:int) -> int = buf_set_byte(d, 0, 70) + buf_set_byte(d, 1, 79) + buf_set_byte(d, 2, 79) + buf_set_byte(d, 3, 61) + buf_set_byte(d, 4, 98) + buf_set_byte(d, 5, 97) + buf_set_byte(d, 6, 114) + buf_set_byte(d, 7, 10) + buf_set_byte(d, 8, 73) + buf_set_byte(d, 9, 78) + buf_set_byte(d, 10, 73) + buf_set_byte(d, 11, 84) + buf_set_byte(d, 12, 73) + buf_set_byte(d, 13, 65) + buf_set_byte(d, 14, 76) + buf_set_byte(d, 15, 95) + buf_set_byte(d, 16, 80) + buf_set_byte(d, 17, 65) + buf_set_byte(d, 18, 83) + buf_set_byte(d, 19, 83) + buf_set_byte(d, 20, 87) + buf_set_byte(d, 21, 79) + buf_set_byte(d, 22, 82) + buf_set_byte(d, 23, 68) + buf_set_byte(d, 24, 61) + buf_set_byte(d, 25, 97) + buf_set_byte(d, 26, 98) + buf_set_byte(d, 27, 99) + buf_set_byte(d, 28, 10) + (29 & 0);

/// Write synthetic env fixture empty quoted.
effect(mmap) fn p1_s_env_2(d:int) -> int = buf_set_byte(d, 0, 73) + buf_set_byte(d, 1, 78) + buf_set_byte(d, 2, 73) + buf_set_byte(d, 3, 84) + buf_set_byte(d, 4, 73) + buf_set_byte(d, 5, 65) + buf_set_byte(d, 6, 76) + buf_set_byte(d, 7, 95) + buf_set_byte(d, 8, 80) + buf_set_byte(d, 9, 65) + buf_set_byte(d, 10, 83) + buf_set_byte(d, 11, 83) + buf_set_byte(d, 12, 87) + buf_set_byte(d, 13, 79) + buf_set_byte(d, 14, 82) + buf_set_byte(d, 15, 68) + buf_set_byte(d, 16, 61) + buf_set_byte(d, 17, 34) + buf_set_byte(d, 18, 34) + buf_set_byte(d, 19, 10) + (20 & 0);

/// Write synthetic env fixture empty unquoted.
effect(mmap) fn p1_s_env_3(d:int) -> int = buf_set_byte(d, 0, 73) + buf_set_byte(d, 1, 78) + buf_set_byte(d, 2, 73) + buf_set_byte(d, 3, 84) + buf_set_byte(d, 4, 73) + buf_set_byte(d, 5, 65) + buf_set_byte(d, 6, 76) + buf_set_byte(d, 7, 95) + buf_set_byte(d, 8, 80) + buf_set_byte(d, 9, 65) + buf_set_byte(d, 10, 83) + buf_set_byte(d, 11, 83) + buf_set_byte(d, 12, 87) + buf_set_byte(d, 13, 79) + buf_set_byte(d, 14, 82) + buf_set_byte(d, 15, 68) + buf_set_byte(d, 16, 61) + buf_set_byte(d, 17, 10) + (18 & 0);
/// Compare byte sequence b[off..off+n] against lit[0..n] step.
effect(mmap) fn p1_match_step(acc:int, i:int, c:int) -> int =
  acc == 0 ? 0 : (tr_ub(buf_u64(c, 0), buf_u64(c, 16) + i) == tr_ub(buf_u64(c, 8), i) ? 1 : 0);

/// Return 1 if b[off..off+n] equals lit[0..n] within blen.
effect(mmap) fn p1_match_at(b:int, off:int, blen:int, lit:int, n:int, c:int) -> int =
  off + n > blen ? 0 : (
    let _u = buf_set_u64(c, 0, b) + buf_set_u64(c, 8, lit) + buf_set_u64(c, 16, off) + buf_set_u64(c, 24, n) in
    iterate(p1_match_step, n, 1, c + (_u & 0))
  );

/// Step helper for p1_find.
effect(mmap) fn p1_find_step(acc:int, i:int, c:int) -> int =
  acc >= 0 ? acc : (
    let start = buf_u64(c, 32) + i in
    p1_match_at(buf_u64(c, 0), start, buf_u64(c, 8), buf_u64(c, 16), buf_u64(c, 24), c + 40) == 1 ? start : acc
  );

/// Find first index >= start where lit[0..n] occurs in b[0..blen], or -1 if absent.
effect(mmap) fn p1_find(b:int, blen:int, start:int, lit:int, n:int, c:int) -> int =
  start + n > blen ? (0 - 1) : (
    let iters = (blen - n - start) + 1 in
    let _u = buf_set_u64(c, 0, b) + buf_set_u64(c, 8, blen) + buf_set_u64(c, 16, lit) +
             buf_set_u64(c, 24, n) + buf_set_u64(c, 32, start) in
    iterate(p1_find_step, iters, 0 - 1, c + (_u & 0))
  );

/// Step helper for p1_count.
effect(mmap) fn p1_count_step(acc:int, i:int, c:int) -> int =
  let b = buf_u64(c, 0) in
  let blen = buf_u64(c, 8) in
  let lit = buf_u64(c, 16) in
  let n = buf_u64(c, 24) in
  let next_ok = buf_u64(c, 32) in
  i < next_ok ? acc : (
    p1_match_at(b, i, blen, lit, n, c + 40) == 1 ? ((acc + 1) + (buf_set_u64(c, 32, i + n) & 0)) : acc
  );

/// Count non-overlapping occurrences of lit[0..n] in b[0..blen].
effect(mmap) fn p1_count(b:int, blen:int, lit:int, n:int, c:int) -> int =
  n > blen ? 0 : (
    let _u = buf_set_u64(c, 0, b) + buf_set_u64(c, 8, blen) + buf_set_u64(c, 16, lit) +
             buf_set_u64(c, 24, n) + buf_set_u64(c, 32, 0) in
    iterate(p1_count_step, (blen - n) + 1, 0, c + (_u & 0))
  );

/// Step helper skipping ASCII spaces, tabs, CR, LF, and colons.
effect(mmap) fn p1_skip_ws_step(acc:int, i:int, c:int) -> int =
  acc >= 0 ? acc : (
    let pos = buf_u64(c, 8) + i in
    let ch = tr_ub(buf_u64(c, 0), pos) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13 || ch == 58) ? acc : pos
  );

/// Skip ASCII spaces, tabs, CR, LF, and colons starting at off.
effect(mmap) fn p1_skip_ws_sep(b:int, off:int, blen:int, c:int) -> int =
  off >= blen ? blen : (
    let _u = buf_set_u64(c, 0, b) + buf_set_u64(c, 8, off) in
    let r = iterate(p1_skip_ws_step, blen - off, 0 - 1, c + (_u & 0)) in
    r < 0 ? blen : r
  );

/// Step helper accumulating ASCII decimal digits.
effect(mmap) fn p1_uint_step(acc:int, i:int, c:int) -> int =
  buf_u64(c, 16) != 0 ? acc : (
    let ch = tr_ub(buf_u64(c, 0), buf_u64(c, 8) + i) in
    (ch >= 48 && ch <= 57) ? (acc * 10 + (ch - 48)) : (acc + (buf_set_u64(c, 16, 1) & 0))
  );

/// Parse unsigned decimal integer at b[off..blen].
effect(mmap) fn p1_parse_uint(b:int, off:int, blen:int, c:int) -> int =
  let s = p1_skip_ws_sep(b, off, blen, c) in
  s >= blen ? 0 : (
    let _u = buf_set_u64(c, 0, b) + buf_set_u64(c, 8, s) + buf_set_u64(c, 16, 0) in
    let maxd = (blen - s) > 20 ? 20 : (blen - s) in
    iterate(p1_uint_step, maxd, 0, c + (_u & 0))
  );

/// Check whether file or directory at path can be opened read-only via openat.
effect(mmap, fs_ro, openat, close) fn p1_exists_ro(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (1 + (sys_close(fd) & 0));

/// Read up to max_len bytes from path into dst.
effect(mmap, fs_ro, openat, read, close) fn p1_read_file(path:int, dst:int, max_len:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, dst, max_len) in
    let _cl = sys_close(fd) in
    (n < 0 ? 0 : n) + (_cl & 0)
  );

/// Evaluate myvpn-transit-monitor port rotation gate.
fn mtm_rotate_gate(auto_rot:int, rotatable:int, streak:int, last_rot:int, now:int) -> int =
  (auto_rot == 1 && rotatable > 0 && streak >= 6 && (now - last_rot) >= 900) ? 1 : 0;

/// Parse JSON key transit_port, auto_rotate, and count enabled/plain server entries.
effect(mmap) fn mtm_eval_cfg(cfg:int, clen:int, kbuf:int, c:int, out_st:int) -> int =
  let _k0 = p1_s_k_tport(kbuf) in
  let p_port = p1_find(cfg, clen, 0, kbuf, 14, c) in
  let port = p_port < 0 ? 0 : p1_parse_uint(cfg, p_port + 14, clen, c) in
  let _k1 = p1_s_k_arot(kbuf + 32) in
  let p_auto = p1_find(cfg, clen, 0, kbuf + 32, 13, c) in
  let p_as = p_auto < 0 ? clen : p1_skip_ws_sep(cfg, p_auto + 13, clen, c) in
  let _k2 = p1_s_k_true(kbuf + 64) in
  let auto_rot = p_auto < 0 ? 0 : p1_match_at(cfg, p_as, clen, kbuf + 64, 4, c) in
  let _k3 = p1_s_k_en1(kbuf + 96) in
  let _k4 = p1_s_k_en2(kbuf + 128) in
  let servers = p1_count(cfg, clen, kbuf + 96, 15, c) + p1_count(cfg, clen, kbuf + 128, 14, c) in
  let _k5 = p1_s_k_pl1(kbuf + 160) in
  let _k6 = p1_s_k_pl2(kbuf + 192) in
  let rotatable = p1_count(cfg, clen, kbuf + 160, 20, c) + p1_count(cfg, clen, kbuf + 192, 19, c) in
  let _u = buf_set_u64(out_st, 0, port) + buf_set_u64(out_st, 8, auto_rot) +
           buf_set_u64(out_st, 16, servers) + buf_set_u64(out_st, 24, rotatable) in
  ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _u) & 0);

/// Run read-only myvpn-transit-monitor probe.
effect(mmap, fs_ro, openat, read, write, close, time) fn tr_do_myvpn_transit_monitor() -> int =
  let mem = sys_mmap_rw(65536) in
  let cfg = mem in
  let kbuf = mem + 16384 in
  let sbuf = mem + 20480 in
  let st = mem + 24576 in
  let ob = mem + 28672 in
  let sc = mem + 32768 in
  let _clk = sys_clock_gettime(0, st + 64) in
  let now = buf_u64(st, 64) in
  let _p0 = p1_s_mtm_cfg(kbuf + 256) in
  let clen = p1_read_file(kbuf + 256, cfg, 16383) in
  let cfg_ok = clen > 0 ? 1 : 0 in
  let _ev = cfg_ok == 1 ? mtm_eval_cfg(cfg, clen, kbuf, sc + 512, st) : (buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, 0) + buf_set_u64(st, 16, 0) + buf_set_u64(st, 24, 0)) in
  let _p1 = p1_s_mtm_streak(kbuf + 320) in
  let sl = p1_read_file(kbuf + 320, sbuf, 64) in
  let streak = sl > 0 ? p1_parse_uint(sbuf, 0, sl, sc + 512) : 0 in
  let _p2 = p1_s_mtm_last(kbuf + 384) in
  let ll = p1_read_file(kbuf + 384, sbuf + 128, 64) in
  let last_rot = ll > 0 ? p1_parse_uint(sbuf + 128, 0, ll, sc + 512) : 0 in
  let port = buf_u64(st, 0) in
  let auto_rot = buf_u64(st, 8) in
  let servers = buf_u64(st, 16) in
  let rotatable = buf_u64(st, 24) in
  let gate = mtm_rotate_gate(auto_rot, rotatable, streak, last_rot, now) in
  let _w0 = sys_write(1, "MYVPN_TRANSIT_MONITOR", 21) in
  let _w1a = sys_write(1, " cfg_ok=", 8) in
  let _w1b = sys_write(1, ob, tr_wr_dec(ob, 0, cfg_ok, sc)) in
  let _w2a = sys_write(1, " port=", 6) in
  let _w2b = sys_write(1, ob, tr_wr_dec(ob, 0, port, sc)) in
  let _w3a = sys_write(1, " auto=", 6) in
  let _w3b = sys_write(1, ob, tr_wr_dec(ob, 0, auto_rot, sc)) in
  let _w4a = sys_write(1, " servers=", 9) in
  let _w4b = sys_write(1, ob, tr_wr_dec(ob, 0, servers, sc)) in
  let _w5a = sys_write(1, " rotatable=", 11) in
  let _w5b = sys_write(1, ob, tr_wr_dec(ob, 0, rotatable, sc)) in
  let _w6a = sys_write(1, " streak=", 8) in
  let _w6b = sys_write(1, ob, tr_wr_dec(ob, 0, streak, sc)) in
  let _w7a = sys_write(1, " last_rotate=", 13) in
  let _w7b = sys_write(1, ob, tr_wr_dec(ob, 0, last_rot, sc)) in
  let _w8a = sys_write(1, " now=", 5) in
  let _w8b = sys_write(1, ob, tr_wr_dec(ob, 0, now, sc)) in
  let _w9a = sys_write(1, " rotate_gate=", 13) in
  let _w9b = sys_write(1, ob, tr_wr_dec(ob, 0, gate, sc)) in
  let _wn = sys_write(1, "\n", 1) in
  0 + ((_clk + _p0 + _ev + _p1 + _p2 + _w0 + _w1a + _w1b + _w2a + _w2b + _w3a + _w3b + _w4a + _w4b + _w5a + _w5b + _w6a + _w6b + _w7a + _w7b + _w8a + _w8b + _w9a + _w9b + _wn) & 0);

/// Run in-memory selftest for myvpn-transit-monitor.
effect(mmap, write) fn tr_do_myvpn_transit_monitor_selftest() -> int =
  let mem = sys_mmap_rw(16384) in
  let cfg = mem in
  let kbuf = mem + 2048 in
  let st = mem + 4096 in
  let sc = mem + 8192 in
  let _cp = p1_s_mtm_sample(cfg) in
  let _ev = mtm_eval_cfg(cfg, 138, kbuf, sc, st) in
  let ok_parse = (buf_u64(st, 0) == 51820 && buf_u64(st, 8) == 1 && buf_u64(st, 16) == 2 && buf_u64(st, 24) == 1) ? 1 : 0 in
  let ok_gate = (mtm_rotate_gate(1, 1, 6, 100, 1000) == 1 &&
                 mtm_rotate_gate(1, 1, 5, 100, 1000) == 0 &&
                 mtm_rotate_gate(1, 1, 6, 200, 1000) == 0 &&
                 mtm_rotate_gate(0, 1, 6, 100, 1000) == 0 &&
                 mtm_rotate_gate(1, 0, 6, 100, 1000) == 0) ? 1 : 0 in
  let ok = (ok_parse == 1 && ok_gate == 1) ? 1 : 0 in
  ok == 1 ? (
    0 + ((sys_write(1, "MYVPN_TRANSIT_MONITOR_SELFTEST=PASS\n", 36) + _cp + _ev) & 0)
  ) : (
    1 + ((sys_write(2, "MYVPN_TRANSIT_MONITOR_SELFTEST=FAIL\n", 36) + _cp + _ev) & 0)
  );

/// Evaluate omniroute-cc-lenec-watchdog exhausted-quota predicate.
fn ocw_is_exhausted(last_type_quota:int, fails:int, threshold:int, errcode:int) -> int =
  (last_type_quota == 1 || fails >= threshold || errcode == 402 || errcode == 403) ? 1 : 0;

/// Evaluate omniroute-cc-lenec-watchdog revive-probe due predicate.
fn ocw_revive_due(revive:int, is_active:int, is_sentinel:int, last_probe:int, now:int, interval_min:int) -> int =
  (revive == 1 && is_active == 0 && is_sentinel == 1 && (now - last_probe) >= interval_min * 60) ? 1 : 0;

/// Run read-only omniroute-cc-lenec-watchdog probe.
effect(mmap, fs_ro, openat, read, write, close, time) fn tr_do_omniroute_cc_lenec_watchdog() -> int =
  let mem = sys_mmap_rw(32768) in
  let pbuf = mem in
  let sbuf = mem + 4096 in
  let st = mem + 8192 in
  let ob = mem + 12288 in
  let sc = mem + 16384 in
  let _clk = sys_clock_gettime(0, st) in
  let now = buf_u64(st, 0) in
  let _c0 = p1_s_ocw_db(pbuf) in
  let db_ok = p1_exists_ro(pbuf) in
  let _c1 = p1_s_ocw_env(pbuf) in
  let env_ok = p1_exists_ro(pbuf) in
  let _c2 = p1_s_ocw_lock(pbuf) in
  let lock_ok = p1_exists_ro(pbuf) in
  let _c3 = p1_s_ocw_log(pbuf) in
  let log_ok = p1_exists_ro(pbuf) in
  let _c4 = p1_s_ocw_probe(pbuf) in
  let pl = p1_read_file(pbuf, sbuf, 64) in
  let last_probe = pl > 0 ? p1_parse_uint(sbuf, 0, pl, sc + 512) : 0 in
  let age = now > last_probe ? (now - last_probe) : 0 in
  let _w0 = sys_write(1, "OMNIROUTE_CC_LENEC_WATCHDOG", 27) in
  let _w1a = sys_write(1, " db_ok=", 7) in
  let _w1b = sys_write(1, ob, tr_wr_dec(ob, 0, db_ok, sc)) in
  let _w2a = sys_write(1, " env_ok=", 8) in
  let _w2b = sys_write(1, ob, tr_wr_dec(ob, 0, env_ok, sc)) in
  let _w3a = sys_write(1, " lock_ok=", 9) in
  let _w3b = sys_write(1, ob, tr_wr_dec(ob, 0, lock_ok, sc)) in
  let _w4a = sys_write(1, " log_ok=", 8) in
  let _w4b = sys_write(1, ob, tr_wr_dec(ob, 0, log_ok, sc)) in
  let _w5a = sys_write(1, " last_probe=", 12) in
  let _w5b = sys_write(1, ob, tr_wr_dec(ob, 0, last_probe, sc)) in
  let _w6a = sys_write(1, " now=", 5) in
  let _w6b = sys_write(1, ob, tr_wr_dec(ob, 0, now, sc)) in
  let _w7a = sys_write(1, " age_s=", 7) in
  let _w7b = sys_write(1, ob, tr_wr_dec(ob, 0, age, sc)) in
  let _w8 = sys_write(1, " status=READY\n", 14) in
  0 + ((_clk + _c0 + _c1 + _c2 + _c3 + _c4 + _w0 + _w1a + _w1b + _w2a + _w2b + _w3a + _w3b + _w4a + _w4b + _w5a + _w5b + _w6a + _w6b + _w7a + _w7b + _w8) & 0);

/// Run in-memory selftest for omniroute-cc-lenec-watchdog.
effect(mmap, write) fn tr_do_omniroute_cc_lenec_watchdog_selftest() -> int =
  let ok_ex = (ocw_is_exhausted(1, 0, 1, 200) == 1 &&
               ocw_is_exhausted(0, 1, 1, 200) == 1 &&
               ocw_is_exhausted(0, 0, 1, 402) == 1 &&
               ocw_is_exhausted(0, 0, 1, 403) == 1 &&
               ocw_is_exhausted(0, 0, 1, 200) == 0 &&
               ocw_is_exhausted(0, 1, 2, 500) == 0) ? 1 : 0 in
  let ok_rv = (ocw_revive_due(1, 0, 1, 1000, 2800, 30) == 1 &&
               ocw_revive_due(1, 0, 1, 1000, 2799, 30) == 0 &&
               ocw_revive_due(1, 1, 1, 1000, 5000, 30) == 0 &&
               ocw_revive_due(1, 0, 0, 1000, 5000, 30) == 0 &&
               ocw_revive_due(0, 0, 1, 1000, 5000, 30) == 0) ? 1 : 0 in
  let ok = (ok_ex == 1 && ok_rv == 1) ? 1 : 0 in
  ok == 1 ? (
    0 + (sys_write(1, "OMNIROUTE_CC_LENEC_WATCHDOG_SELFTEST=PASS\n", 42) & 0)
  ) : (
    1 + (sys_write(2, "OMNIROUTE_CC_LENEC_WATCHDOG_SELFTEST=FAIL\n", 42) & 0)
  );

/// Classify transient HTTP status codes.
fn opl_is_transient_http(code:int) -> int =
  (code == 0 || code == 408 || code == 425 || code == 429 ||
   code == 500 || code == 502 || code == 503 || code == 504) ? 1 : 0;

/// Evaluate lock staleness predicate.
fn opl_lock_is_stale(age:int, has_pid:int, pid_alive:int) -> int =
  age > 300 ? 1 : (has_pid == 0 ? (age > 30 ? 1 : 0) : (pid_alive == 0 ? 1 : 0));

/// Scan env buffer for non-empty INITIAL_PASSWORD= without exposing its value.
effect(mmap) fn opl_env_has_initial_pw(env:int, elen:int, kbuf:int, c:int) -> int =
  let _k = p1_s_k_initpw(kbuf) in
  let pos = p1_find(env, elen, 0, kbuf, 17, c) in
  pos < 0 ? 0 : (
    let vstart = pos + 17 in
    let line_ok = (pos == 0 || tr_ub(env, pos - 1) == 10) ? 1 : 0 in
    line_ok == 0 ? 0 : (
      let c0 = vstart >= elen ? 10 : tr_ub(env, vstart) in
      (c0 == 10 || c0 == 13) ? 0 : (
        ((c0 == 34 || c0 == 39) && vstart + 1 < elen && tr_ub(env, vstart + 1) == c0) ? 0 : 1
      )
    )
  ) + (_k & 0);

/// Run read-only omniroute-provider-limits-refresh probe without printing secrets.
effect(mmap, fs_ro, openat, read, write, close) fn tr_do_omniroute_provider_limits_refresh() -> int =
  let mem = sys_mmap_rw(32768) in
  let pbuf = mem in
  let env = mem + 4096 in
  let kbuf = mem + 16384 in
  let ob = mem + 20480 in
  let sc = mem + 24576 in
  let _c0 = p1_s_opl_dir(pbuf) in
  let dir_ok = p1_exists_ro(pbuf) in
  let _c1 = p1_s_ocw_env(pbuf) in
  let elen = p1_read_file(pbuf, env, 12287) in
  let env_ok = elen >= 0 ? 1 : 0 in
  let has_pw = elen > 0 ? opl_env_has_initial_pw(env, elen, kbuf, sc + 512) : 0 in
  let _c2 = p1_s_opl_lock(pbuf) in
  let lock_present = p1_exists_ro(pbuf) in
  let _w0 = sys_write(1, "OMNIROUTE_PROVIDER_LIMITS_REFRESH", 33) in
  let _w1a = sys_write(1, " dir_ok=", 8) in
  let _w1b = sys_write(1, ob, tr_wr_dec(ob, 0, dir_ok, sc)) in
  let _w2a = sys_write(1, " env_ok=", 8) in
  let _w2b = sys_write(1, ob, tr_wr_dec(ob, 0, env_ok, sc)) in
  let _w3a = sys_write(1, " has_initial_pw=", 16) in
  let _w3b = sys_write(1, ob, tr_wr_dec(ob, 0, has_pw, sc)) in
  let _w4a = sys_write(1, " lock_present=", 14) in
  let _w4b = sys_write(1, ob, tr_wr_dec(ob, 0, lock_present, sc)) in
  let _w5 = sys_write(1, " status=READY\n", 14) in
  0 + ((_c0 + _c1 + _c2 + _w0 + _w1a + _w1b + _w2a + _w2b + _w3a + _w3b + _w4a + _w4b + _w5) & 0);

/// Run in-memory selftest for omniroute-provider-limits-refresh.
effect(mmap, write) fn tr_do_omniroute_provider_limits_refresh_selftest() -> int =
  let mem = sys_mmap_rw(16384) in
  let eb = mem in
  let kb = mem + 2048 in
  let sc = mem + 4096 in
  let ok_http = (opl_is_transient_http(0) == 1 && opl_is_transient_http(408) == 1 &&
                 opl_is_transient_http(425) == 1 && opl_is_transient_http(429) == 1 &&
                 opl_is_transient_http(500) == 1 && opl_is_transient_http(502) == 1 &&
                 opl_is_transient_http(503) == 1 && opl_is_transient_http(504) == 1 &&
                 opl_is_transient_http(200) == 0 && opl_is_transient_http(401) == 0 &&
                 opl_is_transient_http(404) == 0) ? 1 : 0 in
  let ok_lock = (opl_lock_is_stale(301, 1, 1) == 1 && opl_lock_is_stale(31, 0, 0) == 1 &&
                 opl_lock_is_stale(10, 0, 0) == 0 && opl_lock_is_stale(10, 1, 0) == 1 &&
                 opl_lock_is_stale(10, 1, 1) == 0) ? 1 : 0 in
  let _e1 = p1_s_env_1(eb) in
  let r1 = opl_env_has_initial_pw(eb, 29, kb, sc) in
  let _e2 = p1_s_env_2(eb) in
  let r2 = opl_env_has_initial_pw(eb, 20, kb, sc) in
  let _e3 = p1_s_env_3(eb) in
  let r3 = opl_env_has_initial_pw(eb, 18, kb, sc) in
  let ok_env = (r1 == 1 && r2 == 0 && r3 == 0) ? 1 : 0 in
  let ok = (ok_http == 1 && ok_lock == 1 && ok_env == 1) ? 1 : 0 in
  ok == 1 ? (
    0 + ((sys_write(1, "OMNIROUTE_PROVIDER_LIMITS_REFRESH_SELFTEST=PASS\n", 48) + _e1 + _e2 + _e3) & 0)
  ) : (
    1 + ((sys_write(2, "OMNIROUTE_PROVIDER_LIMITS_REFRESH_SELFTEST=FAIL\n", 48) + _e1 + _e2 + _e3) & 0)
  );


/// Return 1 when CLI flag matches --p1-timer-unit-audit.
effect(mmap) fn pt_eq_flag_tua(p:int) -> int = (tr_ub(p,0)==45 && tr_ub(p,1)==45 && tr_ub(p,2)==112 && tr_ub(p,3)==49 && tr_ub(p,4)==45 && tr_ub(p,5)==116 && tr_ub(p,6)==105 && tr_ub(p,7)==109 && tr_ub(p,8)==101 && tr_ub(p,9)==114 && tr_ub(p,10)==45 && tr_ub(p,11)==117 && tr_ub(p,12)==110 && tr_ub(p,13)==105 && tr_ub(p,14)==116 && tr_ub(p,15)==45 && tr_ub(p,16)==97 && tr_ub(p,17)==117 && tr_ub(p,18)==100 && tr_ub(p,19)==105 && tr_ub(p,20)==116 && tr_ub(p,21)==0) ? 1 : 0;

/// Return 1 when CLI flag matches --p1-timer-unit-audit-selftest.
effect(mmap) fn pt_eq_flag_tua_st(p:int) -> int = (tr_ub(p,0)==45 && tr_ub(p,1)==45 && tr_ub(p,2)==112 && tr_ub(p,3)==49 && tr_ub(p,4)==45 && tr_ub(p,5)==116 && tr_ub(p,6)==105 && tr_ub(p,7)==109 && tr_ub(p,8)==101 && tr_ub(p,9)==114 && tr_ub(p,10)==45 && tr_ub(p,11)==117 && tr_ub(p,12)==110 && tr_ub(p,13)==105 && tr_ub(p,14)==116 && tr_ub(p,15)==45 && tr_ub(p,16)==97 && tr_ub(p,17)==117 && tr_ub(p,18)==100 && tr_ub(p,19)==105 && tr_ub(p,20)==116 && tr_ub(p,21)==45 && tr_ub(p,22)==115 && tr_ub(p,23)==101 && tr_ub(p,24)==108 && tr_ub(p,25)==102 && tr_ub(p,26)==116 && tr_ub(p,27)==101 && tr_ub(p,28)==115 && tr_ub(p,29)==116 && tr_ub(p,30)==0) ? 1 : 0;

/// Write literal '/etc/systemd/system/myvpn-transit-monitor.timer' into buffer d.
effect(mmap) fn pt_s_mtm(d:int) -> int =
  buf_set_u64(d,0,8320808433912931631) + buf_set_u64(d,8,8320808433929250164) + buf_set_u64(d,16,8103798089353880948) + buf_set_u64(d,24,7598538361115258222) + buf_set_u64(d,32,8031159958545182068) + buf_set_u64(d,40,32199667940077170) + (48 & 0);

/// Write literal '/etc/systemd/system/omniroute-cc-lenec-watchdog.timer' into buffer d.
effect(mmap) fn pt_s_ocw(d:int) -> int =
  buf_set_u64(d,0,8320808433912931631) + buf_set_u64(d,8,8320808433929250164) + buf_set_u64(d,16,7597129945725101428) + buf_set_u64(d,24,7161617746218020722) + buf_set_u64(d,32,8587629351760391213) + buf_set_u64(d,40,3343763725384643681) + tr_sb(d,48,116) + tr_sb(d,49,105) + tr_sb(d,50,109) + tr_sb(d,51,101) + tr_sb(d,52,114) + tr_sb(d,53,0) + (54 & 0);

/// Write literal '/etc/systemd/system/omniroute-provider-limits-refresh.timer' into buffer d.
effect(mmap) fn pt_s_opl(d:int) -> int =
  buf_set_u64(d,0,8320808433912931631) + buf_set_u64(d,8,8320808433929250164) + buf_set_u64(d,16,7597129945725101428) + buf_set_u64(d,24,8246140831484178290) + buf_set_u64(d,32,7795012309850093167) + buf_set_u64(d,40,7309955119073291625) + buf_set_u64(d,48,7598749497428374118) + tr_sb(d,56,109) + tr_sb(d,57,101) + tr_sb(d,58,114) + tr_sb(d,59,0) + (60 & 0);

/// Write literal '/etc/systemd/system/omniroute-db-maintenance.timer' into buffer d.
effect(mmap) fn pt_s_odm(d:int) -> int =
  buf_set_u64(d,0,8320808433912931631) + buf_set_u64(d,8,8320808433929250164) + buf_set_u64(d,16,7597129945725101428) + buf_set_u64(d,24,7089841627156803442) + buf_set_u64(d,32,7954892334383066413) + buf_set_u64(d,40,7883960365307096673) + tr_sb(d,48,101) + tr_sb(d,49,114) + tr_sb(d,50,0) + (51 & 0);

/// Write literal '/etc/systemd/system/omniroute-healthcheck-safe.timer' into buffer d.
effect(mmap) fn pt_s_ohc(d:int) -> int =
  buf_set_u64(d,0,8320808433912931631) + buf_set_u64(d,8,8320808433929250164) + buf_set_u64(d,16,7597129945725101428) + buf_set_u64(d,24,7307140309177429874) + buf_set_u64(d,32,7162245558566153313) + buf_set_u64(d,40,8371740247724338539) + tr_sb(d,48,105) + tr_sb(d,49,109) + tr_sb(d,50,101) + tr_sb(d,51,114) + tr_sb(d,52,0) + (53 & 0);

/// Write literal '[Timer]' into buffer d.
effect(mmap) fn pt_s_k_timer(d:int) -> int =
  tr_sb(d,0,91) + tr_sb(d,1,84) + tr_sb(d,2,105) + tr_sb(d,3,109) + tr_sb(d,4,101) + tr_sb(d,5,114) + tr_sb(d,6,93) + (7 & 0);

/// Write literal 'OnCalendar=' into buffer d.
effect(mmap) fn pt_s_k_oncal(d:int) -> int =
  buf_set_u64(d,0,7236833167393648207) + tr_sb(d,8,97) + tr_sb(d,9,114) + tr_sb(d,10,61) + (11 & 0);

/// Write literal 'OnBootSec=' into buffer d.
effect(mmap) fn pt_s_k_onboot(d:int) -> int =
  buf_set_u64(d,0,7301307442854522447) + tr_sb(d,8,99) + tr_sb(d,9,61) + (10 & 0);

/// Write literal 'OnUnitActiveSec=' into buffer d.
effect(mmap) fn pt_s_k_onact(d:int) -> int =
  buf_set_u64(d,0,7152125679412538959) + buf_set_u64(d,8,4423490667866909044) + (16 & 0);

/// Write literal '[Unit]\n[Timer]\nOnCalendar=*:0/5\n' into buffer d.
effect(mmap) fn pt_s_st_pos1(d:int) -> int =
  buf_set_u64(d,0,6560158561784976731) + buf_set_u64(d,8,5695467424672737620) + buf_set_u64(d,16,7017855501239141230) + buf_set_u64(d,24,735545998325726578) + (32 & 0);

/// Write literal '[Timer]\nOnBootSec=2min\nOnUnitActiveSec=10min\n' into buffer d.
effect(mmap) fn pt_s_st_pos2(d:int) -> int =
  buf_set_u64(d,0,746878893166253147) + buf_set_u64(d,8,7301307442854522447) + buf_set_u64(d,16,5695486077846044003) + buf_set_u64(d,24,8386618899334845806) + buf_set_u64(d,32,3548101368279823977) + tr_sb(d,40,48) + tr_sb(d,41,109) + tr_sb(d,42,105) + tr_sb(d,43,110) + tr_sb(d,44,10) + (45 & 0);

/// Write literal '[Unit]\nDescription=no\nOnCalendar=daily\n' into buffer d.
effect(mmap) fn pt_s_st_neg1(d:int) -> int =
  buf_set_u64(d,0,4902833898912634203) + buf_set_u64(d,8,7598822069473866597) + buf_set_u64(d,16,7948583341039382127) + buf_set_u64(d,24,8241979218375500099) + tr_sb(d,32,61) + tr_sb(d,33,100) + tr_sb(d,34,97) + tr_sb(d,35,105) + tr_sb(d,36,108) + tr_sb(d,37,121) + tr_sb(d,38,10) + (39 & 0);

/// Write literal '[Timer]\nPersistent=true\n' into buffer d.
effect(mmap) fn pt_s_st_neg2(d:int) -> int =
  buf_set_u64(d,0,746878893166253147) + buf_set_u64(d,8,7310594991874794832) + buf_set_u64(d,16,749134047463961710) + (24 & 0);

/// Return 1 when systemd timer unit text has [Timer] and a schedule directive.
effect(mmap) fn pt_timer_cfg_valid(buf:int, blen:int, kbuf:int, c:int) -> int =
  blen <= 0 ? 0 : (
    let _k0 = pt_s_k_timer(kbuf) in
    let has_sec = p1_find(buf, blen, 0, kbuf, 7, c) >= 0 ? 1 : 0 in
    let _k1 = pt_s_k_oncal(kbuf + 32) in
    let has_cal = p1_find(buf, blen, 0, kbuf + 32, 11, c) >= 0 ? 1 : 0 in
    let _k2 = pt_s_k_onboot(kbuf + 64) in
    let has_boot = p1_find(buf, blen, 0, kbuf + 64, 10, c) >= 0 ? 1 : 0 in
    let _k3 = pt_s_k_onact(kbuf + 96) in
    let has_act = p1_find(buf, blen, 0, kbuf + 96, 16, c) >= 0 ? 1 : 0 in
    ((has_sec == 1 && (has_cal == 1 || has_boot == 1 || has_act == 1)) ? 1 : 0) +
    ((_k0 + _k1 + _k2 + _k3) & 0)
  );

/// Read timer unit at path read-only and return 1 if valid, else 0.
effect(mmap, fs_ro, openat, read, close) fn pt_check_unit(pbuf:int, fbuf:int, kbuf:int, c:int) -> int =
  let n = p1_read_file(pbuf, fbuf, 16383) in
  n <= 0 ? 0 : pt_timer_cfg_valid(fbuf, n, kbuf, c);

/// Run read-only audit of the 5 non-protected P1 systemd timer unit files.
effect(mmap, fs_ro, openat, read, write, close) fn tr_do_p1_timer_unit_audit() -> int =
  let mem = sys_mmap_rw(32768) in
  let pbuf = mem in
  let fbuf = mem + 4096 in
  let kbuf = mem + 20480 in
  let ob = mem + 24576 in
  let sc = mem + 28672 in
  let _p0 = pt_s_mtm(pbuf) in
  let mtm = pt_check_unit(pbuf, fbuf, kbuf, sc + 512) in
  let _p1 = pt_s_ocw(pbuf) in
  let ocw = pt_check_unit(pbuf, fbuf, kbuf, sc + 512) in
  let _p2 = pt_s_opl(pbuf) in
  let opl = pt_check_unit(pbuf, fbuf, kbuf, sc + 512) in
  let _p3 = pt_s_odm(pbuf) in
  let odm = pt_check_unit(pbuf, fbuf, kbuf, sc + 512) in
  let _p4 = pt_s_ohc(pbuf) in
  let ohc = pt_check_unit(pbuf, fbuf, kbuf, sc + 512) in
  let ok = mtm + ocw + opl + odm + ohc in
  let _w0 = sys_write(1, "P1_TIMER_UNIT_AUDIT mtm=", 24) in
  let _w1 = sys_write(1, ob, tr_wr_dec(ob, 0, mtm, sc)) in
  let _w2 = sys_write(1, " ocw=", 5) in
  let _w3 = sys_write(1, ob, tr_wr_dec(ob, 0, ocw, sc)) in
  let _w4 = sys_write(1, " opl=", 5) in
  let _w5 = sys_write(1, ob, tr_wr_dec(ob, 0, opl, sc)) in
  let _w6 = sys_write(1, " odm=", 5) in
  let _w7 = sys_write(1, ob, tr_wr_dec(ob, 0, odm, sc)) in
  let _w8 = sys_write(1, " ohc=", 5) in
  let _w9 = sys_write(1, ob, tr_wr_dec(ob, 0, ohc, sc)) in
  let _wa = sys_write(1, " ok=", 4) in
  let _wb = sys_write(1, ob, tr_wr_dec(ob, 0, ok, sc)) in
  let _wc = ok == 5 ? sys_write(1, "/5 status=PASS\n", 15) : sys_write(1, "/5 status=WARN\n", 15) in
  (ok == 5 ? 0 : 1) + ((_p0 + _p1 + _p2 + _p3 + _p4 + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _wa + _wb + _wc) & 0);

/// Run positive and negative in-memory selftests for p1-timer-unit-audit.
effect(mmap, write) fn tr_do_p1_timer_unit_audit_selftest() -> int =
  let mem = sys_mmap_rw(16384) in
  let tb = mem in
  let kb = mem + 2048 in
  let sc = mem + 4096 in
  let _s1 = pt_s_st_pos1(tb) in
  let r1 = pt_timer_cfg_valid(tb, 33, kb, sc) in
  let _s2 = pt_s_st_pos2(tb) in
  let r2 = pt_timer_cfg_valid(tb, 44, kb, sc) in
  let _s3 = pt_s_st_neg1(tb) in
  let r3 = pt_timer_cfg_valid(tb, 40, kb, sc) in
  let _s4 = pt_s_st_neg2(tb) in
  let r4 = pt_timer_cfg_valid(tb, 24, kb, sc) in
  let r5 = pt_timer_cfg_valid(tb, 0, kb, sc) in
  let ok = (r1 == 1 && r2 == 1 && r3 == 0 && r4 == 0 && r5 == 0) ? 1 : 0 in
  ok == 1 ? (
    0 + ((sys_write(1, "P1_TIMER_UNIT_AUDIT_SELFTEST=PASS\n", 34) + _s1 + _s2 + _s3 + _s4) & 0)
  ) : (
    1 + ((sys_write(2, "P1_TIMER_UNIT_AUDIT_SELFTEST=FAIL\n", 34) + _s1 + _s2 + _s3 + _s4) & 0)
  );

// === --backup-orchestrate & --backup-orchestrate-selftest (pure-GS zero-libc Slice A+B orchestrator core) ===
/// Check byte-for-byte prefix match for a directory entry name.
effect(mmap) fn bko_pfx_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (tr_ub(buf_u64(cfg, 0), i) == tr_ub(buf_u64(cfg, 8), i) ? 0 : 1);

/// Return 1 if NUL-terminated string p begins with prefix of length n.
effect(mmap) fn bko_has_pfx(p:int, pfx:int, n:int, sc:int) -> int =
  let _c = buf_set_u64(sc, 0, p) + buf_set_u64(sc, 8, pfx) in
  iterate(bko_pfx_step, n, 0, sc) == 0 ? (1 + (_c & 0)) : 0;

/// Return 1 if CLI arg matches "--backup-orchestrate".
effect(mmap) fn bko_eq_flag(p:int) -> int =
  p == 0 ? 0 : (
    tr_ub(p,0)==45 && tr_ub(p,1)==45 && tr_ub(p,2)==98 && tr_ub(p,3)==97 &&
    tr_ub(p,4)==99 && tr_ub(p,5)==107 && tr_ub(p,6)==117 && tr_ub(p,7)==112 &&
    tr_ub(p,8)==45 && tr_ub(p,9)==111 && tr_ub(p,10)==114 && tr_ub(p,11)==99 &&
    tr_ub(p,12)==104 && tr_ub(p,13)==101 && tr_ub(p,14)==115 && tr_ub(p,15)==116 &&
    tr_ub(p,16)==114 && tr_ub(p,17)==97 && tr_ub(p,18)==116 && tr_ub(p,19)==101 &&
    tr_ub(p,20)==0
  ) ? 1 : 0;

/// Return 1 if CLI arg matches "--backup-orchestrate-selftest".
effect(mmap) fn bko_eq_selftest(p:int) -> int =
  p == 0 ? 0 : (
    tr_ub(p,0)==45 && tr_ub(p,1)==45 && tr_ub(p,2)==98 && tr_ub(p,3)==97 &&
    tr_ub(p,4)==99 && tr_ub(p,5)==107 && tr_ub(p,6)==117 && tr_ub(p,7)==112 &&
    tr_ub(p,8)==45 && tr_ub(p,9)==111 && tr_ub(p,10)==114 && tr_ub(p,11)==99 &&
    tr_ub(p,12)==104 && tr_ub(p,13)==101 && tr_ub(p,14)==115 && tr_ub(p,15)==116 &&
    tr_ub(p,16)==114 && tr_ub(p,17)==97 && tr_ub(p,18)==116 && tr_ub(p,19)==101 &&
    tr_ub(p,20)==45 && tr_ub(p,21)==115 && tr_ub(p,22)==101 && tr_ub(p,23)==108 &&
    tr_ub(p,24)==102 && tr_ub(p,25)==116 && tr_ub(p,26)==101 && tr_ub(p,27)==115 &&
    tr_ub(p,28)==116 && tr_ub(p,29)==0
  ) ? 1 : 0;

/// Return 1 for "omniroute", 2 for "keycloak", else 0.
effect(mmap) fn bko_parse_profile(p:int) -> int =
  p == 0 ? 0 : (
    (tr_ub(p,0)==111 && tr_ub(p,1)==109 && tr_ub(p,2)==110 && tr_ub(p,3)==105 &&
     tr_ub(p,4)==114 && tr_ub(p,5)==111 && tr_ub(p,6)==117 && tr_ub(p,7)==116 &&
     tr_ub(p,8)==101 && tr_ub(p,9)==0) ? 1 :
    ((tr_ub(p,0)==107 && tr_ub(p,1)==101 && tr_ub(p,2)==121 && tr_ub(p,3)==99 &&
      tr_ub(p,4)==108 && tr_ub(p,5)==111 && tr_ub(p,6)==97 && tr_ub(p,7)==107 &&
      tr_ub(p,8)==0) ? 2 : 0)
  );

/// Return 1 if NUL-terminated string p ends with suffix of length n.
effect(mmap) fn bko_has_sfx(p:int, sfx:int, n:int, sc:int) -> int =
  let plen = bko_strlen(p, 256) in
  plen < n ? 0 : (
    let _c = buf_set_u64(sc, 0, p + (plen - n)) + buf_set_u64(sc, 8, sfx) in
    iterate(bko_pfx_step, n, 0, sc) == 0 ? (1 + (_c & 0)) : 0
  );

/// Write NUL-terminated profile prefix into buf; returns prefix length (8 for storage_, 9 for keycloak-).
effect(mmap) fn bko_write_pfx(buf:int, prof:int) -> int =
  prof == 1 ? (
    let _u = tr_sb(buf,0,115)+tr_sb(buf,1,116)+tr_sb(buf,2,111)+tr_sb(buf,3,114)+
             tr_sb(buf,4,97)+tr_sb(buf,5,103)+tr_sb(buf,6,101)+tr_sb(buf,7,95)+
             tr_sb(buf,8,0) in
    8 + (_u & 0)
  ) : (
    let _u = tr_sb(buf,0,107)+tr_sb(buf,1,101)+tr_sb(buf,2,121)+tr_sb(buf,3,99)+
             tr_sb(buf,4,108)+tr_sb(buf,5,111)+tr_sb(buf,6,97)+tr_sb(buf,7,107)+
             tr_sb(buf,8,45)+tr_sb(buf,9,0) in
    9 + (_u & 0)
  );

/// Write NUL-terminated profile suffix into buf; returns suffix length (7 for .sqlite, 5 for .dump).
effect(mmap) fn bko_write_sfx(buf:int, prof:int) -> int =
  prof == 1 ? (
    let _u = tr_sb(buf,0,46)+tr_sb(buf,1,115)+tr_sb(buf,2,113)+tr_sb(buf,3,108)+
             tr_sb(buf,4,105)+tr_sb(buf,5,116)+tr_sb(buf,6,101)+tr_sb(buf,7,0) in
    7 + (_u & 0)
  ) : (
    let _u = tr_sb(buf,0,46)+tr_sb(buf,1,100)+tr_sb(buf,2,117)+tr_sb(buf,3,109)+
             tr_sb(buf,4,112)+tr_sb(buf,5,0) in
    5 + (_u & 0)
  );

/// Return 1 if path is a symlink using sys_readlinkat(AT_FDCWD, path, buf, 255).
effect(fs_ro, mmap) fn bko_is_symlink(path:int, rl_buf:int) -> int =
  path == 0 ? 0 : (sys_readlinkat(0 - 100, path, rl_buf, 255) >= 0 ? 1 : 0);

/// Query free disk space in MiB for path using sys_statfs; returns -1 on failure.
effect(fs_ro, mmap) fn bko_free_mb(path:int, sf_buf:int) -> int =
  sys_statfs(path, sf_buf) < 0 ? (0 - 1) : (
    let bsize = buf_u64(sf_buf, 8) in
    let bavail = buf_u64(sf_buf, 32) in
    (bsize <= 0 || bavail < 0) ? (0 - 1) : ((bavail * bsize) / 1048576)
  );

/// Measure NUL-terminated string length up to max_len.
effect(mmap) fn bko_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (tr_ub(p, i) == 0 ? i : acc);

/// Return length of NUL-terminated string p (bounded by max_len).
effect(mmap) fn bko_strlen(p:int, max_len:int) -> int =
  let r = iterate(bko_len_step, max_len, 0 - 1, p) in
  r < 0 ? max_len : r;

/// Build "dir/name\0" inside dst buffer and return length (excluding NUL).
effect(mmap) fn bko_join_path(dst:int, dir:int, name:int, sc:int) -> int =
  let dl = bko_strlen(dir, 512) in
  let nl = bko_strlen(name, 255) in
  let _d = tr_wr_str(dst, 0, dir, dl, sc) in
  let has_sl = (dl > 0 && tr_ub(dir, dl - 1) == 47) ? 1 : 0 in
  let _s = has_sl == 1 ? 0 : tr_sb(dst, dl, 47) in
  let base = has_sl == 1 ? dl : (dl + 1) in
  let _n = tr_wr_str(dst, base, name, nl, sc) in
  let _z = tr_sb(dst, base + nl, 0) in
  base + nl + ((_d + _s + _n + _z) & 0);

/// Parse CLI option flags for --backup-orchestrate into state struct st.
/// st layout: 0=prof, 8=dir, 16=lock, 24=target, 32=keep, 40=min_free_mb, 48=dry_run, 56=json, 64=err, 72=argc, 80=idx, 120=op_id, 128=receipt.
effect(mmap) fn bko_parse_step(st:int, _k:int, _ctx:int) -> int =
  (buf_u64(st, 64) != 0 || buf_u64(st, 80) >= buf_u64(st, 72)) ? st : (
    let i = buf_u64(st, 80) in
    let argc = buf_u64(st, 72) in
    let a = cli_argv_ptr(i) in
    let u_err = 0 in
    // --profile
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==112 && tr_ub(a,3)==114 && tr_ub(a,4)==111 && tr_ub(a,5)==102 && tr_ub(a,6)==105 && tr_ub(a,7)==108 && tr_ub(a,8)==101 && tr_ub(a,9)==0) ? (
      (i + 1 >= argc) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) : (
        let pr = bko_parse_profile(cli_argv_ptr(i + 1)) in
        pr == 0 ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) :
        (let _w = buf_set_u64(st, 0, pr) + buf_set_u64(st, 80, i + 2) in st + (_w & 0))
      )
    ) :
    // --dir
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==100 && tr_ub(a,3)==105 && tr_ub(a,4)==114 && tr_ub(a,5)==0) ? (
      (i + 1 >= argc) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) :
      (let _w = buf_set_u64(st, 8, cli_argv_ptr(i + 1)) + buf_set_u64(st, 80, i + 2) in st + (_w & 0))
    ) :
    // --lock
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==108 && tr_ub(a,3)==111 && tr_ub(a,4)==99 && tr_ub(a,5)==107 && tr_ub(a,6)==0) ? (
      (i + 1 >= argc) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) :
      (let _w = buf_set_u64(st, 16, cli_argv_ptr(i + 1)) + buf_set_u64(st, 80, i + 2) in st + (_w & 0))
    ) :
    // --target
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==116 && tr_ub(a,3)==97 && tr_ub(a,4)==114 && tr_ub(a,5)==103 && tr_ub(a,6)==101 && tr_ub(a,7)==116 && tr_ub(a,8)==0) ? (
      (i + 1 >= argc) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) :
      (let _w = buf_set_u64(st, 24, cli_argv_ptr(i + 1)) + buf_set_u64(st, 80, i + 2) in st + (_w & 0))
    ) :
    // --keep
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==107 && tr_ub(a,3)==101 && tr_ub(a,4)==101 && tr_ub(a,5)==112 && tr_ub(a,6)==0) ? (
      (i + 1 >= argc) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) : (
        let ok = om_parse_u64(cli_argv_ptr(i + 1), st + 96) in
        (ok == 0 || buf_u64(st, 96) < 1) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) :
        (let _w = buf_set_u64(st, 32, buf_u64(st, 96)) + buf_set_u64(st, 80, i + 2) in st + (_w & 0))
      )
    ) :
    // --min-free-mb
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==109 && tr_ub(a,3)==105 && tr_ub(a,4)==110 && tr_ub(a,5)==45 && tr_ub(a,6)==102 && tr_ub(a,7)==114 && tr_ub(a,8)==101 && tr_ub(a,9)==101 && tr_ub(a,10)==45 && tr_ub(a,11)==109 && tr_ub(a,12)==98 && tr_ub(a,13)==0) ? (
      (i + 1 >= argc) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) : (
        let ok = om_parse_u64(cli_argv_ptr(i + 1), st + 96) in
        ok == 0 ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) :
        (let _w = buf_set_u64(st, 40, buf_u64(st, 96)) + buf_set_u64(st, 80, i + 2) in st + (_w & 0))
      )
    ) :
    // --max-age-days
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==109 && tr_ub(a,3)==97 && tr_ub(a,4)==120 && tr_ub(a,5)==45 && tr_ub(a,6)==97 && tr_ub(a,7)==103 && tr_ub(a,8)==101 && tr_ub(a,9)==45 && tr_ub(a,10)==100 && tr_ub(a,11)==97 && tr_ub(a,12)==121 && tr_ub(a,13)==115 && tr_ub(a,14)==0) ? (
      (i + 1 >= argc) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) : (
        let ok = om_parse_u64(cli_argv_ptr(i + 1), st + 96) in
        (ok == 0 || buf_u64(st, 96) < 1) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) :
        (let _w = buf_set_u64(st, 136, buf_u64(st, 96)) + buf_set_u64(st, 80, i + 2) in st + (_w & 0))
      )
    ) :
    // --dry-run
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==100 && tr_ub(a,3)==114 && tr_ub(a,4)==121 && tr_ub(a,5)==45 && tr_ub(a,6)==114 && tr_ub(a,7)==117 && tr_ub(a,8)==110 && tr_ub(a,9)==0) ? (
      let _w = buf_set_u64(st, 48, 1) + buf_set_u64(st, 80, i + 1) in st + (_w & 0)
    ) :
    // --op-id
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==111 && tr_ub(a,3)==112 && tr_ub(a,4)==45 && tr_ub(a,5)==105 && tr_ub(a,6)==100 && tr_ub(a,7)==0) ? (
      (i + 1 >= argc) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) :
      (let _w = buf_set_u64(st, 120, cli_argv_ptr(i + 1)) + buf_set_u64(st, 80, i + 2) in st + (_w & 0))
    ) :
    // --receipt
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==114 && tr_ub(a,3)==101 && tr_ub(a,4)==99 && tr_ub(a,5)==101 && tr_ub(a,6)==105 && tr_ub(a,7)==112 && tr_ub(a,8)==116 && tr_ub(a,9)==0) ? (
      (i + 1 >= argc) ? (let _w = buf_set_u64(st, 64, 1) in st + (_w & 0)) :
      (let _w = buf_set_u64(st, 128, cli_argv_ptr(i + 1)) + buf_set_u64(st, 80, i + 2) in st + (_w & 0))
    ) :
    // --json
    (tr_ub(a,0)==45 && tr_ub(a,1)==45 && tr_ub(a,2)==106 && tr_ub(a,3)==115 && tr_ub(a,4)==111 && tr_ub(a,5)==110 && tr_ub(a,6)==0) ? (
      let _w = buf_set_u64(st, 56, 1) + buf_set_u64(st, 80, i + 1) in st + (_w & 0)
    ) : (
      let _w = buf_set_u64(st, 64, 1) in st + ((_w + u_err) & 0)
    )
  );

/// Unlink matching .meta and .sha256 sidecars for a rotated keycloak dump path jp[0..jlen); returns removed count.
effect(mmap, fs_rw) fn bko_unlink_sidecars(jp:int, jlen:int) -> int =
  let _m = tr_sb(jp,jlen,46)+tr_sb(jp,jlen+1,109)+tr_sb(jp,jlen+2,101)+tr_sb(jp,jlen+3,116)+tr_sb(jp,jlen+4,97)+tr_sb(jp,jlen+5,0) in
  let rm = sys_unlinkat(0 - 100, jp, 0) == 0 ? 1 : 0 in
  let _s = tr_sb(jp,jlen,46)+tr_sb(jp,jlen+1,115)+tr_sb(jp,jlen+2,104)+tr_sb(jp,jlen+3,97)+tr_sb(jp,jlen+4,50)+tr_sb(jp,jlen+5,53)+tr_sb(jp,jlen+6,54)+tr_sb(jp,jlen+7,0) in
  let rs = sys_unlinkat(0 - 100, jp, 0) == 0 ? 1 : 0 in
  let _z = tr_sb(jp, jlen, 0) in
  rm + rs + ((_m + _s + _z) & 0);

/// Return 1 if file at jp has mtime strictly older than now_sec - max_age_sec.
effect(mmap, fs_ro) fn bko_is_expired(jp:int, now_sec:int, max_age_sec:int, sbuf:int) -> int =
  (max_age_sec <= 0 || now_sec <= 0) ? 0 : (
    sys_lstat(jp, sbuf) < 0 ? 0 : ((now_sec - buf_u64(sbuf, 88)) > max_age_sec ? 1 : 0)
  );

/// Scan one getdents64 entry, counting profile-matched entries and rotating excess/expired backups (+ keycloak sidecars).
effect(mmap, fs_ro, fs_rw) fn bko_scan_step(pos:int, _i:int, cfg:int) -> int =
  let dn = buf_u64(cfg, 0) in
  pos >= dn ? pos : (
    let dbuf = buf_u64(cfg, 8) in
    let reclen = tr_u16(dbuf, pos + 16) in
    reclen <= 0 ? dn : (
      let name = dbuf + pos + 19 in
      let pfx = buf_u64(cfg, 16) in
      let pfx_len = buf_u64(cfg, 24) in
      let sc = buf_u64(cfg, 32) in
      let st = buf_u64(cfg, 40) in
      let sfx = buf_u64(cfg, 56) in
      let sfx_len = buf_u64(cfg, 64) in
      let prof = buf_u64(cfg, 72) in
      let max_age_sec = buf_u64(cfg, 80) in
      let now_sec = buf_u64(cfg, 88) in
      let sbuf = buf_u64(cfg, 96) in
      let matched = (bko_has_pfx(name, pfx, pfx_len, sc) == 1 && bko_has_sfx(name, sfx, sfx_len, sc) == 1) ? 1 : 0 in
      let _cnt = matched == 0 ? 0 : (
        let cur = buf_u64(st, 104) in
        let _w0 = buf_set_u64(st, 104, cur + 1) in
        let dry = buf_u64(st, 48) in
        let keep = buf_u64(st, 32) in
        let jp = buf_u64(cfg, 48) in
        let jlen = (max_age_sec > 0 || (dry == 0 && cur >= keep)) ? bko_join_path(jp, buf_u64(st, 8), name, sc) : 0 in
        let expired = max_age_sec > 0 ? bko_is_expired(jp, now_sec, max_age_sec, sbuf) : 0 in
        let should_rot = (cur >= keep || expired == 1) ? 1 : 0 in
        let _wp = should_rot == 1 ? buf_set_u64(st, 152, buf_u64(st, 152) + 1) : 0 in
        let _rot = (dry == 0 && should_rot == 1) ? (
          let jl = jlen > 0 ? jlen : bko_join_path(jp, buf_u64(st, 8), name, sc) in
          let ur = sys_unlinkat(0 - 100, jp, 0) in
          ur == 0 ? (
            let _wr = buf_set_u64(st, 112, buf_u64(st, 112) + 1) in
            let _ws = prof == 2 ? buf_set_u64(st, 160, buf_u64(st, 160) + bko_unlink_sidecars(jp, jl)) : 0 in
            (_wr + _ws) & 0
          ) : 0
        ) : 0 in
        (_w0 + _wp + _rot) & 0
      ) in
      pos + reclen + (_cnt & 0)
    )
  );

/// Check one byte of an operation_id (allowed: A-Z, a-z, 0-9, '-', '_', '.').
effect(mmap) fn bko_opid_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    let c = tr_ub(buf_u64(cfg, 0), i) in
    ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 45 || c == 95 || c == 46) ? 1 : 0
  );

/// Validate operation_id: non-empty, length 1..64, safe ASCII charset.
effect(mmap) fn bko_valid_opid(p:int, sc:int) -> int =
  p == 0 ? 0 : (
    let n = bko_strlen(p, 65) in
    (n < 1 || n > 64) ? 0 : (
      let _c = buf_set_u64(sc, 0, p) in
      iterate(bko_opid_step, n, 1, sc) + (_c & 0)
    )
  );

/// Accumulate FNV-1a 64-bit hash for one byte (prime=1099511628211, masked to 60-bit non-negative).
effect(mmap) fn bko_fnv_step(h:int, i:int, cfg:int) -> int =
  let b = tr_ub(buf_u64(cfg, 0), i) in
  ((h ^ b) * 1099511628211) & 1152921504606846975;

/// Compute masked 60-bit FNV-1a checksum over buf[0..len).
effect(mmap) fn bko_fnv_buf(buf:int, len:int, sc:int) -> int =
  let _c = buf_set_u64(sc, 0, buf) in
  iterate(bko_fnv_step, len, 1469598103934665603, sc) + (_c & 0);

/// Write one hex nibble (0..15) as lowercase ASCII digit into dst[pos].
effect(mmap) fn bko_hex_nib(dst:int, pos:int, nib:int) -> int =
  tr_sb(dst, pos, nib < 10 ? (48 + nib) : (87 + nib));

/// Write 16-char lowercase hex representation of val into dst[off..off+16).
effect(mmap) fn bko_hex_step(off:int, i:int, cfg:int) -> int =
  let dst = buf_u64(cfg, 0) in
  let val = buf_u64(cfg, 8) in
  let shift = (15 - i) * 4 in
  let nib = (val >> shift) & 15 in
  let _w = bko_hex_nib(dst, off + i, nib) in
  off + (_w & 0);

/// Format canonical idempotency receipt into dst; returns total length including trailing LF.
effect(mmap) fn bko_fmt_receipt(dst:int, prof:int, op_id:int, existing:int, rotated:int, sc:int) -> int =
  // "GS_BKO_RECEIPT_V1 profile=" (26 bytes)
  let _h = tr_sb(dst,0,71)+tr_sb(dst,1,83)+tr_sb(dst,2,95)+tr_sb(dst,3,66)+tr_sb(dst,4,75)+tr_sb(dst,5,79)+
           tr_sb(dst,6,95)+tr_sb(dst,7,82)+tr_sb(dst,8,69)+tr_sb(dst,9,67)+tr_sb(dst,10,69)+tr_sb(dst,11,73)+
           tr_sb(dst,12,80)+tr_sb(dst,13,84)+tr_sb(dst,14,95)+tr_sb(dst,15,86)+tr_sb(dst,16,49)+tr_sb(dst,17,32)+
           tr_sb(dst,18,112)+tr_sb(dst,19,114)+tr_sb(dst,20,111)+tr_sb(dst,21,102)+tr_sb(dst,22,105)+tr_sb(dst,23,108)+
           tr_sb(dst,24,101)+tr_sb(dst,25,61) in
  let p1 = prof == 1 ? (
    let _u = tr_sb(dst,26,111)+tr_sb(dst,27,109)+tr_sb(dst,28,110)+tr_sb(dst,29,105)+tr_sb(dst,30,114)+tr_sb(dst,31,111)+tr_sb(dst,32,117)+tr_sb(dst,33,116)+tr_sb(dst,34,101) in
    35 + (_u & 0)
  ) : (
    let _u = tr_sb(dst,26,107)+tr_sb(dst,27,101)+tr_sb(dst,28,121)+tr_sb(dst,29,99)+tr_sb(dst,30,108)+tr_sb(dst,31,111)+tr_sb(dst,32,97)+tr_sb(dst,33,107) in
    34 + (_u & 0)
  ) in
  // " op_id=" (7 bytes)
  let _m1 = tr_sb(dst,p1,32)+tr_sb(dst,p1+1,111)+tr_sb(dst,p1+2,112)+tr_sb(dst,p1+3,95)+tr_sb(dst,p1+4,105)+tr_sb(dst,p1+5,100)+tr_sb(dst,p1+6,61) in
  let olen = bko_strlen(op_id, 64) in
  let _cp = tr_wr_str(dst, p1 + 7, op_id, olen, sc) in
  let p2 = p1 + 7 + olen in
  // " existing=" (10 bytes)
  let _m2 = tr_sb(dst,p2,32)+tr_sb(dst,p2+1,101)+tr_sb(dst,p2+2,120)+tr_sb(dst,p2+3,105)+tr_sb(dst,p2+4,115)+tr_sb(dst,p2+5,116)+tr_sb(dst,p2+6,105)+tr_sb(dst,p2+7,110)+tr_sb(dst,p2+8,103)+tr_sb(dst,p2+9,61) in
  let p3 = tr_wr_dec(dst, p2 + 10, existing, sc) in
  // " rotated=" (9 bytes)
  let _m3 = tr_sb(dst,p3,32)+tr_sb(dst,p3+1,114)+tr_sb(dst,p3+2,111)+tr_sb(dst,p3+3,116)+tr_sb(dst,p3+4,97)+tr_sb(dst,p3+5,116)+tr_sb(dst,p3+6,101)+tr_sb(dst,p3+7,100)+tr_sb(dst,p3+8,61) in
  let p4 = tr_wr_dec(dst, p3 + 9, rotated, sc) in
  let _sp = tr_sb(dst, p4, 32) in
  let prefix_len = p4 + 1 in
  let hval = bko_fnv_buf(dst, prefix_len, sc) in
  // "chk=" (4 bytes)
  let _m4 = tr_sb(dst,prefix_len,99)+tr_sb(dst,prefix_len+1,104)+tr_sb(dst,prefix_len+2,107)+tr_sb(dst,prefix_len+3,61) in
  let hcfg = sc + 64 in
  let _hc = buf_set_u64(hcfg, 0, dst) + buf_set_u64(hcfg, 8, hval) in
  let _hx = iterate(bko_hex_step, 16, prefix_len + 4, hcfg) in
  let _lf = tr_sb(dst, prefix_len + 20, 10) in
  prefix_len + 21 + ((_h + _m1 + _cp + _m2 + _m3 + _sp + _m4 + _hc + _hx + _lf) & 0);

/// Copy byte-for-byte check helper for bko_verify_receipt prefix comparison.
effect(mmap) fn bko_eq_bytes_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (tr_ub(buf_u64(cfg, 0), i) == tr_ub(buf_u64(cfg, 8), i) ? 1 : 0);

/// Append ".tmp" to src path into dst (bounded); returns new length or -1.
effect(mmap) fn bko_mk_tmp_path(dst:int, src:int, sc:int) -> int =
  let n = bko_strlen(src, 490) in
  (n < 1 || n >= 490) ? (0 - 1) : (
    let _cp = tr_wr_str(dst, 0, src, n, sc) in
    let _sf = tr_sb(dst, n, 46) + tr_sb(dst, n + 1, 116) + tr_sb(dst, n + 2, 109) + tr_sb(dst, n + 3, 112) + tr_sb(dst, n + 4, 0) in
    n + 4 + ((_cp + _sf) & 0)
  );

/// Track index of the last '/' byte in path while iterating.
effect(mmap) fn bko_last_slash_step(last:int, i:int, cfg:int) -> int =
  tr_ub(buf_u64(cfg, 0), i) == 47 ? i : last;

/// Open parent directory of path with O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC and call sys_fsync.
/// Returns 0 on success, 78 if parent dir is a symlink (ELOOP), or 74 on open/fsync error.
effect(fs_ro, fs_rw, mmap, openat, close) fn bko_fsync_parent_dir(path:int, pbuf:int, sc:int) -> int =
  let n = bko_strlen(path, 490) in
  n < 1 ? 74 : (
    let _c = buf_set_u64(sc, 0, path) in
    let last = iterate(bko_last_slash_step, n, 0 - 1, sc) in
    let _w = last < 0 ? (tr_sb(pbuf, 0, 46) + tr_sb(pbuf, 1, 0)) : (
      last == 0 ? (tr_sb(pbuf, 0, 47) + tr_sb(pbuf, 1, 0)) : (
        tr_wr_str(pbuf, 0, path, last, sc) + tr_sb(pbuf, last, 0)
      )
    ) in
    let dfd = sys_openat(0 - 100, pbuf, 720896, 0) in
    dfd < 0 ? ((dfd == (0 - 40) ? 78 : 74) + ((_c + _w) & 0)) : (
      let fs = sys_fsync(dfd) in
      let cl = sys_close(dfd) in
      fs < 0 ? (74 + ((_c + _w + cl) & 0)) : (0 + ((_c + _w + cl) & 0))
    )
  );

/// Parse decimal value after key byte offset in receipt buffer; stores result in out_val, returns 1 on success.
effect(mmap) fn bko_parse_dec_at(buf:int, rlen:int, start:int, out_val:int) -> int =
  start >= rlen ? 0 : (
    let _z = buf_set_u64(out_val, 0, 0) + buf_set_u64(out_val, 8, 0) in
    let end_p = start in
    // Use scratch at out_val+16: 0=buf, 8=val, 16=ok, 24=done
    let _s0 = buf_set_u64(out_val + 16, 0, buf) + buf_set_u64(out_val + 16, 8, 0) +
              buf_set_u64(out_val + 16, 16, 0) + buf_set_u64(out_val + 16, 24, 0) in
    let p = iterate(bko_dec_step, rlen - start, start, out_val + 16) in
    (buf_u64(out_val + 16, 16) == 1) ? (
      let _w = buf_set_u64(out_val, 0, buf_u64(out_val + 16, 8)) + buf_set_u64(out_val, 8, p) in
      1 + ((_z + _s0 + end_p + _w) & 0)
    ) : (0 + ((_z + _s0 + end_p) & 0))
  );

/// Step helper for bko_parse_dec_at.
effect(mmap) fn bko_dec_step(pos:int, _i:int, cfg:int) -> int =
  buf_u64(cfg, 24) != 0 ? pos : (
    let c = tr_ub(buf_u64(cfg, 0), pos) in
    (c >= 48 && c <= 57) ? (
      let _w = buf_set_u64(cfg, 8, buf_u64(cfg, 8) * 10 + (c - 48)) + buf_set_u64(cfg, 16, 1) in
      pos + 1 + (_w & 0)
    ) : (
      let _w = buf_set_u64(cfg, 24, 1) in pos + (_w & 0)
    )
  );

/// Verify raw receipt buffer rbuf[0..rlen) against expected (prof, op_id); stores (existing, rotated) at out_pair.
/// Returns 1 on exact canonical+checksum match, 0 on foreign/tampered/corrupt receipt.
effect(mmap) fn bko_verify_receipt(rbuf:int, rlen:int, prof:int, op_id:int, out_pair:int, exp_buf:int, sc:int) -> int =
  rlen < 50 ? 0 : (
    // First locate " existing=" (bytes: 32,101,120,105,115,116,105,110,103,61) by formatting the exact expected prefix
    let _p = buf_set_u64(out_pair, 0, 0) + buf_set_u64(out_pair, 8, 0) in
    let dummy_len = bko_fmt_receipt(exp_buf, prof, op_id, 0, 0, sc) in
    let key_pfx_len = 26 + (prof == 1 ? 9 : 8) + 7 + bko_strlen(op_id, 64) + 10 in
    (rlen <= key_pfx_len || dummy_len <= key_pfx_len) ? 0 : (
      let _c0 = buf_set_u64(sc + 128, 0, rbuf) + buf_set_u64(sc + 128, 8, exp_buf) in
      let pfx_ok = iterate(bko_eq_bytes_step, key_pfx_len, 1, sc + 128) in
      pfx_ok == 0 ? 0 : (
        let ok_ex = bko_parse_dec_at(rbuf, rlen, key_pfx_len, sc + 192) in
        ok_ex == 0 ? 0 : (
          let ex = buf_u64(sc + 192, 0) in
          let p_after_ex = buf_u64(sc + 192, 8) in
          let ok_rot = bko_parse_dec_at(rbuf, rlen, p_after_ex + 9, sc + 256) in
          ok_rot == 0 ? 0 : (
            let rot = buf_u64(sc + 256, 0) in
            let elen = bko_fmt_receipt(exp_buf, prof, op_id, ex, rot, sc) in
            elen != rlen ? 0 : (
              let _c1 = buf_set_u64(sc + 128, 0, rbuf) + buf_set_u64(sc + 128, 8, exp_buf) in
              let exact = iterate(bko_eq_bytes_step, elen, 1, sc + 128) in
              exact == 1 ? (
                let _wo = buf_set_u64(out_pair, 0, ex) + buf_set_u64(out_pair, 8, rot) in
                1 + ((_p + _c0 + _c1 + _wo) & 0)
              ) : (0 + ((_p + _c0 + _c1) & 0))
            )
          )
        )
      )
    )
  );

/// Execute --backup-orchestrate with fail-closed symlink, statfs, flock, chmod, fsync, and rotation checks.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time) fn tr_do_backup_orchestrate(argc:int) -> int =
  let mem = sys_mmap_rw(131072) in
  let st = mem in
  let rl = mem + 1024 in
  let sf = mem + 2048 in
  let pfx = mem + 3072 in
  let jp = mem + 4096 in
  let ob = mem + 6144 in
  let sc = mem + 8192 in
  let rbuf = mem + 10240 in
  let rfmt = mem + 11264 in
  let rtmp = mem + 12288 in
  let rpair = mem + 13312 in
  let dbuf = mem + 16384 in
  let _init = buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, 0) + buf_set_u64(st, 16, 0) +
              buf_set_u64(st, 24, 0) + buf_set_u64(st, 32, 0) + buf_set_u64(st, 40, 0) +
              buf_set_u64(st, 48, 0) + buf_set_u64(st, 56, 0) + buf_set_u64(st, 64, 0) +
              buf_set_u64(st, 72, argc) + buf_set_u64(st, 80, 2) +
              buf_set_u64(st, 104, 0) + buf_set_u64(st, 112, 0) +
              buf_set_u64(st, 120, 0) + buf_set_u64(st, 128, 0) +
              buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) +
              buf_set_u64(st, 152, 0) + buf_set_u64(st, 160, 0) in
  let _p = iterate(bko_parse_step, 32, st, 0) in
  let prof = buf_u64(st, 0) in
  let dir = buf_u64(st, 8) in
  let lock = buf_u64(st, 16) in
  let tgt = buf_u64(st, 24) in
  let keep = buf_u64(st, 32) in
  let min_mb = buf_u64(st, 40) in
  let dry = buf_u64(st, 48) in
  let js = buf_u64(st, 56) in
  let perr = buf_u64(st, 64) in
  let op_id = buf_u64(st, 120) in
  let rcpt = buf_u64(st, 128) in
  let rcpt_bad = ((op_id != 0 && rcpt == 0) || (op_id == 0 && rcpt != 0) || (op_id != 0 && bko_valid_opid(op_id, sc) == 0)) ? 1 : 0 in
  (perr != 0 || rcpt_bad != 0 || prof == 0 || dir == 0 || lock == 0 || keep < 1) ? (
    let _e = sys_write(2, "WHAT: invalid --backup-orchestrate arguments\nWHY: missing or invalid --profile/--dir/--lock/--keep/--min-free-mb/--op-id/--receipt\nFIX: pass --profile omniroute|keycloak --dir <d> --lock <f> --keep <N> --min-free-mb <M> [--op-id <id> --receipt <f>] [--dry-run] [--json]\n", 270) in
    64 + ((_init + _p + _e) & 0)
  ) : (
    (bko_is_symlink(dir, rl) == 1 || bko_is_symlink(lock, rl) == 1 || (tgt != 0 && bko_is_symlink(tgt, rl) == 1) || (rcpt != 0 && bko_is_symlink(rcpt, rl) == 1)) ? (
      let _e = sys_write(2, "BACKUP_ORCH=FAIL reason=symlink_detected\n", 41) in
      78 + (_e & 0)
    ) : (
      let rchk_fd = rcpt == 0 ? (0 - 2) : sys_openat(0 - 100, rcpt, 655360, 0) in
      rchk_fd == (0 - 40) ? (
        let _e = sys_write(2, "BACKUP_ORCH=FAIL reason=symlink_detected\n", 41) in
        78 + (_e & 0)
      ) : (
      let r_state = rchk_fd < 0 ? 0 : (
        let rlen = sys_read(rchk_fd, rbuf, 512) in
        let _rcl = sys_close(rchk_fd) in
        rlen <= 0 ? (2 + (_rcl & 0)) : (
          bko_verify_receipt(rbuf, rlen, prof, op_id, rpair, rfmt, sc) == 1 ? (1 + (_rcl & 0)) : (2 + (_rcl & 0))
        )
      ) in
      r_state == 2 ? (
        let _e = sys_write(2, "BACKUP_ORCH=FAIL reason=receipt_tampered_or_foreign\n", 52) in
        79 + (_e & 0)
      ) : (
      r_state == 1 ? (
        let rex = buf_u64(rpair, 0) in
        let rrot = buf_u64(rpair, 8) in
        let _ro = js == 1 ? (
          let _w0 = sys_write(1, "{\"status\":\"OK\",\"profile\":\"", 26) in
          let _w1 = prof == 1 ? sys_write(1, "omniroute", 9) : sys_write(1, "keycloak", 8) in
          let _w2 = sys_write(1, "\",\"mode\":\"idempotent-replay\",\"op_id\":\"", 38) in
          let _w3 = sys_write(1, op_id, bko_strlen(op_id, 64)) in
          let _w4 = sys_write(1, "\",\"existing\":", 13) in
          let _w5 = sys_write(1, ob, tr_wr_dec(ob, 0, rex, sc)) in
          let _w6 = sys_write(1, ",\"rotated\":", 11) in
          let _w7 = sys_write(1, ob, tr_wr_dec(ob, 0, rrot, sc)) in
          let _w8 = sys_write(1, ",\"receipt_verified\":1}\n", 23) in
          _w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8
        ) : (
          let _w0 = sys_write(1, "BACKUP_ORCH=OK profile=", 23) in
          let _w1 = prof == 1 ? sys_write(1, "omniroute", 9) : sys_write(1, "keycloak", 8) in
          let _w2 = sys_write(1, " mode=idempotent-replay op_id=", 30) in
          let _w3 = sys_write(1, op_id, bko_strlen(op_id, 64)) in
          let _w4 = sys_write(1, " existing=", 10) in
          let _w5 = sys_write(1, ob, tr_wr_dec(ob, 0, rex, sc)) in
          let _w6 = sys_write(1, " rotated=", 9) in
          let _w7 = sys_write(1, ob, tr_wr_dec(ob, 0, rrot, sc)) in
          let _w8 = sys_write(1, " receipt_verified=1 status=OK\n", 30) in
          _w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8
        ) in
        0 + (_ro & 0)
      ) : (
      let dfd = sys_openat(0 - 100, dir, 720896, 0) in
      dfd < 0 ? (
        let _e = sys_write(2, "BACKUP_ORCH=FAIL reason=open_dir_failed\n", 40) in
        (dfd == (0 - 40) ? 78 : 66) + (_e & 0)
      ) : (
        let fmb = bko_free_mb(dir, sf) in
        (fmb < 0 || fmb < min_mb) ? (
          let _cl = sys_close(dfd) in
          let _e = sys_write(2, "BACKUP_ORCH=FAIL reason=low_free_space\n", 39) in
          75 + ((_cl + _e) & 0)
        ) : (
          let lfd = dry == 1 ? 0 : sys_openat(0 - 100, lock, 655426, 384) in
          (dry == 0 && lfd < 0) ? (
            let _cl = sys_close(dfd) in
            let _e = sys_write(2, "BACKUP_ORCH=FAIL reason=open_lock_failed\n", 41) in
            (lfd == (0 - 40) ? 78 : 73) + ((_cl + _e) & 0)
          ) : (
            let flk = dry == 1 ? 0 : sys_flock(lfd, 6) in
            (dry == 0 && flk < 0) ? (
              let _cl1 = sys_close(lfd) in
              let _cl2 = sys_close(dfd) in
              let _e = sys_write(2, "BACKUP_ORCH=FAIL reason=lock_busy\n", 34) in
              73 + ((_cl1 + _cl2 + _e) & 0)
            ) : (
              let _lc = dry == 1 ? 0 : (sys_fchmod(lfd, 384) + sys_fsync(lfd)) in
              let pfx_len = bko_write_pfx(pfx, prof) in
              let sfx = pfx + 512 in
              let sfx_len = bko_write_sfx(sfx, prof) in
              let dn = sys_getdents64(dfd, dbuf, 65536) in
              let max_age_days = buf_u64(st, 136) in
              let sbuf = jp + 1024 in
              let _clk = max_age_days > 0 ? sys_clock_gettime(0, sbuf) : 0 in
              let now_sec = max_age_days > 0 ? buf_u64(sbuf, 0) : 0 in
              let cfg = sc + 256 in
              let _c0 = buf_set_u64(cfg, 0, dn > 0 ? dn : 0) + buf_set_u64(cfg, 8, dbuf) +
                        buf_set_u64(cfg, 16, pfx) + buf_set_u64(cfg, 24, pfx_len) +
                        buf_set_u64(cfg, 32, sc) + buf_set_u64(cfg, 40, st) + buf_set_u64(cfg, 48, jp) +
                        buf_set_u64(cfg, 56, sfx) + buf_set_u64(cfg, 64, sfx_len) +
                        buf_set_u64(cfg, 72, prof) + buf_set_u64(cfg, 80, max_age_days * 86400) +
                        buf_set_u64(cfg, 88, now_sec) + buf_set_u64(cfg, 96, sbuf) in
              let _sc = dn <= 0 ? 0 : iterate(bko_scan_step, 1024, 0, cfg) in
              let _ds = (dry == 0 && buf_u64(st, 112) > 0) ? sys_fsync(dfd) : 0 in
              let existing = buf_u64(st, 104) in
              let rotated = buf_u64(st, 112) in
              let rot_plan = buf_u64(st, 152) in
              let sc_rem = buf_u64(st, 160) in
              let rw_rc = (dry == 1 || rcpt == 0) ? 0 : (
                let rtmpl = bko_mk_tmp_path(rtmp, rcpt, sc) in
                (rtmpl < 0 || bko_is_symlink(rtmp, rl) == 1) ? 78 : (
                  let rlen = bko_fmt_receipt(rfmt, prof, op_id, existing, rotated, sc) in
                  let rfd = sys_openat(0 - 100, rtmp, 655937, 384) in
                  rfd < 0 ? 74 : (
                    let ww = sys_write(rfd, rfmt, rlen) in
                    let _rcm = sys_fchmod(rfd, 384) in
                    let _rfs = sys_fsync(rfd) in
                    let _rcl = sys_close(rfd) in
                    ww != rlen ? (let _ul = sys_unlinkat(0 - 100, rtmp, 0) in 74 + ((_rcm + _rfs + _rcl + _ul) & 0)) : (
                      let rrn = sys_rename(rtmp, rcpt) in
                      rrn < 0 ? (let _ul = sys_unlinkat(0 - 100, rtmp, 0) in 74 + ((_rcm + _rfs + _rcl + _ul) & 0)) : (
                        let pdfs = bko_fsync_parent_dir(rcpt, rtmp, sc) in
                        pdfs + ((_rcm + _rfs + _rcl) & 0)
                      )
                    )
                  )
                )
              ) in
              let _lu = dry == 1 ? 0 : (sys_flock(lfd, 8) + sys_close(lfd)) in
              let _cd = sys_close(dfd) in
              rw_rc != 0 ? (
                let _e = sys_write(2, "BACKUP_ORCH=FAIL reason=receipt_write_failed\n", 45) in
                rw_rc + ((_lc + _c0 + _sc + _ds + _lu + _cd + _e) & 0)
              ) : (
              let _o = js == 1 ? (
                let _w0 = sys_write(1, "{\"status\":\"OK\",\"profile\":\"", 26) in
                let _w1 = prof == 1 ? sys_write(1, "omniroute", 9) : sys_write(1, "keycloak", 8) in
                let _w2 = sys_write(1, "\",\"mode\":\"", 10) in
                let _w3 = dry == 1 ? sys_write(1, "dry-run", 7) : sys_write(1, "exec", 4) in
                let _w4 = sys_write(1, "\",\"free_mb\":", 12) in
                let _w5 = sys_write(1, ob, tr_wr_dec(ob, 0, fmb, sc)) in
                let _w6 = sys_write(1, ",\"existing\":", 12) in
                let _w7 = sys_write(1, ob, tr_wr_dec(ob, 0, existing, sc)) in
                let _w8 = sys_write(1, ",\"keep\":", 8) in
                let _w9 = sys_write(1, ob, tr_wr_dec(ob, 0, keep, sc)) in
                let _w10 = sys_write(1, ",\"rotate\":", 10) in
                let _w11 = sys_write(1, ob, tr_wr_dec(ob, 0, rot_plan, sc)) in
                let _w12 = sys_write(1, ",\"rotated\":", 11) in
                let _w13 = sys_write(1, ob, tr_wr_dec(ob, 0, rotated, sc)) in
                let _w14 = sys_write(1, ",\"symlink_checked\":1,\"sidecars_removed\":", 40) in
                let _w15 = sys_write(1, ob, tr_wr_dec(ob, 0, sc_rem, sc)) in
                let _w16 = sys_write(1, ",\"max_age_days\":", 16) in
                let _w17 = sys_write(1, ob, tr_wr_dec(ob, 0, max_age_days, sc)) in
                let _w18 = sys_write(1, "}\n", 2) in
                _w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8+_w9+_w10+_w11+_w12+_w13+_w14+_w15+_w16+_w17+_w18
              ) : (
                let _w0 = sys_write(1, "BACKUP_ORCH=OK profile=", 23) in
                let _w1 = prof == 1 ? sys_write(1, "omniroute", 9) : sys_write(1, "keycloak", 8) in
                let _w2 = dry == 1 ? sys_write(1, " mode=dry-run", 13) : sys_write(1, " mode=exec", 10) in
                let _w3 = sys_write(1, " free_mb=", 9) in
                let _w4 = sys_write(1, ob, tr_wr_dec(ob, 0, fmb, sc)) in
                let _w5 = sys_write(1, " existing=", 10) in
                let _w6 = sys_write(1, ob, tr_wr_dec(ob, 0, existing, sc)) in
                let _w7 = sys_write(1, " keep=", 6) in
                let _w8 = sys_write(1, ob, tr_wr_dec(ob, 0, keep, sc)) in
                let _w9 = sys_write(1, " rotate=", 8) in
                let _w10 = sys_write(1, ob, tr_wr_dec(ob, 0, rot_plan, sc)) in
                let _w11 = sys_write(1, " rotated=", 9) in
                let _w12 = sys_write(1, ob, tr_wr_dec(ob, 0, rotated, sc)) in
                let _w13 = sys_write(1, " symlink_checked=1 status=OK\n", 29) in
                _w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8+_w9+_w10+_w11+_w12+_w13
              ) in
              0 + ((_lc + _c0 + _sc + _ds + _lu + _cd + _o) & 0)
              )
            )
          )
        )
      )
      )
      )
      )
    )
  );

/// Run pure-GS selftest covering profile parsing, statfs, readlinkat symlink check, flock/fchmod/fsync, and dry-run rotation.
effect(mmap, fs_ro, fs_rw, openat, write, close, getdents64) fn tr_do_backup_orchestrate_selftest() -> int =
  let mem = sys_mmap_rw(131072) in
  let rl = mem in
  let sf = mem + 1024 in
  let pfx = mem + 2048 in
  let st = mem + 3072 in
  let sc = mem + 4096 in
  let dbuf = mem + 16384 in
  let s_omni = mem + 512 in
  let s_kc = mem + 544 in
  let s_inv = mem + 576 in
  let s_tmp = mem + 608 in
  let s_exe = mem + 640 in
  let _st_s = (tr_sb(s_omni,0,111) + tr_sb(s_omni,1,109) + tr_sb(s_omni,2,110) + tr_sb(s_omni,3,105) + tr_sb(s_omni,4,114) + tr_sb(s_omni,5,111) + tr_sb(s_omni,6,117) + tr_sb(s_omni,7,116) + tr_sb(s_omni,8,101) + tr_sb(s_omni,9,0)) + (tr_sb(s_kc,0,107) + tr_sb(s_kc,1,101) + tr_sb(s_kc,2,121) + tr_sb(s_kc,3,99) + tr_sb(s_kc,4,108) + tr_sb(s_kc,5,111) + tr_sb(s_kc,6,97) + tr_sb(s_kc,7,107) + tr_sb(s_kc,8,0)) + (tr_sb(s_inv,0,105) + tr_sb(s_inv,1,110) + tr_sb(s_inv,2,118) + tr_sb(s_inv,3,97) + tr_sb(s_inv,4,108) + tr_sb(s_inv,5,105) + tr_sb(s_inv,6,100) + tr_sb(s_inv,7,0)) + (tr_sb(s_tmp,0,47) + tr_sb(s_tmp,1,116) + tr_sb(s_tmp,2,109) + tr_sb(s_tmp,3,112) + tr_sb(s_tmp,4,0)) + (tr_sb(s_exe,0,47) + tr_sb(s_exe,1,112) + tr_sb(s_exe,2,114) + tr_sb(s_exe,3,111) + tr_sb(s_exe,4,99) + tr_sb(s_exe,5,47) + tr_sb(s_exe,6,115) + tr_sb(s_exe,7,101) + tr_sb(s_exe,8,108) + tr_sb(s_exe,9,102) + tr_sb(s_exe,10,47) + tr_sb(s_exe,11,101) + tr_sb(s_exe,12,120) + tr_sb(s_exe,13,101) + tr_sb(s_exe,14,0)) in
  let t1 = (bko_parse_profile(s_omni) == 1 && bko_parse_profile(s_kc) == 2 && bko_parse_profile(s_inv) == 0) ? 1 : 0 in
  let fmb = bko_free_mb(s_tmp, sf) in
  let t2 = (fmb > 0 && fmb < 999999999) ? 1 : 0 in
  let t3 = (bko_is_symlink(s_exe, rl) == 1 && bko_is_symlink(s_tmp, rl) == 0) ? 1 : 0 in
  let lk = mem + 704 in
  let _lk_s = (tr_sb(lk,0,47) + tr_sb(lk,1,116) + tr_sb(lk,2,109) + tr_sb(lk,3,112) + tr_sb(lk,4,47) + tr_sb(lk,5,46) + tr_sb(lk,6,103) + tr_sb(lk,7,115) + tr_sb(lk,8,95) + tr_sb(lk,9,98) + tr_sb(lk,10,107) + tr_sb(lk,11,111) + tr_sb(lk,12,95) + tr_sb(lk,13,115) + tr_sb(lk,14,101) + tr_sb(lk,15,108) + tr_sb(lk,16,102) + tr_sb(lk,17,116) + tr_sb(lk,18,101) + tr_sb(lk,19,115) + tr_sb(lk,20,116) + tr_sb(lk,21,46) + tr_sb(lk,22,108) + tr_sb(lk,23,111) + tr_sb(lk,24,99) + tr_sb(lk,25,107) + tr_sb(lk,26,0)) in
  let lfd = sys_openat(0 - 100, lk, 655426, 384) in
  let t4 = lfd < 0 ? 0 : (
    let r_fl = sys_flock(lfd, 6) in
    let r_ch = sys_fchmod(lfd, 384) in
    let r_fs = sys_fsync(lfd) in
    let r_un = sys_flock(lfd, 8) in
    let r_cl = sys_close(lfd) in
    let r_ul = sys_unlinkat(0 - 100, lk, 0) in
    (r_fl == 0 && r_ch == 0 && r_fs == 0 && r_un == 0 && r_cl == 0 && r_ul == 0) ? 1 : 0
  ) in
  let pfx_len = bko_write_pfx(pfx, 1) in
  let sfx = pfx + 512 in
  let sfx_len = bko_write_sfx(sfx, 1) in
  let _si = buf_set_u64(st, 8, s_tmp) + buf_set_u64(st, 32, 2) + buf_set_u64(st, 48, 1) +
            buf_set_u64(st, 104, 0) + buf_set_u64(st, 112, 0) in
  let f1 = mem + 768 in
  let f2 = mem + 832 in
  let f3 = mem + 896 in
  let f4 = mem + 13312 in
  let _ff_s = (tr_sb(f1,0,47)+tr_sb(f1,1,116)+tr_sb(f1,2,109)+tr_sb(f1,3,112)+tr_sb(f1,4,47)+tr_sb(f1,5,115)+tr_sb(f1,6,116)+tr_sb(f1,7,111)+tr_sb(f1,8,114)+tr_sb(f1,9,97)+tr_sb(f1,10,103)+tr_sb(f1,11,101)+tr_sb(f1,12,95)+tr_sb(f1,13,115)+tr_sb(f1,14,116)+tr_sb(f1,15,95)+tr_sb(f1,16,49)+tr_sb(f1,17,46)+tr_sb(f1,18,115)+tr_sb(f1,19,113)+tr_sb(f1,20,108)+tr_sb(f1,21,105)+tr_sb(f1,22,116)+tr_sb(f1,23,101)+tr_sb(f1,24,0)) + (tr_sb(f2,0,47)+tr_sb(f2,1,116)+tr_sb(f2,2,109)+tr_sb(f2,3,112)+tr_sb(f2,4,47)+tr_sb(f2,5,115)+tr_sb(f2,6,116)+tr_sb(f2,7,111)+tr_sb(f2,8,114)+tr_sb(f2,9,97)+tr_sb(f2,10,103)+tr_sb(f2,11,101)+tr_sb(f2,12,95)+tr_sb(f2,13,115)+tr_sb(f2,14,116)+tr_sb(f2,15,95)+tr_sb(f2,16,50)+tr_sb(f2,17,46)+tr_sb(f2,18,115)+tr_sb(f2,19,113)+tr_sb(f2,20,108)+tr_sb(f2,21,105)+tr_sb(f2,22,116)+tr_sb(f2,23,101)+tr_sb(f2,24,0)) + (tr_sb(f3,0,47)+tr_sb(f3,1,116)+tr_sb(f3,2,109)+tr_sb(f3,3,112)+tr_sb(f3,4,47)+tr_sb(f3,5,115)+tr_sb(f3,6,116)+tr_sb(f3,7,111)+tr_sb(f3,8,114)+tr_sb(f3,9,97)+tr_sb(f3,10,103)+tr_sb(f3,11,101)+tr_sb(f3,12,95)+tr_sb(f3,13,115)+tr_sb(f3,14,116)+tr_sb(f3,15,95)+tr_sb(f3,16,51)+tr_sb(f3,17,46)+tr_sb(f3,18,115)+tr_sb(f3,19,113)+tr_sb(f3,20,108)+tr_sb(f3,21,105)+tr_sb(f3,22,116)+tr_sb(f3,23,101)+tr_sb(f3,24,0)) + (tr_sb(f4,0,47)+tr_sb(f4,1,116)+tr_sb(f4,2,109)+tr_sb(f4,3,112)+tr_sb(f4,4,47)+tr_sb(f4,5,115)+tr_sb(f4,6,116)+tr_sb(f4,7,111)+tr_sb(f4,8,114)+tr_sb(f4,9,97)+tr_sb(f4,10,103)+tr_sb(f4,11,101)+tr_sb(f4,12,95)+tr_sb(f4,13,115)+tr_sb(f4,14,116)+tr_sb(f4,15,95)+tr_sb(f4,16,52)+tr_sb(f4,17,46)+tr_sb(f4,18,115)+tr_sb(f4,19,113)+tr_sb(f4,20,108)+tr_sb(f4,21,105)+tr_sb(f4,22,116)+tr_sb(f4,23,101)+tr_sb(f4,24,45)+tr_sb(f4,25,119)+tr_sb(f4,26,97)+tr_sb(f4,27,108)+tr_sb(f4,28,0)) in
  let fd1 = sys_openat(0 - 100, f1, 655426, 384) in
  let fd2 = sys_openat(0 - 100, f2, 655426, 384) in
  let fd3 = sys_openat(0 - 100, f3, 655426, 384) in
  let fd4 = sys_openat(0 - 100, f4, 655426, 384) in
  let _cf = (fd1 >= 0 ? sys_close(fd1) : 0) + (fd2 >= 0 ? sys_close(fd2) : 0) + (fd3 >= 0 ? sys_close(fd3) : 0) + (fd4 >= 0 ? sys_close(fd4) : 0) in
  let dfd = sys_openat(0 - 100, s_tmp, 720896, 0) in
  let dn = dfd >= 0 ? sys_getdents64(dfd, dbuf, 65536) : 0 in
  let cfg = sc + 256 in
  let _c0 = buf_set_u64(cfg, 0, dn > 0 ? dn : 0) + buf_set_u64(cfg, 8, dbuf) +
            buf_set_u64(cfg, 16, pfx) + buf_set_u64(cfg, 24, pfx_len) +
            buf_set_u64(cfg, 32, sc) + buf_set_u64(cfg, 40, st) + buf_set_u64(cfg, 48, mem + 8192) +
            buf_set_u64(cfg, 56, sfx) + buf_set_u64(cfg, 64, sfx_len) +
            buf_set_u64(cfg, 72, 1) + buf_set_u64(cfg, 80, 0) +
            buf_set_u64(cfg, 88, 0) + buf_set_u64(cfg, 96, mem + 9216) in
  let _sc = dn <= 0 ? 0 : iterate(bko_scan_step, 1024, 0, cfg) in
  let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
  let ex = buf_u64(st, 104) in
  let rot = buf_u64(st, 112) in
  let _cl1 = sys_unlinkat(0 - 100, f1, 0) + sys_unlinkat(0 - 100, f2, 0) + sys_unlinkat(0 - 100, f3, 0) + sys_unlinkat(0 - 100, f4, 0) in
  let t5 = (fd1 >= 0 && fd2 >= 0 && fd3 >= 0 && fd4 >= 0 && ex == 3 && rot == 0) ? 1 : 0 in
  let oid1 = mem + 960 in
  let oid2 = mem + 992 in
  let r_raw = mem + 10240 in
  let r_exp = mem + 11264 in
  let r_out = mem + 12288 in
  let _os = tr_sb(oid1,0,111)+tr_sb(oid1,1,112)+tr_sb(oid1,2,49)+tr_sb(oid1,3,0)+
            tr_sb(oid2,0,111)+tr_sb(oid2,1,112)+tr_sb(oid2,2,50)+tr_sb(oid2,3,0) in
  let rlen_s = bko_fmt_receipt(r_raw, 1, oid1, 3, 2, sc) in
  let t6 = (bko_verify_receipt(r_raw, rlen_s, 1, oid1, r_out, r_exp, sc) == 1 && buf_u64(r_out, 0) == 3 && buf_u64(r_out, 8) == 2) ? 1 : 0 in
  let t7 = (bko_verify_receipt(r_raw, rlen_s, 1, oid2, r_out, r_exp, sc) == 0 && bko_verify_receipt(r_raw, rlen_s, 2, oid1, r_out, r_exp, sc) == 0) ? 1 : 0 in
  let orig_b = tr_ub(r_raw, 0) in
  let _tb = tr_sb(r_raw, 0, orig_b ^ 1) in
  let t8 = (bko_verify_receipt(r_raw, rlen_s, 1, oid1, r_out, r_exp, sc) == 0) ? 1 : 0 in
  let tdir = mem + 13504 in
  let kd = mem + 13568 in
  let km = mem + 13632 in
  let ks = mem + 13696 in
  let um = mem + 13760 in
  let us = mem + 13824 in
  let kpfx = mem + 13888 in
  let ksfx = mem + 13920 in
  let _kf = (tr_sb(tdir,0,47)+tr_sb(tdir,1,116)+tr_sb(tdir,2,109)+tr_sb(tdir,3,112)+tr_sb(tdir,4,47)+tr_sb(tdir,5,98)+tr_sb(tdir,6,107)+tr_sb(tdir,7,111)+tr_sb(tdir,8,95)+tr_sb(tdir,9,116)+tr_sb(tdir,10,57)+tr_sb(tdir,11,95)+tr_sb(tdir,12,100)+tr_sb(tdir,13,0)) +
            (tr_sb(kd,0,47)+tr_sb(kd,1,116)+tr_sb(kd,2,109)+tr_sb(kd,3,112)+tr_sb(kd,4,47)+tr_sb(kd,5,98)+tr_sb(kd,6,107)+tr_sb(kd,7,111)+tr_sb(kd,8,95)+tr_sb(kd,9,116)+tr_sb(kd,10,57)+tr_sb(kd,11,95)+tr_sb(kd,12,100)+tr_sb(kd,13,47)+tr_sb(kd,14,107)+tr_sb(kd,15,101)+tr_sb(kd,16,121)+tr_sb(kd,17,99)+tr_sb(kd,18,108)+tr_sb(kd,19,111)+tr_sb(kd,20,97)+tr_sb(kd,21,107)+tr_sb(kd,22,45)+tr_sb(kd,23,115)+tr_sb(kd,24,49)+tr_sb(kd,25,46)+tr_sb(kd,26,100)+tr_sb(kd,27,117)+tr_sb(kd,28,109)+tr_sb(kd,29,112)+tr_sb(kd,30,0)) +
            (tr_sb(km,0,47)+tr_sb(km,1,116)+tr_sb(km,2,109)+tr_sb(km,3,112)+tr_sb(km,4,47)+tr_sb(km,5,98)+tr_sb(km,6,107)+tr_sb(km,7,111)+tr_sb(km,8,95)+tr_sb(km,9,116)+tr_sb(km,10,57)+tr_sb(km,11,95)+tr_sb(km,12,100)+tr_sb(km,13,47)+tr_sb(km,14,107)+tr_sb(km,15,101)+tr_sb(km,16,121)+tr_sb(km,17,99)+tr_sb(km,18,108)+tr_sb(km,19,111)+tr_sb(km,20,97)+tr_sb(km,21,107)+tr_sb(km,22,45)+tr_sb(km,23,115)+tr_sb(km,24,49)+tr_sb(km,25,46)+tr_sb(km,26,100)+tr_sb(km,27,117)+tr_sb(km,28,109)+tr_sb(km,29,112)+tr_sb(km,30,46)+tr_sb(km,31,109)+tr_sb(km,32,101)+tr_sb(km,33,116)+tr_sb(km,34,97)+tr_sb(km,35,0)) +
            (tr_sb(ks,0,47)+tr_sb(ks,1,116)+tr_sb(ks,2,109)+tr_sb(ks,3,112)+tr_sb(ks,4,47)+tr_sb(ks,5,98)+tr_sb(ks,6,107)+tr_sb(ks,7,111)+tr_sb(ks,8,95)+tr_sb(ks,9,116)+tr_sb(ks,10,57)+tr_sb(ks,11,95)+tr_sb(ks,12,100)+tr_sb(ks,13,47)+tr_sb(ks,14,107)+tr_sb(ks,15,101)+tr_sb(ks,16,121)+tr_sb(ks,17,99)+tr_sb(ks,18,108)+tr_sb(ks,19,111)+tr_sb(ks,20,97)+tr_sb(ks,21,107)+tr_sb(ks,22,45)+tr_sb(ks,23,115)+tr_sb(ks,24,49)+tr_sb(ks,25,46)+tr_sb(ks,26,100)+tr_sb(ks,27,117)+tr_sb(ks,28,109)+tr_sb(ks,29,112)+tr_sb(ks,30,46)+tr_sb(ks,31,115)+tr_sb(ks,32,104)+tr_sb(ks,33,97)+tr_sb(ks,34,50)+tr_sb(ks,35,53)+tr_sb(ks,36,54)+tr_sb(ks,37,0)) +
            (tr_sb(um,0,47)+tr_sb(um,1,116)+tr_sb(um,2,109)+tr_sb(um,3,112)+tr_sb(um,4,47)+tr_sb(um,5,98)+tr_sb(um,6,107)+tr_sb(um,7,111)+tr_sb(um,8,95)+tr_sb(um,9,116)+tr_sb(um,10,57)+tr_sb(um,11,95)+tr_sb(um,12,100)+tr_sb(um,13,47)+tr_sb(um,14,107)+tr_sb(um,15,101)+tr_sb(um,16,121)+tr_sb(um,17,99)+tr_sb(um,18,108)+tr_sb(um,19,111)+tr_sb(um,20,97)+tr_sb(um,21,107)+tr_sb(um,22,45)+tr_sb(um,23,107)+tr_sb(um,24,112)+tr_sb(um,25,46)+tr_sb(um,26,100)+tr_sb(um,27,117)+tr_sb(um,28,109)+tr_sb(um,29,112)+tr_sb(um,30,46)+tr_sb(um,31,109)+tr_sb(um,32,101)+tr_sb(um,33,116)+tr_sb(um,34,97)+tr_sb(um,35,0)) +
            (tr_sb(us,0,47)+tr_sb(us,1,116)+tr_sb(us,2,109)+tr_sb(us,3,112)+tr_sb(us,4,47)+tr_sb(us,5,98)+tr_sb(us,6,107)+tr_sb(us,7,111)+tr_sb(us,8,95)+tr_sb(us,9,116)+tr_sb(us,10,57)+tr_sb(us,11,95)+tr_sb(us,12,100)+tr_sb(us,13,47)+tr_sb(us,14,107)+tr_sb(us,15,101)+tr_sb(us,16,121)+tr_sb(us,17,99)+tr_sb(us,18,108)+tr_sb(us,19,111)+tr_sb(us,20,97)+tr_sb(us,21,107)+tr_sb(us,22,45)+tr_sb(us,23,107)+tr_sb(us,24,112)+tr_sb(us,25,46)+tr_sb(us,26,100)+tr_sb(us,27,117)+tr_sb(us,28,109)+tr_sb(us,29,112)+tr_sb(us,30,46)+tr_sb(us,31,115)+tr_sb(us,32,104)+tr_sb(us,33,97)+tr_sb(us,34,50)+tr_sb(us,35,53)+tr_sb(us,36,54)+tr_sb(us,37,0)) +
            (tr_sb(kpfx,0,107)+tr_sb(kpfx,1,101)+tr_sb(kpfx,2,121)+tr_sb(kpfx,3,99)+tr_sb(kpfx,4,108)+tr_sb(kpfx,5,111)+tr_sb(kpfx,6,97)+tr_sb(kpfx,7,107)+tr_sb(kpfx,8,45)+tr_sb(kpfx,9,0)) +
            (tr_sb(ksfx,0,46)+tr_sb(ksfx,1,100)+tr_sb(ksfx,2,117)+tr_sb(ksfx,3,109)+tr_sb(ksfx,4,112)+tr_sb(ksfx,5,0)) in
  let _mk9 = sys_mkdir(tdir, 448) in
  let fk1 = sys_openat(0 - 100, kd, 655426, 384) in
  let fk2 = sys_openat(0 - 100, km, 655426, 384) in
  let fk3 = sys_openat(0 - 100, ks, 655426, 384) in
  let fk4 = sys_openat(0 - 100, um, 655426, 384) in
  let fk5 = sys_openat(0 - 100, us, 655426, 384) in
  let _fkc = (fk1 >= 0 ? sys_close(fk1) : 0) + (fk2 >= 0 ? sys_close(fk2) : 0) + (fk3 >= 0 ? sys_close(fk3) : 0) + (fk4 >= 0 ? sys_close(fk4) : 0) + (fk5 >= 0 ? sys_close(fk5) : 0) in
  let _st9 = buf_set_u64(st, 8, tdir) + buf_set_u64(st, 32, 0) + buf_set_u64(st, 48, 0) +
             buf_set_u64(st, 104, 0) + buf_set_u64(st, 112, 0) + buf_set_u64(st, 152, 0) + buf_set_u64(st, 160, 0) in
  let dfd9 = sys_openat(0 - 100, tdir, 591872, 0) in
  let dn9 = dfd9 >= 0 ? sys_getdents64(dfd9, dbuf, 65536) : 0 in
  let sbuf_t = mem + 9216 in
  let _c9 = buf_set_u64(cfg, 0, dn9 > 0 ? dn9 : 0) + buf_set_u64(cfg, 8, dbuf) +
            buf_set_u64(cfg, 16, kpfx) + buf_set_u64(cfg, 24, 9) +
            buf_set_u64(cfg, 32, sc) + buf_set_u64(cfg, 40, st) + buf_set_u64(cfg, 48, mem + 8192) +
            buf_set_u64(cfg, 56, ksfx) + buf_set_u64(cfg, 64, 5) +
            buf_set_u64(cfg, 72, 2) + buf_set_u64(cfg, 80, 0) +
            buf_set_u64(cfg, 88, 0) + buf_set_u64(cfg, 96, sbuf_t) in
  let _sc9 = dn9 <= 0 ? 0 : iterate(bko_scan_step, 1024, 0, cfg) in
  let _cd9 = dfd9 >= 0 ? sys_close(dfd9) : 0 in
  let ex9 = buf_u64(st, 104) in
  let rot9 = buf_u64(st, 112) in
  let sc_rm = buf_u64(st, 160) in
  let t9 = (fk1 >= 0 && ex9 == 1 && rot9 == 1 && sc_rm == 2 && sys_lstat(kd, sbuf_t) < 0 && sys_lstat(km, sbuf_t) < 0 && sys_lstat(ks, sbuf_t) < 0 && sys_lstat(um, sbuf_t) == 0 && sys_lstat(us, sbuf_t) == 0) ? 1 : 0 in
  let mt_um = buf_u64(sbuf_t, 88) in
  let t10 = (bko_is_expired(um, mt_um + 100, 0, sbuf_t) == 0 && bko_is_expired(um, mt_um + 100, 14 * 86400, sbuf_t) == 0 && bko_is_expired(um, mt_um + 15 * 86400, 14 * 86400, sbuf_t) == 1) ? 1 : 0 in
  let _kul = sys_unlinkat(0 - 100, um, 0) + sys_unlinkat(0 - 100, us, 0) + sys_unlinkat(0 - 100, kd, 0) + sys_unlinkat(0 - 100, km, 0) + sys_unlinkat(0 - 100, ks, 0) + sys_unlinkat(0 - 100, tdir, 512) in
  let ok = (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1 && t5 == 1 && t6 == 1 && t7 == 1 && t8 == 1 && t9 == 1 && t10 == 1) ? 1 : 0 in
  let _w = ok == 1 ? sys_write(1, "BACKUP_ORCH_SELFTEST=PASS checks=10/10\n", 39) : sys_write(2, "BACKUP_ORCH_SELFTEST=FAIL\n", 26) in
  ok == 1 ? (0 + ((_st_s + _lk_s + _ff_s + _si + _cf + _c0 + _sc + _cd + _cl1 + _os + _tb + _kf + _mk9 + _fkc + _st9 + _c9 + _sc9 + _cd9 + _kul + _w) & 0)) : (99 + (_w & 0));

/// Parse CLI arguments and run tunnel resilience audit or cleanup-logs.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, readlink, time, proc, fork, dup2, execve, wait4, exit_group) fn main() -> int =
  let argc = cli_argc() in
  argc >= 2 ? (
    bko_eq_flag(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_backup_orchestrate(argc)) : (
    bko_eq_selftest(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_backup_orchestrate_selftest()) : (
    cl_eq_flag(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_cleanup_logs(argc)) : (
    cl_eq_selftest(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_cleanup_logs_selftest()) : (
    ug_eq_flag(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_usage_graph_phase_a(argc)) : (
    ug_eq_selftest(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_usage_graph_phase_a_selftest()) : (
    ugb_eq_flag(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_usage_graph_phase_b(argc)) : (
    ugb_eq_selftest(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_usage_graph_phase_b_selftest()) : (
    ugc_eq_flag(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_usage_graph_phase_c(argc)) : (
    ugc_eq_selftest(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_usage_graph_phase_c_selftest()) : (
    ptg_eq_flag(cli_argv_ptr(1)) == 1 ? sys_exit(ptg_do_guard(argc)) : (
    ptg_eq_selftest_flag(cli_argv_ptr(1)) == 1 ? sys_exit(ptg_do_selftest()) : (
    od_eq_flag(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_omniroute_db_plan(argc)) : (
    od_eq_selftest(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_omniroute_db_plan_selftest()) : (
    oh_eq_flag(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_omniroute_hc_eval(argc)) : (
    oh_eq_selftest(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_omniroute_hc_eval_selftest()) : (
    p1_eq_flag_mtm(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_myvpn_transit_monitor()) : (
    p1_eq_flag_mtm_st(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_myvpn_transit_monitor_selftest()) : (
    p1_eq_flag_ocw(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_omniroute_cc_lenec_watchdog()) : (
    p1_eq_flag_ocw_st(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_omniroute_cc_lenec_watchdog_selftest()) : (
    p1_eq_flag_opl(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_omniroute_provider_limits_refresh()) : (
    p1_eq_flag_opl_st(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_omniroute_provider_limits_refresh_selftest()) : (
    pt_eq_flag_tua(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_p1_timer_unit_audit()) : (
    pt_eq_flag_tua_st(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_p1_timer_unit_audit_selftest()) : (

      let _e = sys_write(2, "WHAT: invalid arguments\nWHY: unexpected CLI flag\nFIX: run with no args for resilience audit, --cleanup-logs, --usage-graph-phase-a, --omniroute-db-plan, --omniroute-hc-eval, or P1 timer monitor flags\n", 200) in
      sys_exit(64 + (_e & 0))
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
    )
  ) : (
  let mem = sys_mmap_rw(262144) in
  let dbuf = mem in
  let drop_dbuf = mem + 65536 in
  let fbuf = mem + 131072 in
  let pbuf = mem + 163840 in
  let ddir = mem + 167936 in
  let out = mem + 172032 in
  let pat = mem + 176128 in
  let sc = mem + 180224 in
  let st = mem + 184320 in
  tr_run_selftest(fbuf, pat, sc) == 0 ? (
    let e = sys_write(2, "RESILIENCE_AUDIT=SELFTEST_FAIL\n", 31) in
    sys_exit(99 + (e & 0))
  ) : (
    let u0 = buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, 0) +
             buf_set_u64(st, 16, 0) + buf_set_u64(st, 24, 0) in
    let dl = tr_load_dir(st + 256) in
    let u_d0 = buf_set_u64(st, 32, dl) + buf_set_u64(st, 40, out) in
    let u_d1 = tr_wr_str(pbuf, 0, st + 256, dl, sc) in
    let un = buf_set_byte(pbuf, dl - 1, 0) + ((u_d0 + u_d1) & 0) in
    let fd = sys_openat(0 - 100, pbuf, 196608, 0) in
    let u1 = fd < 0 ? 0 : (
      let dn = sys_getdents64(fd, dbuf, 65536) in
      let cl = sys_close(fd) in
      dn <= 0 ? (cl & 0) : (
        let cfg = sc + 2048 in
        let uc = buf_set_u64(cfg, 0, 0) + buf_set_u64(cfg, 8, dn) +
                 buf_set_u64(cfg, 16, dbuf) + buf_set_u64(cfg, 24, ddir) +
                 buf_set_u64(cfg, 32, drop_dbuf) + buf_set_u64(cfg, 40, fbuf) +
                 buf_set_u64(cfg, 48, pbuf) + buf_set_u64(cfg, 56, pat) +
                 buf_set_u64(cfg, 64, sc) + buf_set_u64(cfg, 72, st) in
        iterate(tr_scan_step, 1024, 0, cfg) + (uc & 0)
      )
    ) in
    let nt = buf_u64(st, 0) in
    let ng = buf_u64(st, 8) in
    let nm = buf_u64(st, 16) in
    let no = buf_u64(st, 24) in
    let tot = ng + no in
    let o1 = tr_p_hdr(out) in
    let o2 = tr_wr_dec(out, o1, nt, sc) in
    let o3 = tr_wr_str(out, o2, pat, tr_p_tg(pat), sc) in
    let o4 = tr_wr_dec(out, o3, ng, sc) in
    let o5 = tr_wr_str(out, o4, pat, tr_p_tm(pat), sc) in
    let o6 = tr_wr_dec(out, o5, nm, sc) in
    let o7 = tr_wr_str(out, o6, pat, tr_p_og(pat), sc) in
    let o8 = tr_wr_dec(out, o7, no, sc) in
    let o9 = tr_wr_str(out, o8, pat, tr_p_tot(pat), sc) in
    let o10 = tr_wr_dec(out, o9, tot, sc) in
    let o11 = tr_wr_str(out, o10, pat, tr_p_st(pat), sc) in
    let o12 = tr_wr_str(out, o11, pat, tot == 0 ? tr_p_ok(pat) : tr_p_gp(pat), sc) in
    let w = sys_write(1, out, o12) in
    sys_exit((tot == 0 ? 0 : 1) + ((u0 + un + u1 + w) & 0))
  )
  );
