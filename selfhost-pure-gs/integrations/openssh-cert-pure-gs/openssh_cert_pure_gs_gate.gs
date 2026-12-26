// Standalone Pure-GS Zero-Libc OpenSSH Certificate Binary Wire Format Parser &
// Security Verifier (ssh-ed25519-cert-v01@openssh.com &
// ecdsa-sha2-nistp256-cert-v01@openssh.com).
// Subsystem: selfhost-pure-gs/integrations/openssh-cert-pure-gs/openssh_cert_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion),
// strict single-use linear s:ints parameter passing (no multi-use let sK bindings),
// and zero signed i32 shifts involving bit 31.

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers & region layout
// s[0..1023]    : OpenSSH cert wire bytes (1 byte per i32 word, & 255)
// s[1024]       : error code (0=OK, 1=trunc, 2=trailing, 3=bad algo/legacy,
//                 4=bad nonce, 5=bad key, 6=bad cert_type, 7=bad key_id,
//                 8=bad principals, 9=bad validity window, 10=unknown crit opt,
//                 11=bad crit opt data, 12=bad extensions, 13=non-empty reserved,
//                 14=bad sig_key, 15=bad signature)
// s[1025]       : total length
// s[1026]       : read cursor
// s[1027]       : algo id (1=ed25519, 2=ecdsa-p256)
// s[1028]       : cert type (1=user, 2=host)
// s[1029]       : principal count
// s[1030]       : critical option count
// s[1031]       : extension count
// s[1032..1039] : current timestamp `now` as 8 BE unsigned bytes
// s[1040..1047] : scratch (1040=cmp result, 1041=ctrl flag, 1042=base,
//                 1043=limit, 1044=write cursor, 1045=count, 1046=done, 1047=ok)
// s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1397967683)
// s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn rec_zero(s:ints, id:int) -> ints = rec(s, id, r(s, 1024) == 0 ? 1 : 0);
fn rec_err(s:ints, id:int, code:int) -> ints = rec(s, id, r(s, 1024) == code ? 1 : 0);

// ---------------------------------------------------------------------------
// Overflow-free RFC 4251 uint32 BE reader (rejects bit-31 set or truncation)
// ---------------------------------------------------------------------------
fn read_u32_be(s:ints, p:int, lim:int) -> int =
  (p < 0 || p + 4 > lim) ? (0 - 1) :
  ((r(s, p) >= 128) ? (0 - 1) :
   (r(s, p) * 16777216 + r(s, p + 1) * 65536 + r(s, p + 2) * 256 + r(s, p + 3)));

// Overflow-free 8-byte unsigned BE comparison: s[p..p+7] vs s[q..q+7]
// Returns: 0 (eq), 1 (lt), 2 (gt)
fn u64_cmp_step(s:ints, i:int, q:int) -> ints =
  let res = r(s, 1040) in
  let p = r(s, 1042) + i in
  let a = r(s, p) in
  let b = r(s, q + i) in
  (res != 0) ? s :
  ((a < b) ? w(s, 1040, 1) : ((a > b) ? w(s, 1040, 2) : s));

fn cmp_u64(s:ints, p:int, q:int) -> ints =
  iterate(u64_cmp_step, 8, w(w(s, 1040, 0), 1042, p), q);

// Control byte check: reject < 0x20 or == 0x7F
fn is_ctrl(c:int) -> int = (c < 32 || c == 127) ? 1 : 0;

fn ctrl_scan_step(s:ints, i:int, base:int) -> ints =
  (r(s, 1041) == 1) ? s :
  ((is_ctrl(r(s, base + i)) == 1) ? w(s, 1041, 1) : s);

fn scan_ctrl(s:ints, base:int, n:int) -> ints =
  iterate(ctrl_scan_step, n, w(s, 1041, 0), base);

// source-address allowed char check: [0-9a-fA-F.:/,]
fn is_src_addr_char(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102) ||
   c == 46 || c == 58 || c == 47 || c == 44) ? 1 : 0;

fn src_addr_scan_step(s:ints, i:int, base:int) -> ints =
  (r(s, 1041) == 1) ? s :
  ((is_src_addr_char(r(s, base + i)) == 0) ? w(s, 1041, 1) : s);

