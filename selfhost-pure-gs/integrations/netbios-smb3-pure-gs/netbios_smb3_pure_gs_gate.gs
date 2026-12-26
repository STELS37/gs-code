// Standalone Pure-GS Zero-Libc RFC 1002 NetBIOS Direct-Host & MS-SMB2/3 Guard
// Subsystem: selfhost-pure-gs/integrations/netbios-smb3-pure-gs/netbios_smb3_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed, does not touch std/.
// Strict single-use linear s:ints discipline via __l_* CPS helpers and pure iterate(...) loops.
// Avoids signed i32 shifts involving bit 31.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn w1(s:ints, p:int, a:int) -> ints = w(s, p, a);
fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w(w(s, p, a), p + 1, b), p + 2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b), p + 2, c), p + 3, d);

// Little-endian & big-endian byte-level helpers (avoid signed i32 bit-31 shifts)
fn w_u16le(s:ints, p:int, v:int) -> ints = w2(s, p, v & 255, (v >> 8) & 255);
fn w_u24be(s:ints, p:int, v:int) -> ints = w3(s, p, (v >> 16) & 255, (v >> 8) & 255, v & 255);
fn w_u32le_low24(s:ints, p:int, v:int) -> ints =
  w4(s, p, v & 255, (v >> 8) & 255, (v >> 16) & 255, 0);

fn rd_u16le(s:ints, p:int) -> int = (r(s, p) & 255) | ((r(s, p + 1) & 255) << 8);
fn rd_u24be(s:ints, p:int) -> int =
  ((r(s, p) & 255) << 16) | ((r(s, p + 1) & 255) << 8) | (r(s, p + 2) & 255);
