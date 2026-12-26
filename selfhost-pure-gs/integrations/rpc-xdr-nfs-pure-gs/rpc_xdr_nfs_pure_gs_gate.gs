// Autonomous deterministic Pure-GS zero-libc RFC 5531 ONC RPC v2 & RFC 4506 XDR guard.
// Strict linear s:ints: no recursion, iterate loops only, single-use bindings.
// No signed i32 bit-31 shifts; MSB checks use unsigned byte comparisons (>= 128).
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : input bytes
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : rm_last_frag (0/1)
//   s[1003]       : rm_frag_len
//   s[1004]       : msg_type (0=CALL, 1=REPLY)
//   s[1005]       : auth_flavor (0=NONE, 1=SYS, 6=RPCSEC_GSS)
//   s[1006]       : auth_len
//   s[1007]       : gids_count
//   s[1008]       : prog (masked bit-31)
//   s[1009]       : vers
//   s[1010]       : proc
//   s[1012]       : xdr_len
//   s[1013]       : xdr_pad_len
//   s[1014]       : xdr_padded_len
//   s[1015]       : xdr_kind (1=string, 0=opaque)
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: rm_rpc_ok (1..18), 7941: auth_ok (19..32), 7942: xdr_ok (33..44)
//     7943: magic (0x52504358 = 1380991832 "RPCX")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);
fn is_ctrl(b:int) -> int = (b < 32 || b == 127) ? 1 : 0;
fn pad4(n:int) -> int = ((4 - (n % 4)) % 4);
fn u32_val(b0:int, b1:int, b2:int, b3:int) -> int =
  (b0 * 16777216) + (b1 * 65536) + (b2 * 256) + b3;

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 0), 1003, 0),
    1004, 0), 1005, 0), 1006, 0), 1007, 0),
    1008, 0), 1009, 0), 1010, 0), 1011, 0),
    1012, 0), 1013, 0), 1014, 0), 1015, 0);

// === XDR RFC 4506 helpers (uses slots 1012..1015, never clobbers RPC slots) ===
fn xdr_pad_step(s:ints, i:int, base:int, _u:int) -> ints =
  r(s, 1000) == 0 ? s : (r(s, base + i) != 0 ? set_err(s, 17) : s);

fn xdr_ctrl_step(s:ints, i:int, base:int, _u:int) -> ints =
  r(s, 1000) == 0 ? s : (is_ctrl(r(s, base + i)) == 1 ? set_err(s, 18) : s);

fn __l_xdr_pad_chk(s:ints, off:int, len:int, plen:int) -> ints =
  let p = pad4(len) in
  p == 0
    ? w(w(w(s, 1012, len), 1013, p), 1014, plen)
    : iterate(xdr_pad_step, p, w(w(w(s, 1012, len), 1013, p), 1014, plen), off + len, 0);

fn __l_xdr_data_chk(s:ints, off:int, len:int, is_str:int, max_len:int, end:int) -> ints =
  let plen = len + pad4(len) in
  len > max_len
    ? set_err(s, 16)
    : ((off + plen) > end
        ? set_err(s, 16)
        : (is_str == 1
            ? __l_xdr_pad_chk(iterate(xdr_ctrl_step, len, s, off, 0), off, len, plen)
            : __l_xdr_pad_chk(s, off, len, plen)));

fn xdr_var_chk(s:ints, off:int, end:int, is_str:int, max_len:int) -> ints =
  (off + 4) > end
    ? set_err(s, 16)
    : (r(s, off) >= 128
        ? set_err(s, 15)
        : (r(s, off) != 0 || r(s, off + 1) != 0
            ? set_err(s, 16)
            : __l_xdr_data_chk(s, off + 4, u32_val(0, 0, r(s, off + 2), r(s, off + 3)), is_str, max_len, end)));

fn parse_xdr_only(s:ints, blen:int, is_str:int, max_len:int) -> ints =
  let s0 = reset_st(s) in
  blen < 4
    ? set_err(s0, 1)
    : ((blen % 4) != 0
        ? set_err(s0, 25)
        : xdr_var_chk(w(s0, 1015, is_str), 0, blen, is_str, max_len));