fn scan_src_addr(s:ints, base:int, n:int) -> ints =
  iterate(src_addr_scan_step, n, w(s, 1041, 0), base);

// Exact byte-sequence match helpers (no string literals needed)
fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, p) == a && r(s, p + 1) == b && r(s, p + 2) == c && r(s, p + 3) == d) ? 1 : 0;

// "ssh-ed25519-cert-v01@openssh.com" (32 bytes)
fn is_algo_ed25519(s:ints, p:int, n:int) -> int =
  (n != 32) ? 0 :
  ((eq4(s, p, 115, 115, 104, 45) == 1 &&
    eq4(s, p + 4, 101, 100, 50, 53) == 1 &&
    eq4(s, p + 8, 53, 49, 57, 45) == 1 &&
    eq4(s, p + 12, 99, 101, 114, 116) == 1 &&
    eq4(s, p + 16, 45, 118, 48, 49) == 1 &&
    eq4(s, p + 20, 64, 111, 112, 101) == 1 &&
    eq4(s, p + 24, 110, 115, 115, 104) == 1 &&
    eq4(s, p + 28, 46, 99, 111, 109) == 1) ? 1 : 0);

// "ecdsa-sha2-nistp256-cert-v01@openssh.com" (40 bytes)
fn is_algo_ecdsa256(s:ints, p:int, n:int) -> int =
  (n != 40) ? 0 :
  ((eq4(s, p, 101, 99, 100, 115) == 1 &&
    eq4(s, p + 4, 97, 45, 115, 104) == 1 &&
    eq4(s, p + 8, 97, 50, 45, 110) == 1 &&
    eq4(s, p + 12, 105, 115, 116, 112) == 1 &&
    eq4(s, p + 16, 50, 53, 54, 45) == 1 &&
    eq4(s, p + 20, 99, 101, 114, 116) == 1 &&
    eq4(s, p + 24, 45, 118, 48, 49) == 1 &&
    eq4(s, p + 28, 64, 111, 112, 101) == 1 &&
    eq4(s, p + 32, 110, 115, 115, 104) == 1 &&
    eq4(s, p + 36, 46, 99, 111, 109) == 1) ? 1 : 0);

// "nistp256" (8 bytes)
fn is_nistp256(s:ints, p:int, n:int) -> int =
  (n == 8 && eq4(s, p, 110, 105, 115, 116) == 1 && eq4(s, p + 4, 112, 50, 53, 54) == 1) ? 1 : 0;

// "force-command" (13 bytes)
fn is_force_cmd(s:ints, p:int, n:int) -> int =
  (n == 13 &&
   eq4(s, p, 102, 111, 114, 99) == 1 &&
   eq4(s, p + 4, 101, 45, 99, 111) == 1 &&
   eq4(s, p + 8, 109, 109, 97, 110) == 1 &&
   r(s, p + 12) == 100) ? 1 : 0;

// "source-address" (14 bytes)
fn is_src_addr_opt(s:ints, p:int, n:int) -> int =
  (n == 14 &&
   eq4(s, p, 115, 111, 117, 114) == 1 &&
   eq4(s, p + 4, 99, 101, 45, 97) == 1 &&
   eq4(s, p + 8, 100, 100, 114, 101) == 1 &&
   r(s, p + 12) == 115 && r(s, p + 13) == 115) ? 1 : 0;

