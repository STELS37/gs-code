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
  v <= 0 ? (let u = tr_sb(b, o, 48) in o + 1 + (u & 0)) : (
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
effect(mmap) fn tr_p_tun(b:int) -> int = (tr_sb(b,0,45)+tr_sb(b,1,116)+tr_sb(b,2,117)+tr_sb(b,3,110)+tr_sb(b,4,110)+tr_sb(b,5,101)+tr_sb(b,6,108))*0+7;
/// Write "forward" keyword token into buffer.
effect(mmap) fn tr_p_fwd(b:int) -> int = (buf_set_u64(b,0,7237954716786714157))*0+8;
/// Write "egress" keyword token into buffer.
effect(mmap) fn tr_p_egr(b:int) -> int = (tr_sb(b,0,45)+tr_sb(b,1,101)+tr_sb(b,2,103)+tr_sb(b,3,114)+tr_sb(b,4,101)+tr_sb(b,5,115)+tr_sb(b,6,115))*0+7;
/// Write "relay" keyword token into buffer.
effect(mmap) fn tr_p_rel(b:int) -> int = (tr_sb(b,0,45)+tr_sb(b,1,114)+tr_sb(b,2,101)+tr_sb(b,3,108)+tr_sb(b,4,97)+tr_sb(b,5,121))*0+6;
/// Write ".service" unit suffix token into buffer.
effect(mmap) fn tr_p_svc(b:int) -> int = (buf_set_u64(b,0,7305798977971385134))*0+8;
/// Write "@" template unit token into buffer.
effect(mmap) fn tr_p_tpl(b:int) -> int = (buf_set_u64(b,0,7163386916009881152)+tr_sb(b,8,101))*0+9;
/// Write ".timer" unit suffix token into buffer.
effect(mmap) fn tr_p_tmr(b:int) -> int = (tr_sb(b,0,46)+tr_sb(b,1,116)+tr_sb(b,2,105)+tr_sb(b,3,109)+tr_sb(b,4,101)+tr_sb(b,5,114))*0+6;
/// Write ".conf" drop-in suffix token into buffer.
effect(mmap) fn tr_p_cnf(b:int) -> int = (tr_sb(b,0,46)+tr_sb(b,1,99)+tr_sb(b,2,111)+tr_sb(b,3,110)+tr_sb(b,4,102))*0+5;
/// Write systemd unit directory path token into buffer.
effect(mmap) fn tr_p_dir(b:int) -> int = (buf_set_u64(b,0,8320808433912931631)+buf_set_u64(b,8,8320808433929250164)+tr_sb(b,16,116)+tr_sb(b,17,101)+tr_sb(b,18,109)+tr_sb(b,19,47))*0+20;
/// Write "Restart=" directive token into buffer.
effect(mmap) fn tr_p_rst(b:int) -> int = (buf_set_u64(b,0,6013557165337568594)+tr_sb(b,8,116)+tr_sb(b,9,101)+tr_sb(b,10,112)+tr_sb(b,11,115)+tr_sb(b,12,61))*0+13;
/// Write "RuntimeMaxSec=" directive token into buffer.
effect(mmap) fn tr_p_rmx(b:int) -> int = (buf_set_u64(b,0,5581211601110000978)+buf_set_u64(b,8,6014945895513356385)+tr_sb(b,16,101)+tr_sb(b,17,99)+tr_sb(b,18,61))*0+19;
/// Write "StartLimitIntervalSec=" directive token into buffer.
effect(mmap) fn tr_p_sli(b:int) -> int = (buf_set_u64(b,0,7883916685707670611)+buf_set_u64(b,8,8534995794561430633)+tr_sb(b,16,97)+tr_sb(b,17,108)+tr_sb(b,18,83)+tr_sb(b,19,101)+tr_sb(b,20,99)+tr_sb(b,21,61))*0+22;
/// Write "StartLimitBurst=" directive token into buffer.
effect(mmap) fn tr_p_slb(b:int) -> int = (buf_set_u64(b,0,7883916685707670611)+buf_set_u64(b,8,4428291269042795625))*0+16;
/// Write "TimeoutStartSec=" directive token into buffer.
effect(mmap) fn tr_p_ts(b:int) -> int = (buf_set_u64(b,0,6013560523749943636)+buf_set_u64(b,8,4423490668118303092))*0+16;
/// Write "TimeoutStopSec=" directive token into buffer.
effect(mmap) fn tr_p_tp(b:int) -> int = (buf_set_u64(b,0,6013560523749943636)+tr_sb(b,8,116)+tr_sb(b,9,111)+tr_sb(b,10,112)+tr_sb(b,11,83)+tr_sb(b,12,101)+tr_sb(b,13,99)+tr_sb(b,14,61))*0+15;
/// Write "infinity" value token into buffer.
effect(mmap) fn tr_p_inf(b:int) -> int = (buf_set_u64(b,0,8751735898823356009))*0+8;
/// Write "ssh" command token into buffer.
effect(mmap) fn tr_p_ssh(b:int) -> int = (buf_set_u64(b,0,7955998172649846063)+tr_sb(b,8,47)+tr_sb(b,9,115)+tr_sb(b,10,115)+tr_sb(b,11,104))*0+12;
/// Write "ConnectTimeout" option token into buffer.
effect(mmap) fn tr_p_ct(b:int) -> int = (buf_set_u64(b,0,6085598283779960643)+tr_sb(b,8,105)+tr_sb(b,9,109)+tr_sb(b,10,101)+tr_sb(b,11,111)+tr_sb(b,12,117)+tr_sb(b,13,116)+tr_sb(b,14,61))*0+15;
/// Write "ServerAliveInterval" option token into buffer.
effect(mmap) fn tr_p_sai(b:int) -> int = (buf_set_u64(b,0,7800641809686881619)+buf_set_u64(b,8,8243122709998171753)+tr_sb(b,16,118)+tr_sb(b,17,97)+tr_sb(b,18,108)+tr_sb(b,19,61))*0+20;
/// Write "ServerAliveCountMax" option token into buffer.
effect(mmap) fn tr_p_sac(b:int) -> int = (buf_set_u64(b,0,7800641809686881619)+buf_set_u64(b,8,8389772276570355305)+tr_sb(b,16,77)+tr_sb(b,17,97)+tr_sb(b,18,120)+tr_sb(b,19,61))*0+20;
/// Write "TCPKeepAlive" option token into buffer.
effect(mmap) fn tr_p_tka(b:int) -> int = (buf_set_u64(b,0,4715380295586562900)+buf_set_u64(b,8,8315185591611713900))*0+16;
/// Write "ExitOnForwardFailure" option token into buffer.
effect(mmap) fn tr_p_eof(b:int) -> int = (buf_set_u64(b,0,8018217474114287685)+buf_set_u64(b,8,7593427843953031026)+buf_set_u64(b,16,8315185591611454828))*0+24;
/// Write "oneshot" unit type token into buffer.
effect(mmap) fn tr_p_one(b:int) -> int = (buf_set_u64(b,0,7308901554754451796)+tr_sb(b,8,115)+tr_sb(b,9,104)+tr_sb(b,10,111)+tr_sb(b,11,116))*0+12;
/// Write selftest pass case 1 label into buffer.
effect(mmap) fn tr_p_ok1(b:int) -> int = (buf_set_u64(b,0,7883916685707670611)+buf_set_u64(b,8,8534995794561430633)+buf_set_u64(b,16,3474031659673939041)+buf_set_u64(b,24,5509154007069952560)+buf_set_u64(b,32,8318840389988085097)+buf_set_u64(b,40,8315142490721172852)+buf_set_u64(b,48,8099007406680465780)+buf_set_u64(b,56,8391161933754350963)+buf_set_u64(b,64,7297089655553684065)+buf_set_u64(b,72,3692216556356985196)+buf_set_u64(b,80,7308613579965673520)+buf_set_u64(b,88,8390876207988897135)+buf_set_u64(b,96,752998559332394323)+buf_set_u64(b,104,6013560523749943636)+buf_set_u64(b,112,3548101368280543092)+buf_set_u64(b,120,6008757895071167280)+buf_set_u64(b,128,8319607827630023028)+buf_set_u64(b,136,8319045087944388466)+buf_set_u64(b,144,7957652873170198632)+buf_set_u64(b,152,7308613581743023470)+buf_set_u64(b,160,3251651919004071279)+buf_set_u64(b,168,8243124926669856879)+buf_set_u64(b,176,8389723855964957761)+buf_set_u64(b,184,3832912293569917541)+buf_set_u64(b,192,8534995651521359136)+buf_set_u64(b,200,4856417968348820069)+buf_set_u64(b,208,4429397218812654959)+buf_set_u64(b,216,5783558844754763827)+buf_set_u64(b,224,8532469997344482635)+buf_set_u64(b,232,8011094992157752677)+buf_set_u64(b,240,5075081191497418016)+buf_set_u64(b,248,7009400312473023087)+buf_set_u64(b,256,7311942975934000233)+buf_set_u64(b,264,7512132200413929587)+tr_sb(b,272,10))*0+273;
/// Write selftest fail case 1 label into buffer.
effect(mmap) fn tr_p_bd1(b:int) -> int = (buf_set_u64(b,0,7883916685707670611)+buf_set_u64(b,8,8534995794561430633)+buf_set_u64(b,16,734154236372413537)+buf_set_u64(b,24,6013557165337568594)+buf_set_u64(b,32,5911590501365081460)+buf_set_u64(b,40,7011388229495845733)+buf_set_u64(b,48,7301312880235070584)+buf_set_u64(b,56,7597125510080576867)+buf_set_u64(b,64,8026942210006743412)+buf_set_u64(b,72,6013557165335475317)+buf_set_u64(b,80,7956002841124758373)+buf_set_u64(b,88,7308613579966084201)+buf_set_u64(b,96,6012428047946642799)+buf_set_u64(b,104,7956002841124758373)+buf_set_u64(b,112,7162263020326450281)+buf_set_u64(b,120,8444035396687459411)+buf_set_u64(b,128,8299974037165011571)+buf_set_u64(b,136,4644459640172603507)+tr_sb(b,144,104)+tr_sb(b,145,10))*0+146;
/// Write selftest pass case 2 label into buffer.
effect(mmap) fn tr_p_ok2(b:int) -> int = (buf_set_u64(b,0,7883916685707670611)+buf_set_u64(b,8,8534995794561430633)+buf_set_u64(b,16,3474031659673939041)+buf_set_u64(b,24,5509154007069952560)+buf_set_u64(b,32,8318840389988085097)+buf_set_u64(b,40,8315142490721172852)+buf_set_u64(b,48,8099007406680465780)+buf_set_u64(b,56,8391161933754350963)+buf_set_u64(b,64,7297089655553684065)+buf_set_u64(b,72,3548101368281129324)+buf_set_u64(b,80,7308613579965673522)+buf_set_u64(b,88,8390876207988897135)+buf_set_u64(b,96,752998559332394323)+buf_set_u64(b,104,6013560523749943636)+buf_set_u64(b,112,3548101368280543092)+buf_set_u64(b,120,6008757895071167285)+buf_set_u64(b,128,8319607827630023028)+buf_set_u64(b,136,7507340502752243570)+tr_sb(b,144,97)+tr_sb(b,145,112)+tr_sb(b,146,114)+tr_sb(b,147,111)+tr_sb(b,148,120)+tr_sb(b,149,121)+tr_sb(b,150,10))*0+151;
/// Write selftest fail case 3 label into buffer.
effect(mmap) fn tr_p_bd3(b:int) -> int = (buf_set_u64(b,0,7308901554754451796)+buf_set_u64(b,8,7883925026568628339)+buf_set_u64(b,16,8241996694849679205)+buf_set_u64(b,24,7380952551688328052)+tr_sb(b,32,105)+tr_sb(b,33,110)+tr_sb(b,34,105)+tr_sb(b,35,116)+tr_sb(b,36,121)+tr_sb(b,37,10))*0+38;
/// Write selftest pass case 3 label into buffer.
effect(mmap) fn tr_p_ok3(b:int) -> int = (buf_set_u64(b,0,7308901554754451796)+buf_set_u64(b,8,7883925026568628339)+buf_set_u64(b,16,8241996694849679205)+buf_set_u64(b,24,3472892402386424692)+tr_sb(b,32,115)+tr_sb(b,33,10))*0+34;
/// Write audit report header line into buffer.
effect(mmap) fn tr_p_hdr(b:int) -> int = (buf_set_u64(b,0,5639994700347950418)+buf_set_u64(b,8,6073460705445496131)+buf_set_u64(b,16,8317134136820462624)+tr_sb(b,24,61))*0+25;
/// Write tunnel gap counter label into buffer.
effect(mmap) fn tr_p_tg(b:int) -> int = (buf_set_u64(b,0,6875982256061903904)+tr_sb(b,8,103)+tr_sb(b,9,97)+tr_sb(b,10,112)+tr_sb(b,11,115)+tr_sb(b,12,61))*0+13;
/// Write tunnel match counter label into buffer.
effect(mmap) fn tr_p_tm(b:int) -> int = (buf_set_u64(b,0,4428008638588220448))*0+8;
/// Write oneshot gap counter label into buffer.
effect(mmap) fn tr_p_og(b:int) -> int = (buf_set_u64(b,0,8390039475646787360)+tr_sb(b,8,95)+tr_sb(b,9,103)+tr_sb(b,10,97)+tr_sb(b,11,112)+tr_sb(b,12,115)+tr_sb(b,13,61))*0+14;
/// Write total units counter label into buffer.
effect(mmap) fn tr_p_tot(b:int) -> int = (buf_set_u64(b,0,7448791474515178528)+tr_sb(b,8,97)+tr_sb(b,9,112)+tr_sb(b,10,115)+tr_sb(b,11,61))*0+12;
/// Write audit status summary label into buffer.
effect(mmap) fn tr_p_st(b:int) -> int = (buf_set_u64(b,0,8315180270263563040)+buf_set_u64(b,8,8391085952108805492)+tr_sb(b,16,97)+tr_sb(b,17,116)+tr_sb(b,18,117)+tr_sb(b,19,115)+tr_sb(b,20,61))*0+21;
/// Legacy unused status label writer retained for parity.
effect(mmap) fn tr_p_st_old_unused(b:int) -> int = (buf_set_u64(b,0,8315180270263563040)+buf_set_u64(b,8,8391085939223706996)+tr_sb(b,16,97)+tr_sb(b,17,116)+tr_sb(b,18,117)+tr_sb(b,19,115)+tr_sb(b,20,61))*0+21;
/// Write "OK" result token into buffer.
effect(mmap) fn tr_p_ok(b:int) -> int = (tr_sb(b,0,80)+tr_sb(b,1,65)+tr_sb(b,2,83)+tr_sb(b,3,83)+tr_sb(b,4,10))*0+5;
/// Write "GAP" result token into buffer.
effect(mmap) fn tr_p_gp(b:int) -> int = (tr_sb(b,0,71)+tr_sb(b,1,65)+tr_sb(b,2,80)+tr_sb(b,3,83)+tr_sb(b,4,10))*0+5;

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
      let u0 = sep == 1 ? tr_sb(dst, off + added, 10) : 0 in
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
      let u1 = tr_sb(pbuf, p1, 47) in
      let p2 = tr_wr_str(pbuf, p1 + 1, np, nlen, sc) in
      let u2 = tr_sb(pbuf, p2, 0) in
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
      tr_ub(dst, n - 1) == 47 ? n : (let u = tr_sb(dst, n, 47) in n + 1 + (u & 0))
    )
  );