// === ONC RPC v2 Auth parsing (RFC 5531) ===
fn auth_sys_gids_chk(s:ints, pos:int, aend:int) -> ints =
  (pos + 4) > aend
    ? set_err(s, 14)
    : (r(s, pos) >= 128
        ? set_err(s, 15)
        : ((r(s, pos) != 0 || r(s, pos + 1) != 0 || r(s, pos + 2) != 0 || r(s, pos + 3) > 16)
            ? set_err(s, 19)
            : ((pos + 4 + (r(s, pos + 3) * 4)) > aend
                ? set_err(s, 14)
                : ((pos + 4 + (r(s, pos + 3) * 4)) != aend
                    ? set_err(s, 20)
                    : w(s, 1007, r(s, pos + 3))))));

fn __l_auth_sys_after_name(s:ints, npos:int, aend:int) -> ints =
  r(s, 1000) == 0
    ? s
    : ((npos + 8) > aend
        ? set_err(s, 14)
        : auth_sys_gids_chk(s, npos + 8, aend));

fn __l_auth_sys_name(s:ints, off:int, aend:int, nlen:int) -> ints =
  nlen == 0
    ? set_err(s, 21)
    : (nlen > 255
        ? set_err(s, 21)
        : __l_auth_sys_after_name(
            xdr_var_chk(s, off + 4, aend, 1, 255),
            off + 8 + nlen + pad4(nlen),
            aend));

fn parse_auth_sys(s:ints, off:int, alen:int) -> ints =
  let aend = off + alen in
  alen < 20
    ? set_err(s, 14)
    : (r(s, off + 4) >= 128
        ? set_err(s, 15)
        : (r(s, off + 4) != 0 || r(s, off + 5) != 0
            ? set_err(s, 21)
            : __l_auth_sys_name(s, off, aend, u32_val(0, 0, r(s, off + 6), r(s, off + 7)))));

fn __l_gss_handle(s:ints, off:int, aend:int) -> ints =
  xdr_var_chk(s, off + 16, aend, 0, 320);

fn parse_rpcsec_gss(s:ints, off:int, alen:int) -> ints =
  let aend = off + alen in
  alen < 20
    ? set_err(s, 23)
    : ((r(s, off) != 0 || r(s, off + 1) != 0 || r(s, off + 2) != 0 || r(s, off + 3) != 1)
        ? set_err(s, 23)
        : ((r(s, off + 12) != 0 || r(s, off + 13) != 0 || r(s, off + 14) != 0 || r(s, off + 15) < 1 || r(s, off + 15) > 3)
            ? set_err(s, 23)
            : __l_gss_handle(s, off, aend)));

fn __l_verf_chk(s:ints, off:int, end:int) -> ints =
  r(s, 1000) == 0
    ? s
    : ((off + 8) > end
        ? set_err(s, 1)
        : (r(s, off) != 0 || r(s, off + 1) != 0 || r(s, off + 2) != 0
            ? set_err(s, 24)
            : ((r(s, off + 3) != 0 && r(s, off + 3) != 6)
                ? set_err(s, 24)
                : (r(s, off + 4) >= 128
                    ? set_err(s, 15)
                    : (r(s, off + 4) != 0 || r(s, off + 5) != 0 || u32_val(0, 0, r(s, off + 6), r(s, off + 7)) > 400
                        ? set_err(s, 24)
                        : ((off + 8 + u32_val(0, 0, r(s, off + 6), r(s, off + 7))) > end
                            ? set_err(s, 14)
                            : s))))));

fn __l_auth_body(s:ints, off:int, end:int, flavor:int, alen:int, strict:int) -> ints =
  let s1 = w(w(s, 1005, flavor), 1006, alen) in
  alen > 400
    ? set_err(s1, 13)
    : ((alen % 4) != 0
        ? set_err(s1, 25)
        : ((off + alen) > end
            ? set_err(s1, 14)
            : (flavor == 0
                ? (strict == 1
                    ? set_err(s1, 11)
                    : (alen != 0
                        ? set_err(s1, 22)
                        : __l_verf_chk(s1, off + alen, end)))
                : (flavor == 1
                    ? __l_verf_chk(parse_auth_sys(s1, off, alen), off + alen, end)
                    : (flavor == 6
                        ? __l_verf_chk(parse_rpcsec_gss(s1, off, alen), off + alen, end)
                        : set_err(s1, 12))))));