// ---------------------------------------------------------------------------
// OpenSSH Certificate Wire Format Parser & Security Verifier
// ---------------------------------------------------------------------------
fn parse_sig_and_end(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  let sl = read_u32_be(s, p, lim) in
  (sl < 0 || p + 4 + sl > lim) ? w(s, 1024, 1) :
  ((sl == 0 || sl > 256) ? w(s, 1024, 15) :
   ((p + 4 + sl != lim) ? w(s, 1024, 2) : w(s, 1026, p + 4 + sl)));

fn parse_sig_key(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  let skl = read_u32_be(s, p, lim) in
  (skl < 0 || p + 4 + skl > lim) ? w(s, 1024, 1) :
  ((skl == 0 || skl > 256) ? w(s, 1024, 14) :
   parse_sig_and_end(w(s, 1026, p + 4 + skl), lim));

fn parse_reserved(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  let rl = read_u32_be(s, p, lim) in
  (rl < 0 || p + 4 + rl > lim) ? w(s, 1024, 1) :
  ((rl != 0) ? w(s, 1024, 13) :
   parse_sig_key(w(s, 1026, p + 4), lim));

fn ext_item_after(s:ints, p:int, nl:int, slim:int) -> ints =
  let p2 = p + 4 + nl in
  let dl = read_u32_be(s, p2, slim) in
  (r(s, 1041) == 1 || dl < 0 || p2 + 4 + dl > slim) ? w(s, 1024, 12) :
  w(w(s, 1026, p2 + 4 + dl), 1031, r(s, 1031) + 1);

fn ext_item_body(s:ints, p:int, slim:int) -> ints =
  let nl = read_u32_be(s, p, slim) in
  (nl <= 0 || nl > 64 || p + 4 + nl > slim) ? w(s, 1024, 12) :
  ext_item_after(scan_ctrl(s, p + 4, nl), p, nl, slim);

fn ext_item_step(s:ints, i:int, slim:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1046) == 1) ? s :
  let p = r(s, 1026) in
  (p == slim) ? w(s, 1046, 1) : ext_item_body(s, p, slim);

fn parse_ext_finish(s:ints, slim:int, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1026) != slim) ? w(s, 1024, 12) :
   parse_reserved(w(s, 1026, slim), lim));

fn parse_ext_go(s:ints, start:int, slim:int, lim:int) -> ints =
  parse_ext_finish(
    iterate(ext_item_step, 17, w(w(w(s, 1026, start), 1031, 0), 1046, 0), slim),
    slim, lim);

fn parse_extensions(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  let el = read_u32_be(s, p, lim) in
  (el < 0 || p + 4 + el > lim) ? w(s, 1024, 1) :
  parse_ext_go(s, p + 4, p + 4 + el, lim);

fn validate_fc_after(s:ints, next_p:int) -> ints =
  (r(s, 1041) == 1) ? w(s, 1024, 11) : w(w(s, 1026, next_p), 1030, r(s, 1030) + 1);

fn validate_sa_after(s:ints, next_p:int) -> ints =
  (r(s, 1041) == 1) ? w(s, 1024, 11) : w(w(s, 1026, next_p), 1030, r(s, 1030) + 1);

fn validate_crit_data(s:ints, name_p:int, name_l:int, dp:int, dl:int, next_p:int) -> ints =
  (is_force_cmd(s, name_p, name_l) == 1) ? (
    let il = read_u32_be(s, dp, dp + dl) in
    (il < 0 || 4 + il != dl || il == 0 || il > 128) ? w(s, 1024, 11) :
    validate_fc_after(scan_ctrl(s, dp + 4, il), next_p)
  ) : (
    (is_src_addr_opt(s, name_p, name_l) == 1) ? (
      let il = read_u32_be(s, dp, dp + dl) in
      (il < 0 || 4 + il != dl || il == 0 || il > 64) ? w(s, 1024, 11) :
      validate_sa_after(scan_src_addr(s, dp + 4, il), next_p)
    ) : w(s, 1024, 10) // fail-closed on unknown critical option
  );

fn crit_item_body(s:ints, p:int, slim:int) -> ints =
  let nl = read_u32_be(s, p, slim) in
  (nl < 0 || p + 4 + nl > slim) ? w(s, 1024, 11) :
  let p2 = p + 4 + nl in
  let dl = read_u32_be(s, p2, slim) in
  (dl < 0 || p2 + 4 + dl > slim) ? w(s, 1024, 11) :
  validate_crit_data(s, p + 4, nl, p2 + 4, dl, p2 + 4 + dl);

fn crit_item_step(s:ints, i:int, slim:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1046) == 1) ? s :
  let p = r(s, 1026) in
  (p == slim) ? w(s, 1046, 1) : crit_item_body(s, p, slim);

fn parse_crit_finish(s:ints, slim:int, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1026) != slim) ? w(s, 1024, 11) :
   parse_extensions(w(s, 1026, slim), lim));