// "GAP [tunnel] " (13 B), "GAP [oneshot] " (14 B), " mask=" (6 B)
/// Write tunnel gap detail prefix into buffer.
effect(mmap) fn tr_p_gtun(b:int) -> int = (buf_set_u64(b,0,7959395851180196167)+tr_sb(b,8,110)+tr_sb(b,9,101)+tr_sb(b,10,108)+tr_sb(b,11,93)+tr_sb(b,12,32))*0+13;
/// Write oneshot gap detail prefix into buffer.
effect(mmap) fn tr_p_gone(b:int) -> int = (buf_set_u64(b,0,7308901682443731271)+tr_sb(b,8,115)+tr_sb(b,9,104)+tr_sb(b,10,111)+tr_sb(b,11,116)+tr_sb(b,12,93)+tr_sb(b,13,32))*0+14;
/// Write resilience bitmask label into buffer.
effect(mmap) fn tr_p_msk(b:int) -> int = (tr_sb(b,0,32)+tr_sb(b,1,109)+tr_sb(b,2,97)+tr_sb(b,3,115)+tr_sb(b,4,107)+tr_sb(b,5,61))*0+6;

/// Emit formatted resilience gap report line for unit.
effect(fs_rw, mmap) fn tr_emit_gap(out:int, pat:int, sc:int, is_one:int, name_ptr:int, name_len:int, mask:int) -> int =
  let o1 = is_one == 0 ? tr_p_gtun(out) : tr_p_gone(out) in
  let o2 = tr_wr_str(out, o1, name_ptr, name_len, sc) in
  let o3 = tr_wr_str(out, o2, pat, tr_p_msk(pat), sc) in
  let o4 = tr_wr_dec(out, o3, mask, sc) in
  let u0 = tr_sb(out, o4, 10) in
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
    let u1 = tr_sb(pbuf, p1, 47) in
    let p2 = tr_wr_str(pbuf, p1 + 1, np, nlen, sc) in
    let u2 = tr_sb(pbuf, p2, 0) in
    tr_read_append(pbuf, fbuf, acc, 32000) + ((u1 + u2) & 0)
  );