fn parse_auth(s:ints, off:int, end:int, strict:int) -> ints =
  (off + 8) > end
    ? set_err(s, 1)
    : (r(s, off + 4) >= 128
        ? set_err(s, 15)
        : ((r(s, off) != 0 || r(s, off + 1) != 0 || r(s, off + 2) != 0)
            ? set_err(s, 12)
            : ((r(s, off + 4) != 0 || r(s, off + 5) != 0)
                ? set_err(s, 13)
                : __l_auth_body(
                    s,
                    off + 8,
                    end,
                    r(s, off + 3),
                    u32_val(0, 0, r(s, off + 6), r(s, off + 7)),
                    strict))));

// === ONC RPC v2 CALL / REPLY (RFC 5531) ===
fn parse_call(s:ints, end:int, strict:int) -> ints =
  end < 36
    ? set_err(s, 1)
    : ((r(s, 12) != 0 || r(s, 13) != 0 || r(s, 14) != 0 || r(s, 15) != 2)
        ? set_err(s, 7)
        : ((r(s, 16) == 0 && r(s, 17) == 0 && r(s, 18) == 0 && r(s, 19) == 0)
            ? set_err(s, 8)
            : parse_auth(
                w(w(w(s, 1008, u32_val(r(s, 16) & 127, r(s, 17), r(s, 18), r(s, 19))),
                    1009, r(s, 23)),
                  1010, r(s, 27)),
                28,
                end,
                strict)));

fn parse_reply_accepted(s:ints, end:int) -> ints =
  end < 28
    ? set_err(s, 1)
    : (r(s, 16) != 0 || r(s, 17) != 0 || r(s, 18) != 0 || r(s, 19) != 0
        ? set_err(s, 24)
        : (r(s, 20) != 0 || r(s, 21) != 0 || r(s, 22) != 0 || r(s, 23) != 0
            ? set_err(s, 24)
            : ((r(s, 24) != 0 || r(s, 25) != 0 || r(s, 26) != 0 || r(s, 27) > 5)
                ? set_err(s, 10)
                : s)));

fn parse_reply_denied(s:ints, end:int) -> ints =
  end < 20
    ? set_err(s, 1)
    : ((r(s, 12) != 0 || r(s, 13) != 0 || r(s, 14) != 0 || r(s, 15) > 1)
        ? set_err(s, 10)
        : s);

fn parse_reply(s:ints, end:int) -> ints =
  end < 16
    ? set_err(s, 1)
    : (r(s, 12) == 0 && r(s, 13) == 0 && r(s, 14) == 0 && r(s, 15) == 0
        ? parse_reply_accepted(s, end)
        : (r(s, 12) == 0 && r(s, 13) == 0 && r(s, 14) == 0 && r(s, 15) == 1
            ? parse_reply_denied(s, end)
            : set_err(s, 9)));

fn parse_rpc_msg(s:ints, end:int, strict:int) -> ints =
  end < 12
    ? set_err(s, 1)
    : ((r(s, 8) == 0 && r(s, 9) == 0 && r(s, 10) == 0 && r(s, 11) == 0)
        ? parse_call(w(s, 1004, 0), end, strict)
        : ((r(s, 8) == 0 && r(s, 9) == 0 && r(s, 10) == 0 && r(s, 11) == 1)
            ? parse_reply(w(s, 1004, 1), end)
            : set_err(s, 6)));

fn parse_rm_len(s:ints, blen:int, strict:int, last:int, b0lo:int, b1:int, b2:int, b3:int) -> ints =
  let s0 = w(s, 1002, last) in
  last == 0
    ? set_err(s0, 5)
    : ((b0lo != 0 || b1 > 1 || (b1 == 1 && (b2 != 0 || b3 != 0)))
        ? set_err(s0, 4)
        : ((b1 == 0 && b2 == 0 && b3 == 0)
            ? set_err(s0, 3)
            : (blen < (4 + u32_val(0, b1, b2, b3))
                ? set_err(w(s0, 1003, u32_val(0, b1, b2, b3)), 1)
                : (blen > (4 + u32_val(0, b1, b2, b3))
                    ? set_err(w(s0, 1003, u32_val(0, b1, b2, b3)), 2)
                    : parse_rpc_msg(w(s0, 1003, u32_val(0, b1, b2, b3)), 4 + u32_val(0, b1, b2, b3), strict)))));