fn parse_crit_go(s:ints, start:int, slim:int, lim:int) -> ints =
  parse_crit_finish(
    iterate(crit_item_step, 9, w(w(w(s, 1026, start), 1030, 0), 1046, 0), slim),
    slim, lim);

fn parse_crit_opts(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  let cl = read_u32_be(s, p, lim) in
  (cl < 0 || p + 4 + cl > lim) ? w(s, 1024, 1) :
  parse_crit_go(s, p + 4, p + 4 + cl, lim);

fn val_c3(s:ints, p:int, lim:int) -> ints =
  (r(s, 1040) != 1) ? w(s, 1024, 9) : parse_crit_opts(w(s, 1026, p + 16), lim);

fn val_c2(s:ints, p:int, lim:int) -> ints =
  (r(s, 1040) == 2) ? w(s, 1024, 9) : val_c3(cmp_u64(s, 1032, p + 8), p, lim);

fn val_c1(s:ints, p:int, lim:int) -> ints =
  (r(s, 1040) != 1) ? w(s, 1024, 9) : val_c2(cmp_u64(s, p, 1032), p, lim);

fn parse_validity(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  (p + 16 > lim) ? w(s, 1024, 1) :
  // valid_after < valid_before, valid_after <= now, now < valid_before
  val_c1(cmp_u64(s, p, p + 8), p, lim);

fn prin_item_after(s:ints, p:int, pl:int) -> ints =
  (r(s, 1041) == 1 || r(s, 1029) >= 16) ? w(s, 1024, 8) :
  w(w(s, 1026, p + 4 + pl), 1029, r(s, 1029) + 1);

fn prin_item_body(s:ints, p:int, slim:int) -> ints =
  let pl = read_u32_be(s, p, slim) in
  (pl <= 0 || pl > 64 || p + 4 + pl > slim) ? w(s, 1024, 8) :
  prin_item_after(scan_ctrl(s, p + 4, pl), p, pl);

fn prin_item_step(s:ints, i:int, slim:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1046) == 1) ? s :
  let p = r(s, 1026) in
  (p == slim) ? w(s, 1046, 1) : prin_item_body(s, p, slim);

fn parse_prin_finish(s:ints, slim:int, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1026) != slim || r(s, 1029) == 0 || r(s, 1029) > 16) ? w(s, 1024, 8) :
   parse_validity(w(s, 1026, slim), lim));

fn parse_prin_go(s:ints, start:int, slim:int, lim:int) -> ints =
  parse_prin_finish(
    iterate(prin_item_step, 17, w(w(w(s, 1026, start), 1029, 0), 1046, 0), slim),
    slim, lim);

