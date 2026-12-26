// RFC 7296 IKEv2 SA, Header, Payload Chain & Security Policy Guard
// Standalone deterministic Pure-GS zero-libc security verifier gate (42 checks).
// Scoped strictly to selfhost-pure-gs/integrations/ikev2-sa-pure-gs/ (does NOT duplicate ipsec-esp-pure-gs/).
// Strict single-use linear s:ints, zero recursion, zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input IKEv2 packet bytes
//   s[1024..1047] : parser state & outputs (1024=err, 1025=off, 1026=cur_type, 1027=cnt, 1028=done, 1029=tlen)
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, chain_ok, abi_ver=2, magic=0x494B4532)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (no signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;
fn u16be(s:ints, i:int) -> int = u8(s, i) * 256 + u8(s, i + 1);

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, v:int) -> ints =
  w(w(s, i, (v / 256) & 255), i + 1, v & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wb8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wb4(wb4(s, i, a, b, c, d), i + 4, e, f, g, h);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn ru32_nz(s:ints, off:int) -> int =
  (u8(s, off) != 0 || u8(s, off + 1) != 0 || u8(s, off + 2) != 0 || u8(s, off + 3) != 0) ? 1 : 0;

// Safe u32 read capped for length checks (avoids signed i32 overflow on high bytes).
fn ru32_len(s:ints, off:int) -> int =
  (u8(s, off) != 0 || u8(s, off + 1) != 0) ? 65537 : (u8(s, off + 2) * 256 + u8(s, off + 3));

// ---------------------------------------------------------------------------
// IKEv2 header & payload policy predicates (RFC 7296 / RFC 7383)
// ---------------------------------------------------------------------------
fn is_valid_exchange(ex:int) -> int =
  (ex == 34 || ex == 35 || ex == 36 || ex == 37) ? 1 : 0;

fn is_known_payload(pt:int) -> int =
  ((pt >= 33 && pt <= 48) || pt == 53) ? 1 : 0;

fn is_allowed_dh_group(grp:int) -> int =
  (grp == 14 || grp == 19 || grp == 20 || grp == 31) ? 1 : 0;

fn validate_sa_body(s:ints, off:int, plen:int) -> int =
  let body = plen - 4 in
  let last_sub = u8(s, off + 4) in
  let resv = u8(s, off + 5) in
  let prop_len = u16be(s, off + 6) in
  body < 8 ? 11 :
  (last_sub != 0 && last_sub != 2) ? 11 :
  resv != 0 ? 11 :
  (prop_len < 8 || prop_len > body) ? 11 : 0;

fn validate_ke_body(s:ints, off:int, plen:int) -> int =
  let body = plen - 4 in
  let grp = u16be(s, off + 4) in
  let resv = u16be(s, off + 6) in
  body < 4 ? 12 :
  resv != 0 ? 12 :
  is_allowed_dh_group(grp) == 0 ? 12 : 0;

fn validate_nonce_len(body:int) -> int =
  (body < 16 || body > 256) ? 13 : 0;

fn validate_cookie_check(proto:int, spi_sz:int, c_len:int) -> int =
  (proto != 0 || spi_sz != 0 || c_len < 1 || c_len > 64) ? 14 : 0;

fn validate_notify_body(s:ints, off:int, plen:int) -> int =
  let body = plen - 4 in
  let proto = u8(s, off + 4) in
  let spi_sz = u8(s, off + 5) in
  let ntype = u16be(s, off + 6) in
  let c_len = body - 4 - spi_sz in
  body < 4 ? 14 :
  (4 + spi_sz) > body ? 14 :
  ntype == 16390 ? validate_cookie_check(proto, spi_sz, c_len) : 0;

fn validate_delete_body(s:ints, off:int, plen:int) -> int =
  let body = plen - 4 in
  let proto = u8(s, off + 4) in
  let spi_sz = u8(s, off + 5) in
  let nspi = u16be(s, off + 6) in
  let rem = body - 4 in
  body < 4 ? 15 :
  proto == 1 ? ((spi_sz != 0 || nspi != 0 || rem != 0) ? 15 : 0) :
  (proto == 2 || proto == 3) ? ((spi_sz != 4 || (nspi * spi_sz) != rem) ? 15 : 0) :
  15;

fn validate_cert_body(s:ints, off:int, plen:int) -> int =
  let body = plen - 4 in
  (body < 2 || u8(s, off + 4) == 0) ? 16 : 0;

fn validate_vid_body(plen:int) -> int =
  (plen - 4) < 1 ? 17 : 0;

fn validate_skf_body(s:ints, off:int, plen:int) -> int =
  let body = plen - 4 in
  let fnum = u16be(s, off + 4) in
  let ftot = u16be(s, off + 6) in
  body < 4 ? 18 :
  (fnum < 1 || ftot < 1 || fnum > ftot || ftot > 32) ? 18 : 0;

fn validate_single_payload(s:ints, ptype:int, pflags:int, off:int, plen:int) -> int =
  is_known_payload(ptype) == 0 ? ((pflags & 128) != 0 ? 10 : 0) :
  ptype == 33 ? validate_sa_body(s, off, plen) :
  ptype == 34 ? validate_ke_body(s, off, plen) :
  ptype == 37 ? validate_cert_body(s, off, plen) :
  ptype == 40 ? validate_nonce_len(plen - 4) :
  ptype == 41 ? validate_notify_body(s, off, plen) :
  ptype == 42 ? validate_delete_body(s, off, plen) :
  ptype == 43 ? validate_vid_body(plen) :
  ptype == 53 ? validate_skf_body(s, off, plen) :
  0;

fn validate_header(s:ints, total_len:int) -> int =
  (total_len < 28 || total_len > 65536) ? 1 :
  (ru32_nz(s, 0) == 0 && ru32_nz(s, 4) == 0) ? 2 :
  u8(s, 17) != 32 ? 3 :
  is_valid_exchange(u8(s, 18)) == 0 ? 4 :
  (u8(s, 19) & 199) != 0 ? 5 :
  ru32_len(s, 24) != total_len ? 6 : 0;

fn __l_fail(s:ints, code:int) -> ints =
  w(w(s, 1024, code), 1028, 1);

fn step_payload(s:ints, _idx:int, _unused:int) -> ints =
  let done = r(s, 1028) in
  let off = r(s, 1025) in
  let ptype = r(s, 1026) in
  let cnt = r(s, 1027) in
  let tlen = r(s, 1029) in
  done != 0 ? s :
  ptype == 0 ? __l_fail(s, off == tlen ? 0 : 9) :
  cnt >= 16 ? __l_fail(s, 8) :
  (off + 4) > tlen ? __l_fail(s, 7) :
  let next_t = u8(s, off) in
  let pflags = u8(s, off + 1) in
  let plen = u16be(s, off + 2) in
  (plen < 4 || (off + plen) > tlen) ? __l_fail(s, 7) :
  let perr = validate_single_payload(s, ptype, pflags, off, plen) in
  perr != 0 ? __l_fail(s, perr) :
  w(w(w(s, 1025, off + plen), 1026, next_t), 1027, cnt + 1);

fn __l_run_chain(s:ints, first_p:int, total_len:int) -> ints =
  let s0 = zero_range(s, 1024, 8) in
  let s1 = w(w(w(s0, 1025, 28), 1026, first_p), 1029, total_len) in
  let sf = iterate(step_payload, 18, s1, 0) in
  r(sf, 1028) == 0 ? w(sf, 1024, 8) : sf;

fn verify_ikev2(s:ints, total_len:int) -> ints =
  let herr = validate_header(s, total_len) in
  let first_p = u8(s, 16) in
  herr != 0 ? w(zero_range(s, 1024, 8), 1024, herr) :
  __l_run_chain(s, first_p, total_len);

// ---------------------------------------------------------------------------
// Packet builder helpers
// ---------------------------------------------------------------------------
fn write_hdr(s:ints, next_p:int, ver:int, ex:int, flags:int, msg_id:int, total_len:int) -> ints =
  let s0 = zero_range(s, 0, 220) in
  let s1 = wb8(s0, 0, 1, 2, 3, 4, 5, 6, 7, 8) in
  let s2 = wb8(s1, 8, 17, 18, 19, 20, 21, 22, 23, 24) in
  let s3 = wb4(s2, 16, next_p, ver, ex, flags) in
  let s4 = wb2(wb2(s3, 20, 0), 22, msg_id) in
  wb2(wb2(s4, 24, 0), 26, total_len);

fn write_phdr(s:ints, off:int, next_p:int, pflags:int, plen:int) -> ints =
  wb2(wb1(wb1(s, off, next_p), off + 1, pflags), off + 2, plen);

fn build_sa_ke_ni(s:ints, dh_grp:int, flags:int, nonce_len:int) -> ints =
  let total = 52 + nonce_len in
  let s1 = write_hdr(s, 33, 32, 34, flags, 0, total) in
  let s2 = write_phdr(s1, 28, 34, 0, 12) in
  let s3 = wb2(wb1(wb1(s2, 32, 0), 33, 0), 34, 8) in
  let s4 = write_phdr(s3, 40, 40, 0, 8) in
  let s5 = wb2(wb2(s4, 44, dh_grp), 46, 0) in
  write_phdr(s5, 48, 0, 0, 4 + nonce_len);

fn build_notify_cookie(s:ints, proto:int, spi_sz:int, cookie_len:int) -> ints =
  let nlen = 8 + spi_sz + cookie_len in
  let s1 = write_hdr(s, 41, 32, 34, 32, 0, 28 + nlen) in
  let s2 = write_phdr(s1, 28, 0, 0, nlen) in
  wb2(wb1(wb1(s2, 32, proto), 33, spi_sz), 34, 16390);

fn build_delete(s:ints, proto:int, spi_sz:int, nspi:int) -> ints =
  let dlen = 8 + (nspi * spi_sz) in
  let s1 = write_hdr(s, 42, 32, 37, 8, 1, 28 + dlen) in
  let s2 = write_phdr(s1, 28, 0, 0, dlen) in
  wb2(wb1(wb1(s2, 32, proto), 33, spi_sz), 34, nspi);

fn build_skf(s:ints, fnum:int, ftot:int) -> ints =
  let s1 = write_hdr(s, 53, 32, 35, 8, 1, 40) in
  let s2 = write_phdr(s1, 28, 0, 0, 12) in
  wb2(wb2(s2, 32, fnum), 34, ftot);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

fn chk_val(s:ints, idx:int, got:int, want:int) -> ints =
  w(s, 7944 + idx, got == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 42 deterministic test checks (s[7944..7985])
// ---------------------------------------------------------------------------
fn run_group_a(s:ints) -> ints =
  let s0 = chk_eq(verify_ikev2(build_sa_ke_ni(s, 14, 8, 16), 68), 0, 1024, 0) in
  let s1 = chk_eq(verify_ikev2(build_sa_ke_ni(s0, 19, 8, 16), 68), 1, 1024, 0) in
  let s2 = chk_eq(verify_ikev2(build_sa_ke_ni(s1, 20, 8, 16), 68), 2, 1024, 0) in
  let s3 = chk_eq(verify_ikev2(build_sa_ke_ni(s2, 31, 8, 16), 68), 3, 1024, 0) in
  let s4 = chk_eq(verify_ikev2(build_sa_ke_ni(s3, 14, 32, 32), 84), 4, 1024, 0) in
  let s5 = chk_eq(verify_ikev2(build_notify_cookie(s4, 0, 0, 16), 52), 5, 1024, 0) in
  let c6 = write_phdr(write_hdr(s5, 46, 32, 35, 8, 1, 44), 28, 0, 0, 16) in
  let s6 = chk_eq(verify_ikev2(c6, 44), 6, 1024, 0) in
  let c7 = write_phdr(wb2(write_phdr(write_hdr(s6, 33, 32, 36, 8, 2, 60), 28, 40, 0, 12), 34, 8), 40, 0, 0, 20) in
  chk_eq(verify_ikev2(c7, 60), 7, 1024, 0);

fn run_group_b(s:ints) -> ints =
  let s8 = chk_eq(verify_ikev2(write_hdr(s, 0, 32, 37, 8, 3, 28), 28), 8, 1024, 0) in
  let s9 = chk_eq(verify_ikev2(build_delete(s8, 1, 0, 0), 36), 9, 1024, 0) in
  let s10 = chk_eq(verify_ikev2(build_delete(s9, 3, 4, 2), 44), 10, 1024, 0) in
  let s11 = chk_eq(verify_ikev2(build_delete(s10, 2, 4, 1), 40), 11, 1024, 0) in
  let c12 = write_phdr(wb1(write_phdr(write_hdr(s11, 37, 32, 34, 8, 0, 48), 28, 43, 0, 8), 32, 4), 36, 0, 0, 12) in
  let s12 = chk_eq(verify_ikev2(c12, 48), 12, 1024, 0) in
  let s13 = chk_eq(verify_ikev2(build_skf(s12, 1, 2), 40), 13, 1024, 0) in
  let s14 = chk_eq(verify_ikev2(build_skf(s13, 32, 32), 40), 14, 1024, 0) in
  let c15 = write_phdr(write_hdr(s14, 99, 32, 37, 8, 4, 36), 28, 0, 0, 8) in
  chk_eq(verify_ikev2(c15, 36), 15, 1024, 0);

fn run_group_c(s:ints) -> ints =
  let s16 = chk_eq(verify_ikev2(write_hdr(s, 0, 32, 37, 24, 5, 28), 28), 16, 1024, 0) in
  let n_ok = (validate_nonce_len(256) == 0 && validate_nonce_len(257) == 13 && validate_nonce_len(15) == 13) ? 0 : 1 in
  let s17 = chk_val(s16, 17, n_ok, 0) in
  let s18 = chk_eq(verify_ikev2(write_hdr(s17, 0, 32, 37, 8, 0, 27), 27), 18, 1024, 1) in
  let s19 = chk_eq(verify_ikev2(s18, 65537), 19, 1024, 1) in
  let c20 = wb8(write_hdr(s19, 0, 32, 37, 8, 0, 28), 0, 0, 0, 0, 0, 0, 0, 0, 0) in
  let s20 = chk_eq(verify_ikev2(c20, 28), 20, 1024, 2) in
  let s21 = chk_eq(verify_ikev2(write_hdr(s20, 0, 16, 37, 8, 0, 28), 28), 21, 1024, 3) in
  let s22 = chk_eq(verify_ikev2(write_hdr(s21, 0, 33, 37, 8, 0, 28), 28), 22, 1024, 3) in
  chk_eq(verify_ikev2(write_hdr(s22, 0, 32, 33, 8, 0, 28), 28), 23, 1024, 4);

fn run_group_d(s:ints) -> ints =
  let s24 = chk_eq(verify_ikev2(write_hdr(s, 0, 32, 38, 8, 0, 28), 28), 24, 1024, 4) in
  let s25 = chk_eq(verify_ikev2(write_hdr(s24, 0, 32, 37, 1, 0, 28), 28), 25, 1024, 5) in
  let s26 = chk_eq(verify_ikev2(write_hdr(s25, 0, 32, 37, 64, 0, 28), 28), 26, 1024, 5) in
  let s27 = chk_eq(verify_ikev2(write_hdr(s26, 0, 32, 37, 8, 0, 40), 28), 27, 1024, 6) in
  let c28 = write_phdr(write_hdr(s27, 43, 32, 37, 8, 0, 32), 28, 0, 0, 3) in
  let s28 = chk_eq(verify_ikev2(c28, 32), 28, 1024, 7) in
  let c29 = write_phdr(write_hdr(s28, 43, 32, 37, 8, 0, 36), 28, 0, 0, 20) in
  let s29 = chk_eq(verify_ikev2(c29, 36), 29, 1024, 7) in
  let c30 = write_phdr(write_hdr(s29, 43, 32, 37, 8, 0, 40), 28, 0, 0, 8) in
  let s30 = chk_eq(verify_ikev2(c30, 40), 30, 1024, 9) in
  let c31 = write_phdr(write_hdr(s30, 99, 32, 37, 8, 0, 36), 28, 0, 128, 8) in
  chk_eq(verify_ikev2(c31, 36), 31, 1024, 10);

fn run_group_e(s:ints) -> ints =
  let c32 = write_phdr(write_hdr(s, 33, 32, 34, 8, 0, 36), 28, 0, 0, 8) in
  let s32 = chk_eq(verify_ikev2(c32, 36), 32, 1024, 11) in
  let c33 = wb2(write_phdr(write_hdr(s32, 33, 32, 34, 8, 0, 40), 28, 0, 0, 12), 34, 16) in
  let s33 = chk_eq(verify_ikev2(c33, 40), 33, 1024, 11) in
  let s34 = chk_eq(verify_ikev2(build_sa_ke_ni(s33, 1, 8, 16), 68), 34, 1024, 12) in
  let s35 = chk_eq(verify_ikev2(build_sa_ke_ni(s34, 2, 8, 16), 68), 35, 1024, 12) in
  let s36 = chk_eq(verify_ikev2(build_sa_ke_ni(s35, 5, 8, 16), 68), 36, 1024, 12) in
  let c37 = wb2(build_sa_ke_ni(s36, 14, 8, 16), 46, 1) in
  let s37 = chk_eq(verify_ikev2(c37, 68), 37, 1024, 12) in
  let s38 = chk_eq(verify_ikev2(build_sa_ke_ni(s37, 14, 8, 15), 67), 38, 1024, 13) in
  let s39 = chk_eq(verify_ikev2(build_notify_cookie(s38, 0, 0, 0), 36), 39, 1024, 14) in
  let s40 = chk_eq(verify_ikev2(build_delete(s39, 3, 8, 1), 44), 40, 1024, 15) in
  chk_eq(verify_ikev2(build_skf(s40, 3, 2), 40), 41, 1024, 18);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 2), 7943, 1229669682);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_group_e(run_group_d(run_group_c(run_group_b(run_group_a(zero_range(s, 7936, 50)))))), 0));