fn parse_rpc(s:ints, blen:int, strict:int) -> ints =
  let s0 = reset_st(s) in
  blen < 4
    ? set_err(s0, 1)
    : parse_rm_len(s0, blen, strict, (r(s0, 0) >= 128) ? 1 : 0, r(s0, 0) & 127, r(s0, 1), r(s0, 2), r(s0, 3));

// === Test recording (strict single-use linear bindings) ===
fn __l_rec2(s:ints, idx:int, ok:int) -> ints =
  ok == 1
    ? w(s, 7937, r(s, 7937) + 1)
    : (r(s, 7939) == 0 ? w(s, 7939, idx) : s);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec2(w(w(s, 7943 + idx, ok), 7938, r(s, 7938) + 1), idx, ok);

fn rpc_ok(s:ints, idx:int, blen:int, strict:int, exp_type:int) -> ints =
  let s1 = parse_rpc(s, blen, strict) in
  rec(s1, idx, (r(s1, 1000) == 1 && r(s1, 1001) == 0 && r(s1, 1004) == exp_type) ? 1 : 0);

fn rpc_err(s:ints, idx:int, blen:int, strict:int, exp_err:int) -> ints =
  let s1 = parse_rpc(s, blen, strict) in
  rec(s1, idx, (r(s1, 1000) == 0 && r(s1, 1001) == exp_err) ? 1 : 0);

fn xdr_ok(s:ints, idx:int, blen:int, is_str:int, max_len:int, exp_len:int) -> ints =
  let s1 = parse_xdr_only(s, blen, is_str, max_len) in
  rec(s1, idx, (r(s1, 1000) == 1 && r(s1, 1001) == 0 && r(s1, 1012) == exp_len) ? 1 : 0);

fn xdr_err(s:ints, idx:int, blen:int, is_str:int, max_len:int, exp_err:int) -> ints =
  let s1 = parse_xdr_only(s, blen, is_str, max_len) in
  rec(s1, idx, (r(s1, 1000) == 0 && r(s1, 1001) == exp_err) ? 1 : 0);

// Base RPC CALL: RM(last=1, len=frag_len), xid=1, CALL(0), rpcvers=2, prog=100003(NFS), vers=3, proc=1
fn put_call_hdr(s:ints, frag_len:int) -> ints =
  put8(put8(put8(put4(s,
    0, 128, 0, (frag_len >> 8) & 255, frag_len & 255),
    4, 0, 0, 0, 1, 0, 0, 0, 0),
    12, 0, 0, 0, 2, 0, 1, 134, 163),
    20, 0, 0, 0, 3, 0, 0, 0, 1);

fn put_auth_none(s:ints) -> ints =
  put8(put8(s, 28, 0, 0, 0, 0, 0, 0, 0, 0), 36, 0, 0, 0, 0, 0, 0, 0, 0);

fn put_auth_sys_ok(s:ints, alen:int, gids:int) -> ints =
  put8(put8(put8(put8(put4(s,
    28, 0, 0, 0, 1),
    32, 0, 0, (alen >> 8) & 255, alen & 255, 0, 0, 0, 0),
    40, 0, 0, 0, 4, 110, 102, 115, 49),
    48, 0, 0, 3, 232, 0, 0, 3, 232),
    56, 0, 0, 0, gids, 0, 0, 0, 0);

fn put_zero_verf(s:ints, off:int) -> ints =
  put8(s, off, 0, 0, 0, 0, 0, 0, 0, 0);

fn put_gids_step(s:ints, i:int, base:int, _u:int) -> ints =
  put4(s, base + (i * 4), 0, 0, 0, i + 10);