fn parse_principals(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  let pl = read_u32_be(s, p, lim) in
  (pl < 0 || p + 4 + pl > lim) ? w(s, 1024, 1) :
  parse_prin_go(s, p + 4, p + 4 + pl, lim);

fn parse_key_id_after(s:ints, next_p:int, lim:int) -> ints =
  (r(s, 1041) == 1) ? w(s, 1024, 7) : parse_principals(w(s, 1026, next_p), lim);

fn parse_key_id(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  let kl = read_u32_be(s, p, lim) in
  (kl < 0 || p + 4 + kl > lim) ? w(s, 1024, 1) :
  ((kl > 128) ? w(s, 1024, 7) :
   parse_key_id_after(scan_ctrl(s, p + 4, kl), p + 4 + kl, lim));

fn parse_serial_and_type(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  (p + 12 > lim) ? w(s, 1024, 1) :
  let ct = read_u32_be(s, p + 8, lim) in
  ((ct != 1 && ct != 2) ? w(s, 1024, 6) :
   parse_key_id(w(w(s, 1028, ct), 1026, p + 12), lim));

fn parse_ecdsa_q(s:ints, lim:int) -> ints =
  let p = r(s, 1026) in
  let ql = read_u32_be(s, p, lim) in
  (ql < 0 || p + 4 + ql > lim) ? w(s, 1024, 1) :
  ((ql != 65 || r(s, p + 4) != 4) ? w(s, 1024, 5) :
   parse_serial_and_type(w(s, 1026, p + 4 + ql), lim));

fn parse_pubkey(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  let algo = r(s, 1027) in
  (algo == 1) ? (
    let kl = read_u32_be(s, p, lim) in
    (kl < 0 || p + 4 + kl > lim) ? w(s, 1024, 1) :
    ((kl != 32) ? w(s, 1024, 5) :
     parse_serial_and_type(w(s, 1026, p + 4 + kl), lim))
  ) : (
    let cl = read_u32_be(s, p, lim) in
    (cl < 0 || p + 4 + cl > lim) ? w(s, 1024, 1) :
    ((is_nistp256(s, p + 4, cl) == 0) ? w(s, 1024, 5) :
     parse_ecdsa_q(w(s, 1026, p + 4 + cl), lim))
  );

fn parse_nonce(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let p = r(s, 1026) in
  let nl = read_u32_be(s, p, lim) in
  (nl < 0 || p + 4 + nl > lim) ? w(s, 1024, 1) :
  ((nl < 16 || nl > 64) ? w(s, 1024, 4) :
   parse_pubkey(w(s, 1026, p + 4 + nl), lim));

fn verify_cert_inner(s:ints, len:int) -> ints =
  (len < 4 || len > 1024) ? w(s, 1024, 1) :
  let al = read_u32_be(s, 0, len) in
  (al < 0 || 4 + al > len) ? w(s, 1024, 1) :
  ((is_algo_ed25519(s, 4, al) == 1) ? parse_nonce(w(w(s, 1027, 1), 1026, 4 + al), len) :
   ((is_algo_ecdsa256(s, 4, al) == 1) ? parse_nonce(w(w(s, 1027, 2), 1026, 4 + al), len) :
    w(s, 1024, 3)));

fn verify_cert(s:ints) -> ints =
  verify_cert_inner(w(s, 1024, 0), r(s, 1044));

// ---------------------------------------------------------------------------
// Fixture builder helpers (append cursor at s[1044])
// ---------------------------------------------------------------------------
fn set_now(s:ints, b4:int, b5:int, b6:int, b7:int) -> ints =
  w(w(w(w(w(w(w(w(s, 1032, 0), 1033, 0), 1034, 0), 1035, 0), 1036, b4), 1037, b5), 1038, b6), 1039, b7);

fn reset_buf(s:ints) -> ints =
  set_now(w(w(zero_range(s, 0, 512), 1044, 0), 1024, 0), 100, 0, 0, 100);

fn wb(s:ints, b:int) -> ints =
  let p = r(s, 1044) in
  w(w(s, p, b & 255), 1044, p + 1);

fn wb4(s:ints, a:int, b:int, c:int, d:int) -> ints =
  wb(wb(wb(wb(s, a), b), c), d);

fn wfill_step(s:ints, i:int, val:int) -> ints = wb(s, val);
fn wfill(s:ints, n:int, val:int) -> ints = iterate(wfill_step, n, s, val);

fn wu32(s:ints, v:int) -> ints =
  wb4(s, (v / 16777216) & 255, (v / 65536) & 255, (v / 256) & 255, v & 255);

fn wu64_lo(s:ints, b4:int, b5:int, b6:int, b7:int) -> ints =
  wb4(wb4(s, 0, 0, 0, 0), b4, b5, b6, b7);

fn w_ed_algo(s:ints) -> ints =
  wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wu32(s, 32),
    115, 115, 104, 45), 101, 100, 50, 53), 53, 49, 57, 45), 99, 101, 114, 116),
    45, 118, 48, 49), 64, 111, 112, 101), 110, 115, 115, 104), 46, 99, 111, 109);

fn w_ec_algo(s:ints) -> ints =
  wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wu32(s, 40),
    101, 99, 100, 115), 97, 45, 115, 104), 97, 50, 45, 110), 105, 115, 116, 112),
    50, 53, 54, 45), 99, 101, 114, 116), 45, 118, 48, 49), 64, 111, 112, 101),
    110, 115, 115, 104), 46, 99, 111, 109);