/// Load effective unit content merged with drop-in overrides.
effect(mmap, fs_ro, openat, read, close, getdents64) fn tr_load_effective(name_ptr:int, name_len:int, fbuf:int, pbuf:int, ddir:int, dbuf:int, pat:int, sc:int, bdir:int, blen:int) -> int =
  let p0 = tr_wr_str(pbuf, 0, bdir, blen, sc) in
  let p2 = tr_wr_str(pbuf, p0, name_ptr, name_len, sc) in
  let u0 = tr_sb(pbuf, p2, 0) in
  let l0 = tr_read_append(pbuf, fbuf, 0, 32000) in
  l0 == 0 ? (u0 & 0) : (
    let d1 = tr_wr_str(ddir, 0, pbuf, p2, sc) in
    let u1 = tr_sb(ddir, d1, 46) + tr_sb(ddir, d1 + 1, 100) + tr_sb(ddir, d1 + 2, 0) in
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
  tr_sb(d, n, 0) + (iterate(cl_cp_step, n, c + ((buf_set_u64(c, 0, d) + buf_set_u64(c, 8, s)) & 0), n) & 0);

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

/// Parse cleanup-logs subcommand CLI arguments.
effect(mmap, fork, execve, wait4, exit_group) fn cl_run_argv(bin:int, argv:int, envp:int, wstat:int) -> int =
  let z = buf_set_u64(wstat, 0, 0) in let pid = sys_fork() in
  pid < 0 ? (1 + (z & 0)) : (
    pid == 0 ? (
      let er = sys_execve(bin, argv, envp) in
      sys_exit(er < 0 ? 127 : 126)
    ) : (
      let wr = sys_wait4(pid, wstat, 0, 0) in
      wr < 0 ? (1 + (z & 0)) : (
        let st = buf_u64(wstat, 0) & 65535 in let sig = st & 127 in let ec = (st >> 8) & 255 in
        (sig != 0 ? 128 + sig : ec) + (z & 0)
      )
    )
  );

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
          let _j = cl_cp(ch, cd, dl, cl + 1280) + (sl == 1 ? tr_sb(ch, dl, 47) : 0) + cl_cp(ch + dl + sl, np, nl, cl + 1280) in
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
  let _def = buf_set_u64(cl + 1024, 0, 7453294859359712815) + tr_sb(cl + 1024, 8, 0) in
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
                  tr_sb(cl + 896, 16, 99) + tr_sb(cl + 896, 17, 116) + tr_sb(cl + 896, 18, 108) + tr_sb(cl + 896, 19, 0) +
                  buf_set_u64(cl + 960, 0, 7887339392106638637) + buf_set_u64(cl + 960, 8, 5129948956606427949) + tr_sb(cl + 960, 16, 0) +
                  buf_set_u64(cl + 144, 0, 0) + buf_set_u64(cl + 768, 0, cl + 896) + buf_set_u64(cl + 768, 8, cl + 960) + buf_set_u64(cl + 768, 16, 0) in
        cl_run_argv(cl + 896 + (_j0 & 0), cl + 768, cl + 144, cl + 136)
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

/// Parse CLI arguments and run tunnel resilience audit or cleanup-logs.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time, fork, execve, wait4, exit_group) fn main() -> int =
  let argc = cli_argc() in
  argc >= 2 ? (
    cl_eq_flag(cli_argv_ptr(1)) == 1 ? sys_exit(tr_do_cleanup_logs(argc)) : (
      let _e = sys_write(2, "WHAT: invalid arguments\nWHY: unexpected CLI flag\nFIX: run with no args for resilience audit, or --cleanup-logs [--dry-run] [--cleanup-logs-check-path <dir>]\n", 157) in
      sys_exit(64 + (_e & 0))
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
    let un = tr_sb(pbuf, dl - 1, 0) + ((u_d0 + u_d1) & 0) in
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