fn put_reply_accepted(s:ints, accept_stat:int) -> ints =
  put8(put8(put8(put4(s,
    0, 128, 0, 0, 24),
    4, 0, 0, 0, 1, 0, 0, 0, 1),
    12, 0, 0, 0, 0, 0, 0, 0, 0),
    20, 0, 0, 0, 0, 0, 0, 0, accept_stat);

fn put_reply_denied(s:ints, reject_stat:int) -> ints =
  put8(put8(put4(s,
    0, 128, 0, 0, 16),
    4, 0, 0, 0, 1, 0, 0, 0, 1),
    12, 0, 0, 0, 1, 0, 0, 0, reject_stat);

// --- Checks 1..18: TCP Record Marking & ONC RPC v2 CALL/REPLY ---
fn run_rpc1(s:ints) -> ints =
  let c1 = rpc_ok(put_zero_verf(put_auth_sys_ok(put_call_hdr(s, 64), 24, 0), 60), 1, 68, 1, 0) in
  let c2 = rpc_ok(put_auth_none(put_call_hdr(c1, 40)), 2, 44, 0, 0) in
  let c3 = rpc_ok(put4(put_zero_verf(put_auth_sys_ok(put_call_hdr(c2, 64), 24, 0), 60), 16, 0, 1, 134, 160), 3, 68, 1, 0) in
  let c4 = rpc_ok(put_reply_accepted(c3, 0), 4, 28, 1, 1) in
  let c5 = rpc_ok(put_reply_denied(c4, 0), 5, 20, 1, 1) in
  let c6 = rpc_ok(put_reply_denied(c5, 1), 6, 20, 1, 1) in
  let c7 = rpc_err(c6, 7, 3, 1, 1) in
  let c8 = rpc_err(put4(c7, 0, 128, 0, 0, 0), 8, 4, 1, 3) in
  let c9 = rpc_err(put4(c8, 0, 128, 1, 0, 1), 9, 44, 1, 4) in
  let c10 = rpc_err(put4(c9, 0, 128, 255, 255, 255), 10, 44, 1, 4) in
  let c11 = rpc_err(w(put_auth_none(put_call_hdr(c10, 40)), 0, 0), 11, 44, 0, 5) in
  let c12 = rpc_err(put_auth_none(put_call_hdr(c11, 40)), 12, 40, 0, 1) in
  let c13 = rpc_err(put_auth_none(put_call_hdr(c12, 40)), 13, 48, 0, 2) in
  let c14 = rpc_err(w(put_auth_none(put_call_hdr(c13, 40)), 11, 2), 14, 44, 0, 6) in
  let c15 = rpc_err(w(put_auth_none(put_call_hdr(c14, 40)), 15, 1), 15, 44, 0, 7) in
  let c16 = rpc_err(put4(put_auth_none(put_call_hdr(c15, 40)), 16, 0, 0, 0, 0), 16, 44, 0, 8) in
  let c17 = rpc_err(w(put_reply_denied(c16, 0), 15, 2), 17, 20, 1, 9) in
  rpc_err(put_reply_accepted(c17, 6), 18, 28, 1, 10);