fn w_ed_key(s:ints, klen:int) -> ints = wfill(wu32(s, klen), klen, 65);
fn w_ec_key(s:ints, prefix:int) -> ints =
  wfill(wb(wu32(wb4(wb4(wu32(s, 8), 110, 105, 115, 116), 112, 50, 53, 54), 65), prefix), 64, 66);

fn w_prin_one(s:ints) -> ints = wu32(wb4(wu32(s, 8), 0, 0, 0, 4), 114) ;
fn w_prin_alice(s:ints) -> ints = wb4(wb4(wb(wu32(s, 9), 0), 0, 0, 5, 97), 108, 105, 99, 101);
fn w_prin_alice_fixed(s:ints) -> ints =
  wb4(wb(wb4(wu32(s, 9), 0, 0, 0, 5), 97), 108, 105, 99, 101);
fn w_prin_n_step(s:ints, i:int, dummy:int) -> ints = wb4(wu32(s, 4), 117, 115, 114, 48 + (i % 10));
fn w_prin_n(s:ints, n:int) -> ints = iterate(w_prin_n_step, n, wu32(s, n * 8), 0);

fn w_key_id_ok(s:ints) -> ints = wb4(wu32(s, 4), 105, 100, 48, 49);
fn w_val_ok(s:ints) -> ints = wu64_lo(wu64_lo(s, 100, 0, 0, 10), 100, 0, 0, 200);
fn w_empty(s:ints) -> ints = wu32(s, 0);
fn w_sig_ok(s:ints) -> ints = wfill(wu32(s, 8), 8, 83);
fn w_sigk_ok(s:ints) -> ints = wfill(wu32(s, 8), 8, 75);
fn w_tail_ok(s:ints) -> ints = w_sig_ok(w_sigk_ok(w_empty(w_empty(w_empty(s)))));

// Helper: force-command="id" (name 13B + data(4+2=6B) => total item 4+13+4+6 = 27B)
fn w_fc_item(s:ints) -> ints =
  wb(wb(wu32(wu32(wb(wb4(wb4(wb4(wu32(s, 13),
    102, 111, 114, 99), 101, 45, 99, 111), 109, 109, 97, 110), 100), 6), 2), 105), 100);

// Helper: source-address="10.0.0.1/32" (name 14B + data(4+11=15B) => total item 4+14+4+15 = 37B)
fn w_sa_item(s:ints) -> ints =
  wb4(wb4(wb(wb(wb(wu32(wu32(wb(wb(wb4(wb4(wb4(wu32(s, 14),
    115, 111, 117, 114), 99, 101, 45, 97), 100, 100, 114, 101), 115), 115), 15), 11),
    49), 48), 46), 48, 46, 48, 46), 49, 47, 51, 50);

// Build standard Ed25519 prefix up to cert_type
fn w_ed_prefix(s:ints, nlen:int, klen:int, ct:int) -> ints =
  wu32(wu64_lo(w_ed_key(wfill(wu32(w_ed_algo(reset_buf(s)), nlen), nlen, 78), klen), 0, 0, 0, 1), ct);

// Build standard valid Ed25519 tail after key_id/principals/validity
fn w_std_tail(s:ints) -> ints = w_tail_ok(s);

// Build full valid Ed25519 cert with custom cert_type
fn w_valid_ed(s:ints, ct:int) -> ints =
  w_std_tail(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, ct)))));

// Build full valid ECDSA-P256 cert with custom cert_type & Q prefix
fn w_valid_ec(s:ints, ct:int, qpref:int) -> ints =
  w_std_tail(w_val_ok(w_prin_alice_fixed(w_key_id_ok(
    wu32(wu64_lo(w_ec_key(wfill(wu32(w_ec_algo(reset_buf(s)), 16), 16, 78), qpref), 0, 0, 0, 1), ct)))));