fn rd_u32le_low24(s:ints, p:int) -> int =
  (r(s, p) & 255) | ((r(s, p + 1) & 255) << 8) | ((r(s, p + 2) & 255) << 16);

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..511      BUF packet byte buffer
//   7000..7039  STATE:
//     7000 = err
//     7001 = parsed_msg_len
//     7002 = parsed_cmd
//     7003 = parsed_flags_lo
//     7004 = parsed_next_cmd
//     7005 = parsed_dialect
//     7006 = chain_off
//     7007 = chain_rem
//     7008 = chain_count
//     7009 = chain_done
//     7010 = neg_dcnt
//     7011 = neg_bad_dial
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = direct_host_ok (1)
//     7941 = smb3_hdr_ok (1)
//     7942 = negotiate_ok (1)
//     7943 = magic 0x534D4233 ("SMB3" = 1397572147)
//     7944..7985 = checks 1..42
// ---------------------------------------------------------------------------

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn chk_err(s:ints, id:int, expected:int) -> ints =
  rec(s, id, r(s, 7000) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Policy predicates
// ---------------------------------------------------------------------------
fn is_smb2_cmd_allowed(cmd:int) -> int =
  (cmd >= 0 && cmd <= 18) ? 1 : 0;

// Strict SMB3 allowlist: 0x0300 (768), 0x0302 (770), 0x0311 (785)
fn is_smb3_dialect_allowed(d:int) -> int =
  (d == 768 || d == 770 || d == 785) ? 1 : 0;

// ---------------------------------------------------------------------------
// Direct-Host NetBIOS 4-byte framing validator (RFC 1002 / MS-SMB2 §2.1)
// Errors: 1=avail<4, 2=non-zero type, 3=mlen==0, 4=mlen>max_len, 5=truncated
// ---------------------------------------------------------------------------
fn __l_dh_len(s:ints, mlen:int, avail:int, max_len:int) -> ints =
  let err = (mlen == 0) ? 3 : ((mlen > max_len) ? 4 : ((mlen > avail - 4) ? 5 : 0)) in
  w(w(s, 7000, err), 7001, mlen);

fn validate_direct_host(s:ints, off:int, avail:int, max_len:int) -> ints =
  (avail < 4) ? w(s, 7000, 1) :
  ((r(s, off) & 255) != 0 ? w(s, 7000, 2) :
  __l_dh_len(s, rd_u24be(s, off + 1), avail, max_len));

// ---------------------------------------------------------------------------
// SMB2/3 64-byte header validator (MS-SMB2 §2.2.1)
// Errors:
//   10 = avail < 64
//   11 = legacy SMBv1 downgrade magic (\xFF SMB)
//   12 = bad magic (not \xFE SMB)
//   13 = StructureSize != 64
//   14 = CreditCharge > 64
//   15 = disallowed Command
//   16 = CreditRequest > 1024
//   17 = unsigned header when require_signed == 1
//   18 = NextCommand high byte != 0
//   19 = NextCommand not 8-byte aligned
//   20 = NextCommand < 64 (anti-self-loop)
//   21 = NextCommand > avail - 64
// ---------------------------------------------------------------------------
fn __l_smb2_nc(s:ints, off:int, avail:int) -> ints =
  let nc_hi = r(s, off + 23) & 255 in
  let nc = rd_u32le_low24(s, off + 20) in
  let err = (nc_hi != 0) ? 18 :
    ((nc == 0) ? 0 :
    (((nc & 7) != 0) ? 19 :
    ((nc < 64) ? 20 :
    ((nc > avail - 64) ? 21 : 0)))) in
  w(w(s, 7000, err), 7004, nc);

fn __l_smb2_fields(s:ints, off:int, avail:int, require_signed:int) -> ints =
  let ssz = rd_u16le(s, off + 4) in
  let cc = rd_u16le(s, off + 6) in
  let cmd = rd_u16le(s, off + 12) in
  let creq = rd_u16le(s, off + 14) in
  let fl = r(s, off + 16) & 255 in
  let s1 = w(w(s, 7002, cmd), 7003, fl) in
  (ssz != 64) ? w(s1, 7000, 13) :
  ((cc > 64) ? w(s1, 7000, 14) :
  ((is_smb2_cmd_allowed(cmd) == 0) ? w(s1, 7000, 15) :
  ((creq > 1024) ? w(s1, 7000, 16) :
  ((require_signed != 0 && (fl & 8) == 0) ? w(s1, 7000, 17) :
  __l_smb2_nc(s1, off, avail)))));

fn validate_smb2_header(s:ints, off:int, avail:int, require_signed:int) -> ints =
  (avail < 64) ? w(s, 7000, 10) :
  let m0 = r(s, off) & 255 in
  let m1 = r(s, off + 1) & 255 in
  let m2 = r(s, off + 2) & 255 in
  let m3 = r(s, off + 3) & 255 in
  (m0 == 255 && m1 == 83 && m2 == 77 && m3 == 66) ? w(s, 7000, 11) :
  ((m0 != 254 || m1 != 83 || m2 != 77 || m3 != 66) ? w(s, 7000, 12) :
  __l_smb2_fields(s, off, avail, require_signed));

// Iterative compound chain walker (no recursion, max_chain <= 8)
// Uses 7006=off, 7007=rem, 7008=count, 7009=done
fn __l_chain_advance(s:ints, off:int, rem:int, cnt:int, nc:int) -> ints =
  let err = r(s, 7000) in
  (err != 0) ? w(s, 7009, 1) :
  ((nc == 0) ? w(w(s, 7008, cnt + 1), 7009, 1) :
  w(w(w(s, 7006, off + nc), 7007, rem - nc), 7008, cnt + 1));

fn __l_chain_step_body(s:ints, req_signed:int, max_chain:int) -> ints =
  let off = r(s, 7006) in
  let rem = r(s, 7007) in
  let cnt = r(s, 7008) in
  (cnt >= max_chain) ? w(w(s, 7000, 22), 7009, 1) :
  let s1 = validate_smb2_header(s, off, rem, req_signed) in
  __l_chain_advance(s1, off, rem, cnt, r(s1, 7004));

fn chain_step(s:ints, i:int, packed:int) -> ints =
  let req_signed = (packed >> 8) & 1 in
  let max_chain = packed & 255 in
  (r(s, 7009) != 0) ? s : __l_chain_step_body(s, req_signed, max_chain);

fn validate_smb2_chain(s:ints, base_off:int, total_avail:int, req_signed:int, max_chain:int) -> ints =
  let s0 = w(w(w(w(w(s, 7000, 0), 7006, base_off), 7007, total_avail), 7008, 0), 7009, 0) in
  iterate(chain_step, max_chain + 1, s0, (req_signed << 8) | max_chain);

// ---------------------------------------------------------------------------
// MS-SMB2 §2.2.3 Negotiate Request validator
// Errors: 30=len<36, 31=ssz!=36, 32=dcnt 0/>16, 33=no signing-req, 34=trunc dialects, 35=no enc cap, 36=bad dialect
// ---------------------------------------------------------------------------
fn dial_step(s:ints, i:int, off:int) -> ints =
  let d = rd_u16le(s, off + 36 + i * 2) in
  (is_smb3_dialect_allowed(d) == 0) ? w(s, 7011, 1) : s;

fn __l_neg_req_dials(s:ints, off:int, dcnt:int) -> ints =
  let s0 = w(s, 7011, 0) in
  let s1 = iterate(dial_step, dcnt, s0, off) in
  w(s1, 7000, r(s1, 7011) != 0 ? 36 : 0);

fn __l_neg_req_body(s:ints, off:int, body_len:int, require_enc:int) -> ints =
  let ssz = rd_u16le(s, off) in
  let dcnt = rd_u16le(s, off + 2) in
  let sec_mode = rd_u16le(s, off + 4) in
  let caps_lo = r(s, off + 8) & 255 in
  (ssz != 36) ? w(s, 7000, 31) :
  ((dcnt == 0 || dcnt > 16) ? w(s, 7000, 32) :
  (((sec_mode & 2) == 0) ? w(s, 7000, 33) :
  ((36 + dcnt * 2 > body_len) ? w(s, 7000, 34) :
  ((require_enc != 0 && (caps_lo & 64) == 0) ? w(s, 7000, 35) :
  __l_neg_req_dials(s, off, dcnt)))));

fn validate_negotiate_req(s:ints, off:int, body_len:int, require_enc:int) -> ints =
  (body_len < 36) ? w(s, 7000, 30) :
  __l_neg_req_body(s, off, body_len, require_enc);

// ---------------------------------------------------------------------------
// MS-SMB2 §2.2.4 Negotiate Response validator
// Errors: 40=len<64, 41=ssz!=65, 42=no signing-req, 43=bad dialect, 44=no enc cap
// ---------------------------------------------------------------------------
fn __l_neg_resp_body(s:ints, off:int, require_enc:int) -> ints =
  let ssz = rd_u16le(s, off) in
  let sec_mode = rd_u16le(s, off + 2) in
  let dial = rd_u16le(s, off + 4) in
  let caps_lo = r(s, off + 44) & 255 in
  let s1 = w(s, 7005, dial) in
  (ssz != 65) ? w(s1, 7000, 41) :
  (((sec_mode & 2) == 0) ? w(s1, 7000, 42) :
  ((is_smb3_dialect_allowed(dial) == 0) ? w(s1, 7000, 43) :
  ((require_enc != 0 && (caps_lo & 64) == 0) ? w(s1, 7000, 44) :
  w(s1, 7000, 0))));

fn validate_negotiate_resp(s:ints, off:int, body_len:int, require_enc:int) -> ints =
  (body_len < 64) ? w(s, 7000, 40) :
  __l_neg_resp_body(s, off, require_enc);

// End-to-end validator: Direct-Host 4B + SMB2/3 64B header + Negotiate Request
fn __l_e2e_step3(s:ints, off:int, mlen:int, require_enc:int) -> ints =
  (r(s, 7000) != 0) ? s :
  ((r(s, 7002) != 0) ? w(s, 7000, 50) :
  validate_negotiate_req(s, off + 68, mlen - 64, require_enc));

fn __l_e2e_step2(s:ints, off:int, require_signed:int, require_enc:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let mlen = r(s, 7001) in
  __l_e2e_step3(validate_smb2_header(s, off + 4, mlen, require_signed), off, mlen, require_enc);

fn validate_e2e_neg_req(s:ints, off:int, avail:int, max_len:int, require_signed:int, require_enc:int) -> ints =
  __l_e2e_step2(validate_direct_host(s, off, avail, max_len), off, require_signed, require_enc);

// ---------------------------------------------------------------------------
// Packet builders
// ---------------------------------------------------------------------------
fn build_dh(s:ints, off:int, mtype:int, mlen:int) -> ints =
  w_u24be(w(s, off, mtype), off + 1, mlen);

fn build_smb2_hdr(s:ints, off:int, cmd:int, cc:int, creq:int, flags:int, nc:int) -> ints =
  w_u32le_low24(
    w_u32le_low24(
      w_u16le(
        w_u16le(
          w_u16le(
            w_u16le(
              w4(zero_range(s, off, 64), off, 254, 83, 77, 66),
              off + 4, 64),
            off + 6, cc),
          off + 12, cmd),
        off + 14, creq),
      off + 16, flags),
    off + 20, nc);

fn build_neg_req_base(s:ints, off:int, dcnt:int, sec_mode:int, caps:int) -> ints =
  w_u32le_low24(
    w_u16le(
      w_u16le(
        w_u16le(zero_range(s, off, 48), off, 36),
        off + 2, dcnt),
      off + 4, sec_mode),
    off + 8, caps);

fn build_neg_req_1(s:ints, off:int, sec_mode:int, caps:int, d0:int) -> ints =
  w_u16le(build_neg_req_base(s, off, 1, sec_mode, caps), off + 36, d0);

fn build_neg_req_2(s:ints, off:int, sec_mode:int, caps:int, d0:int, d1:int) -> ints =
  w_u16le(w_u16le(build_neg_req_base(s, off, 2, sec_mode, caps), off + 36, d0), off + 38, d1);

fn build_neg_req_3(s:ints, off:int, sec_mode:int, caps:int, d0:int, d1:int, d2:int) -> ints =
  w_u16le(w_u16le(w_u16le(build_neg_req_base(s, off, 3, sec_mode, caps), off + 36, d0), off + 38, d1), off + 40, d2);

fn build_neg_resp(s:ints, off:int, sec_mode:int, dialect:int, caps:int) -> ints =
  w_u32le_low24(
    w_u16le(
      w_u16le(
        w_u16le(zero_range(s, off, 64), off, 65),
        off + 2, sec_mode),
      off + 4, dialect),
    off + 44, caps);

// ---------------------------------------------------------------------------
// Tests 1..42
// ---------------------------------------------------------------------------
fn tests_1_7(s:ints) -> ints =
  // 1..7: Direct-Host 4-byte framing
  let s1 = chk_err(validate_direct_host(build_dh(s, 0, 0, 64), 0, 68, 65536), 1, 0) in
  let s2 = chk_err(validate_direct_host(build_dh(s1, 0, 0, 192), 0, 200, 65536), 2, 0) in
  let s3 = chk_err(validate_direct_host(build_dh(s2, 0, 129, 64), 0, 68, 65536), 3, 2) in
  let s4 = chk_err(validate_direct_host(build_dh(s3, 0, 133, 0), 0, 4, 65536), 4, 2) in
  let s5 = chk_err(validate_direct_host(build_dh(s4, 0, 0, 0), 0, 68, 65536), 5, 3) in
  let s6 = chk_err(validate_direct_host(build_dh(s5, 0, 0, 70000), 0, 80000, 65536), 6, 4) in
  chk_err(validate_direct_host(build_dh(s6, 0, 0, 128), 0, 100, 65536), 7, 5);

fn tests_8_20(s:ints) -> ints =
  // 8..20: SMB2/3 64-byte header
  let s8  = chk_err(validate_smb2_header(build_smb2_hdr(s, 0, 0, 1, 1, 8, 0), 0, 64, 1), 8, 0) in
  let s9  = chk_err(validate_smb2_header(build_smb2_hdr(s8, 0, 8, 1, 16, 8, 0), 0, 64, 1), 9, 0) in
  let s10 = chk_err(validate_smb2_header(build_smb2_hdr(s9, 0, 9, 4, 64, 8, 0), 0, 64, 1), 10, 0) in
  let s11 = chk_err(validate_smb2_header(w(build_smb2_hdr(s10, 0, 0, 1, 1, 8, 0), 0, 255), 0, 64, 1), 11, 11) in
  let s12 = chk_err(validate_smb2_header(w(build_smb2_hdr(s11, 0, 0, 1, 1, 8, 0), 0, 253), 0, 64, 1), 12, 12) in
  let s13 = chk_err(validate_smb2_header(build_smb2_hdr(s12, 0, 0, 1, 1, 8, 0), 0, 63, 1), 13, 10) in
  let s14 = chk_err(validate_smb2_header(w_u16le(build_smb2_hdr(s13, 0, 0, 1, 1, 8, 0), 4, 63), 0, 64, 1), 14, 13) in
  let s15 = chk_err(validate_smb2_header(w_u16le(build_smb2_hdr(s14, 0, 0, 1, 1, 8, 0), 4, 65), 0, 64, 1), 15, 13) in
  let s16 = chk_err(validate_smb2_header(build_smb2_hdr(s15, 0, 8, 65, 1, 8, 0), 0, 64, 1), 16, 14) in
  let s17 = chk_err(validate_smb2_header(build_smb2_hdr(s16, 0, 8, 1, 2048, 8, 0), 0, 64, 1), 17, 16) in
  let s18 = chk_err(validate_smb2_header(build_smb2_hdr(s17, 0, 19, 1, 1, 8, 0), 0, 64, 1), 18, 15) in
  let s19 = chk_err(validate_smb2_header(build_smb2_hdr(s18, 0, 65535, 1, 1, 8, 0), 0, 64, 1), 19, 15) in
  chk_err(validate_smb2_header(build_smb2_hdr(s19, 0, 8, 1, 1, 0, 0), 0, 64, 1), 20, 17);

fn __l_chk_t27(s:ints) -> ints =
  (r(s, 7000) == 22) ? s : rec(w(s, 7937, r(s, 7937) - 1), 27, 0);

fn tests_21_27(s:ints) -> ints =
  // 21..27: Compound NextCommand chaining & anti-loop
  let s21a = build_smb2_hdr(build_smb2_hdr(s, 0, 5, 1, 1, 8, 64), 64, 6, 1, 1, 12, 0) in
  let s21 = chk_err(validate_smb2_chain(s21a, 0, 128, 1, 8), 21, 0) in
  let s22a = build_smb2_hdr(build_smb2_hdr(build_smb2_hdr(s21, 0, 5, 1, 1, 8, 64), 64, 8, 1, 1, 12, 64), 128, 6, 1, 1, 12, 0) in
  let s22 = chk_err(validate_smb2_chain(s22a, 0, 192, 1, 8), 22, 0) in
  let s23 = chk_err(validate_smb2_header(build_smb2_hdr(s22, 0, 5, 1, 1, 8, 68), 0, 256, 1), 23, 19) in
  let s24 = chk_err(validate_smb2_header(build_smb2_hdr(s23, 0, 5, 1, 1, 8, 32), 0, 256, 1), 24, 20) in
  let s25 = chk_err(validate_smb2_header(build_smb2_hdr(s24, 0, 5, 1, 1, 8, 256), 0, 192, 1), 25, 21) in
  let s26 = chk_err(validate_smb2_header(w(build_smb2_hdr(s25, 0, 5, 1, 1, 8, 64), 23, 128), 0, 256, 1), 26, 18) in
  let s27a = chk_err(validate_smb2_chain(build_smb2_hdr(build_smb2_hdr(s26, 0, 5, 1, 1, 8, 64), 64, 6, 1, 1, 0, 0), 0, 128, 1, 8), 27, 17) in
  // Check depth > max_chain (1) via slot 7012 without reusing s binding
  __l_chk_t27(validate_smb2_chain(s27a, 0, 128, 0, 1));

fn __l_chk_t36(s:ints) -> ints =
  (r(s, 7000) == 32) ? s : w(w(s, 7937, r(s, 7937) - 1), 7943 + 36, 0);

fn tests_28_40(s:ints) -> ints =
  // 28..40: Negotiate Request & Response dialect/signing/encryption policy
  let s28 = chk_err(validate_negotiate_req(build_neg_req_1(s, 0, 2, 64, 785), 0, 38, 1), 28, 0) in
  let s29 = chk_err(validate_negotiate_req(build_neg_req_3(s28, 0, 3, 64, 768, 770, 785), 0, 42, 1), 29, 0) in
  let s30 = chk_err(validate_negotiate_req(build_neg_req_1(s29, 0, 2, 64, 514), 0, 38, 1), 30, 36) in
  let s31 = chk_err(validate_negotiate_req(build_neg_req_1(s30, 0, 2, 64, 528), 0, 38, 1), 31, 36) in
  let s32 = chk_err(validate_negotiate_req(build_neg_req_1(s31, 0, 2, 64, 767), 0, 38, 1), 32, 36) in
  let s33 = chk_err(validate_negotiate_req(build_neg_req_2(s32, 0, 2, 64, 785, 528), 0, 40, 1), 33, 36) in
  let s34 = chk_err(validate_negotiate_req(build_neg_req_1(s33, 0, 1, 64, 785), 0, 38, 1), 34, 33) in
  let s35 = chk_err(validate_negotiate_req(build_neg_req_1(s34, 0, 2, 0, 785), 0, 38, 1), 35, 35) in
  let s36a = chk_err(validate_negotiate_req(w_u16le(build_neg_req_1(s35, 0, 2, 64, 785), 0, 35), 0, 38, 1), 36, 31) in
  let s36 = __l_chk_t36(validate_negotiate_req(w_u16le(w_u16le(s36a, 0, 36), 2, 0), 0, 38, 1)) in
  let s37 = chk_err(validate_negotiate_req(build_neg_req_2(s36, 0, 2, 64, 770, 785), 0, 38, 1), 37, 34) in
  let s38 = chk_err(validate_negotiate_resp(build_neg_resp(s37, 0, 2, 785, 64), 0, 64, 1), 38, 0) in
  let s39 = chk_err(validate_negotiate_resp(build_neg_resp(s38, 0, 2, 528, 64), 0, 64, 1), 39, 43) in
  chk_err(validate_negotiate_resp(build_neg_resp(s39, 0, 0, 785, 64), 0, 64, 1), 40, 42);

fn __l_chk_t42_err(s:ints, expected:int) -> ints =
  (r(s, 7000) == expected) ? s : w(w(s, 7937, r(s, 7937) - 1), 7943 + 42, 0);

fn tests_41_42(s:ints) -> ints =
  // 41..42: End-to-end Direct-Host (4B) + SMB3 Header (64B) + Negotiate Req (38B) = 106B
  let p41 = build_neg_req_1(build_smb2_hdr(build_dh(s, 0, 0, 102), 4, 0, 1, 1, 8, 0), 68, 2, 64, 785) in
  let s41 = chk_err(validate_e2e_neg_req(p41, 0, 106, 65536, 1, 1), 41, 0) in
  let s42a = chk_err(validate_e2e_neg_req(s41, 0, 100, 65536, 1, 1), 42, 5) in
  let s42b = __l_chk_t42_err(validate_e2e_neg_req(w(s42a, 4, 255), 0, 106, 65536, 1, 1), 11) in
  __l_chk_t42_err(validate_e2e_neg_req(w_u32le_low24(w(s42b, 4, 254), 68 + 8, 0), 0, 106, 65536, 1, 1), 35);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x534D4233 = "SMB3" = 1397572147
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1397572147);

fn main(s:ints) -> ints =
  finalize(tests_41_42(tests_28_40(tests_21_27(tests_8_20(tests_1_7(zero_range(s, 7936, 64)))))));