// --- Checks 19..32: Auth flavor bounds ---
fn run_auth(s:ints) -> ints =
  let c19 = rpc_err(put_auth_none(put_call_hdr(s, 40)), 19, 44, 1, 11) in
  let c20 = rpc_err(w(put_auth_none(put_call_hdr(c19, 44)), 35, 4), 20, 48, 0, 22) in
  let c21 = rpc_err(w(put_auth_none(put_call_hdr(c20, 40)), 31, 99), 21, 44, 0, 12) in
  let c22 = rpc_err(put4(put_auth_none(put_call_hdr(c21, 40)), 32, 0, 0, 1, 145), 22, 44, 1, 13) in
  let c23 = rpc_err(put4(put_auth_none(put_call_hdr(c22, 40)), 32, 128, 0, 0, 4), 23, 44, 1, 15) in
  let c24 = rpc_err(put4(put_auth_sys_ok(put_call_hdr(c23, 40), 24, 0), 32, 0, 0, 0, 24), 24, 44, 1, 14) in
  let c25 = rpc_ok(put_zero_verf(put4(put4(put_auth_sys_ok(put_call_hdr(c24, 72), 32, 2), 60, 0, 0, 0, 10), 64, 0, 0, 0, 20), 68), 25, 76, 1, 0) in
  let c26 = rpc_ok(put_zero_verf(put8(put_auth_sys_ok(put_call_hdr(c25, 64), 24, 0), 40, 0, 0, 0, 3, 97, 112, 112, 0), 60), 26, 68, 1, 0) in
  let c27 = rpc_ok(put_zero_verf(iterate(put_gids_step, 16, put_auth_sys_ok(put_call_hdr(c26, 128), 88, 16), 60, 0), 124), 27, 132, 1, 0) in
  let c28 = rpc_err(put_zero_verf(put_auth_sys_ok(put_call_hdr(c27, 132), 92, 17), 128), 28, 136, 1, 19) in
  let c29 = rpc_err(put_zero_verf(put8(put_auth_sys_ok(put_call_hdr(c28, 64), 24, 0), 40, 0, 0, 0, 0, 0, 0, 0, 0), 60), 29, 68, 1, 21) in
  let c30 = rpc_err(put_zero_verf(w(put_auth_sys_ok(put_call_hdr(c29, 64), 24, 0), 45, 10), 60), 30, 68, 1, 18) in
  let c31 = rpc_err(put_zero_verf(put_auth_sys_ok(put_call_hdr(c30, 68), 28, 0), 64), 31, 72, 1, 20) in
  rpc_ok(
    put_zero_verf(
      put8(put8(put8(put8(put_call_hdr(c31, 64),
        28, 0, 0, 0, 6, 0, 0, 0, 24),
        36, 0, 0, 0, 1, 0, 0, 0, 0),
        44, 0, 0, 0, 1, 0, 0, 0, 1),
        52, 0, 0, 0, 2, 97, 98, 0, 0),
      60),
    32, 68, 1, 0);

// --- Checks 33..44: RFC 4506 XDR strict 4-byte padding & bounds ---
fn run_xdr(s:ints) -> ints =
  let c33 = xdr_ok(put8(s, 0, 0, 0, 0, 1, 97, 0, 0, 0), 33, 8, 1, 64, 1) in
  let c34 = xdr_ok(put8(c33, 0, 0, 0, 0, 2, 97, 98, 0, 0), 34, 8, 1, 64, 2) in
  let c35 = xdr_ok(put8(c34, 0, 0, 0, 0, 3, 97, 98, 99, 0), 35, 8, 1, 64, 3) in
  let c36 = xdr_ok(put8(c35, 0, 0, 0, 0, 4, 97, 98, 99, 100), 36, 8, 1, 64, 4) in
  let c37 = xdr_ok(put8(c36, 0, 0, 0, 0, 3, 255, 0, 1, 0), 37, 8, 0, 64, 3) in
  let c38 = xdr_err(put8(c37, 0, 0, 0, 0, 1, 97, 0, 0, 1), 38, 8, 1, 64, 17) in
  let c39 = xdr_err(put8(c38, 0, 0, 0, 0, 3, 255, 0, 1, 170), 39, 8, 0, 64, 17) in
  let c40 = xdr_err(put8(c39, 0, 0, 0, 0, 2, 97, 13, 0, 0), 40, 8, 1, 64, 18) in
  let c41 = xdr_err(put8(c40, 0, 0, 0, 0, 2, 97, 127, 0, 0), 41, 8, 1, 64, 18) in
  let c42 = xdr_err(put8(c41, 0, 128, 0, 0, 1, 97, 0, 0, 0), 42, 8, 1, 64, 15) in
  let c43 = xdr_err(put8(c42, 0, 0, 0, 0, 5, 1, 2, 3, 4), 43, 8, 0, 64, 16) in
  xdr_err(put8(c43, 0, 0, 0, 0, 2, 97, 98, 0, 0), 44, 6, 1, 64, 25);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1380991832);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_xdr(run_auth(run_rpc1(s0))) in
  let s2 = iterate(group_ok_step, 18, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7962, 7941) in
  let s4 = iterate(group_ok_step, 12, w(s3, 7942, 1), 7976, 7942) in
  __l_main_end(s4);