// ---------------------------------------------------------------------------
// 42 Checks
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = rec_zero(verify_cert(w_valid_ed(s, 1)), 1);
fn t02(s:ints) -> ints = rec_zero(verify_cert(w_valid_ed(s, 2)), 2);
fn t03(s:ints) -> ints = rec_zero(verify_cert(w_valid_ec(s, 1, 4)), 3);
fn t04(s:ints) -> ints = rec_zero(verify_cert(w_valid_ec(s, 2, 4)), 4);
fn t05(s:ints) -> ints = rec_zero(verify_cert(w_sig_ok(w_sigk_ok(w_empty(w_empty(w_fc_item(wu32(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))), 27))))))), 5);
fn t06(s:ints) -> ints = rec_zero(verify_cert(w_sig_ok(w_sigk_ok(w_empty(w_empty(w_sa_item(wu32(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))), 37))))))), 6);
fn t07(s:ints) -> ints = rec_zero(verify_cert(w_std_tail(w_val_ok(w_prin_n(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)), 2)))), 7);
fn t08(s:ints) -> ints = rec_zero(verify_cert(w_std_tail(w_val_ok(w_prin_n(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)), 16)))), 8);
fn t09(s:ints) -> ints = rec_zero(verify_cert(w_sig_ok(w_sigk_ok(w_empty(wb4(wb4(wu32(wu32(w_empty(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1))))), 12), 4), 101, 120, 116, 49), 0, 0, 0, 0))))), 9);
fn t10(s:ints) -> ints = rec_zero(verify_cert(w_sig_ok(w_sigk_ok(w_empty(w_empty(w_sa_item(w_fc_item(wu32(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))), 64)))))))), 10);

// 11..14 algo downgrade & truncation
fn t11(s:ints) -> ints = rec_err(verify_cert(wfill(wu32(reset_buf(s), 28), 28, 114)), 11, 3); // legacy ssh-rsa-cert-v01 placeholder
fn t12(s:ints) -> ints = rec_err(verify_cert(wfill(wu32(reset_buf(s), 28), 28, 100)), 12, 3); // legacy ssh-dss-cert-v01 placeholder
fn t13(s:ints) -> ints = rec_err(verify_cert(wb4(wu32(reset_buf(s), 4), 97, 98, 99, 100)), 13, 3); // unknown algo
fn t14(s:ints) -> ints = rec_err(verify_cert(wb4(wu32(reset_buf(s), 32), 115, 115, 104, 45)), 14, 1); // truncated algo

// 15..17 nonce bounds
fn t15(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 15, 32, 1)))))), 15, 4);
fn t16(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 0, 32, 1)))))), 16, 4);
fn t17(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 65, 32, 1)))))), 17, 4);

// 18..20 key material
fn t18(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 31, 1)))))), 18, 5);
fn t19(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(w_prin_alice_fixed(w_key_id_ok(wu32(wu64_lo(wfill(wb4(wb4(wu32(wfill(wu32(w_ec_algo(reset_buf(s)), 16), 16, 78), 8), 110, 105, 115, 116), 112, 50, 53, 55), 69, 4), 0, 0, 0, 1), 1)))))), 19, 5);
fn t20(s:ints) -> ints = rec_err(verify_cert(w_valid_ec(s, 1, 3)), 20, 5);

// 21..22 cert_type bounds
fn t21(s:ints) -> ints = rec_err(verify_cert(w_valid_ed(s, 0)), 21, 6);
fn t22(s:ints) -> ints = rec_err(verify_cert(w_valid_ed(s, 3)), 22, 6);

// 23..24 key_id control bytes
fn t23(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(w_prin_alice_fixed(wb4(wu32(w_ed_prefix(s, 16, 32, 1), 4), 105, 10, 48, 49))))), 23, 7);
fn t24(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(w_prin_alice_fixed(wb4(wu32(w_ed_prefix(s, 16, 32, 1), 4), 105, 127, 48, 49))))), 24, 7);

// 25..28 valid_principals guards
fn t25(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(w_empty(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))))), 25, 8);
fn t26(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(w_prin_n(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)), 17)))), 26, 8);
fn t27(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(w_empty(wu32(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)), 4))))), 27, 8);
fn t28(s:ints) -> ints = rec_err(verify_cert(w_std_tail(w_val_ok(wb4(wu32(wu32(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)), 8), 4), 97, 13, 98, 99)))), 28, 8);

// 29..31 validity window
fn t29(s:ints) -> ints = rec_err(verify_cert(w_std_tail(wu64_lo(wu64_lo(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1))), 100, 0, 0, 101), 100, 0, 0, 200))), 29, 9);
fn t30(s:ints) -> ints = rec_err(verify_cert(w_std_tail(wu64_lo(wu64_lo(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1))), 100, 0, 0, 10), 100, 0, 0, 100))), 30, 9);
fn t31(s:ints) -> ints = rec_err(verify_cert(w_std_tail(wu64_lo(wu64_lo(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1))), 100, 0, 0, 150), 100, 0, 0, 120))), 31, 9);

// 32..36 critical options fail-closed & data bounds
fn t32(s:ints) -> ints = rec_err(verify_cert(w_sig_ok(w_sigk_ok(w_empty(w_empty(w_empty(wb4(wu32(wu32(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))), 12), 4), 120, 121, 122, 49))))))), 32, 10);
fn t33(s:ints) -> ints = rec_err(verify_cert(w_sig_ok(w_sigk_ok(w_empty(w_empty(wb(wb(wu32(wu32(wb(wb4(wb4(wb4(wu32(wu32(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))), 27), 13), 102, 111, 114, 99), 101, 45, 99, 111), 109, 109, 97, 110), 100), 6), 2), 105), 10)))))), 33, 11);
fn t34(s:ints) -> ints = rec_err(verify_cert(w_sig_ok(w_sigk_ok(w_empty(w_empty(wb4(wb4(wb(wb(wb(wu32(wu32(wb(wb(wb4(wb4(wb4(wu32(wu32(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))), 37), 14), 115, 111, 117, 114), 99, 101, 45, 97), 100, 100, 114, 101), 115), 115), 15), 11), 49), 48), 59), 48, 46, 48, 46), 49, 47, 51, 50)))))), 34, 11);
fn t35(s:ints) -> ints = rec_err(verify_cert(w_sig_ok(w_sigk_ok(w_empty(w_empty(wu32(wu32(wb(wb4(wb4(wb4(wu32(wu32(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))), 25), 13), 102, 111, 114, 99), 101, 45, 99, 111), 109, 109, 97, 110), 100), 4), 0)))))), 35, 11);
fn t36(s:ints) -> ints = rec_err(verify_cert(w_sig_ok(w_sigk_ok(w_empty(w_empty(wu32(wu32(wb(wb(wb4(wb4(wb4(wu32(wu32(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))), 26), 14), 115, 111, 117, 114), 99, 101, 45, 97), 100, 100, 114, 101), 115), 115), 4), 0)))))), 36, 11);

// 37..38 extensions guards
fn t37(s:ints) -> ints = rec_err(verify_cert(w_sig_ok(w_sigk_ok(w_empty(wb4(wu32(wu32(w_empty(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1))))), 8), 6), 101, 120, 116, 49))))), 37, 12);
fn t38(s:ints) -> ints = rec_err(verify_cert(w_sig_ok(w_sigk_ok(w_empty(wb4(wb4(wu32(wu32(w_empty(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1))))), 12), 4), 101, 9, 116, 49), 0, 0, 0, 0))))), 38, 12);

// 39..42 reserved, sig_key, signature, trailing byte
fn t39(s:ints) -> ints = rec_err(verify_cert(w_sig_ok(w_sigk_ok(wb(wu32(w_empty(w_empty(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))))), 1), 1)))), 39, 13);
fn t40(s:ints) -> ints = rec_err(verify_cert(w_sig_ok(w_empty(w_empty(w_empty(w_empty(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))))))))), 40, 14);
fn t41(s:ints) -> ints = rec_err(verify_cert(w_empty(w_sigk_ok(w_empty(w_empty(w_empty(w_val_ok(w_prin_alice_fixed(w_key_id_ok(w_ed_prefix(s, 16, 32, 1)))))))))), 41, 15);
fn t42(s:ints) -> ints = rec_err(verify_cert(wb(w_valid_ed(s, 1), 0)), 42, 2);

fn run_p1(s:ints) -> ints = t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))));
fn run_p2(s:ints) -> ints = t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s))))))))))))));
fn run_p3(s:ints) -> ints = t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(s))))))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1397967683);

fn main(s:ints) -> ints =
  finalize(run_p3(run_p2(run_p1(zero_range(s, 7936, 50)))));
