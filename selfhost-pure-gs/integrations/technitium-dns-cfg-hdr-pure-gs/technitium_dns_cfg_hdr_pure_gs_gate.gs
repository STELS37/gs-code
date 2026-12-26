// technitium_dns_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Technitium DNS Server JSON config validator.
// Strict RFC 8259 root object, 12 allowlisted top-level keys, duplicate-key,
// trailing-comma, and control-byte rejection. Flat iterate, linear s:ints.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_ws(c: int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex(c: int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_bad_ctrl_out(c: int) -> int =
  ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_bad_ctrl_str(c: int) -> int = (c < 32 || c == 127) ? 1 : 0;
fn is_esc_ch(c: int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116) ? 1 : 0;

// Power-of-two bit test without % or bit-31 shifts
fn pow2(k: int) -> int =
  (k == 0) ? 1 : (k == 1) ? 2 : (k == 2) ? 4 : (k == 3) ? 8 :
  (k == 4) ? 16 : (k == 5) ? 32 : (k == 6) ? 64 : (k == 7) ? 128 :
  (k == 8) ? 256 : (k == 9) ? 512 : (k == 10) ? 1024 : (k == 11) ? 2048 : 0;

fn bit_is_set(mask: int, bit: int) -> int =
  (bit <= 0) ? 0 :
  (let q = mask / bit in
   let q2 = mask / (bit * 2) in
   (q - q2 * 2) == 1 ? 1 : 0);

fn eq2(s: ints, b: int, c0: int, c1: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1) ? 1 : 0;
fn eq3(s: ints, b: int, c0: int, c1: int, c2: int) -> int =
  (eq2(s, b, c0, c1) == 1 && rd(s, b+2) == c2) ? 1 : 0;
fn eq4(s: ints, b: int, c0: int, c1: int, c2: int, c3: int) -> int =
  (eq3(s, b, c0, c1, c2) == 1 && rd(s, b+3) == c3) ? 1 : 0;
fn eq5(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> int =
  (eq4(s, b, c0, c1, c2, c3) == 1 && rd(s, b+4) == c4) ? 1 : 0;
fn eq6(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> int =
  (eq5(s, b, c0, c1, c2, c3, c4) == 1 && rd(s, b+5) == c5) ? 1 : 0;
fn eq8(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> int =
  (eq6(s, b, c0, c1, c2, c3, c4, c5) == 1 && eq2(s, b+6, c6, c7) == 1) ? 1 : 0;
fn eq9(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int) -> int =
  (eq8(s, b, c0, c1, c2, c3, c4, c5, c6, c7) == 1 && rd(s, b+8) == c8) ? 1 : 0;
fn eq10(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int, c9: int) -> int =
  (eq9(s, b, c0, c1, c2, c3, c4, c5, c6, c7, c8) == 1 && rd(s, b+9) == c9) ? 1 : 0;

// 12 allowlisted Technitium DNS Server JSON top-level keys in s[200..]
fn match_key(s: ints, kl: int) -> int =
  // 1: dnsServerDomain (15)
  (kl == 15 && eq9(s, 200, 100,110,115,83,101,114,118,101,114) == 1 &&
               eq6(s, 209, 68,111,109,97,105,110) == 1) ? 1 :
  // 2: dnsServerLocalEndPoints (23)
  (kl == 23 && eq9(s, 200, 100,110,115,83,101,114,118,101,114) == 1 &&
               eq9(s, 209, 76,111,99,97,108,69,110,100,80) == 1 &&
               eq5(s, 218, 111,105,110,116,115) == 1) ? 2 :
  // 3: webServiceHttpPort (18)
  (kl == 18 && eq10(s, 200, 119,101,98,83,101,114,118,105,99,101) == 1 &&
               eq8(s, 210, 72,116,116,112,80,111,114,116) == 1) ? 3 :
  // 4: webServiceEnableTls (19)
  (kl == 19 && eq10(s, 200, 119,101,98,83,101,114,118,105,99,101) == 1 &&
               eq9(s, 210, 69,110,97,98,108,101,84,108,115) == 1) ? 4 :
  // 5: enableRecursion (15)
  (kl == 15 && eq6(s, 200, 101,110,97,98,108,101) == 1 &&
               eq9(s, 206, 82,101,99,117,114,115,105,111,110) == 1) ? 5 :
  // 6: recursion (9)
  (kl == 9 && eq9(s, 200, 114,101,99,117,114,115,105,111,110) == 1) ? 6 :
  // 7: qpmLimitRequests (16)
  (kl == 16 && eq8(s, 200, 113,112,109,76,105,109,105,116) == 1 &&
               eq8(s, 208, 82,101,113,117,101,115,116,115) == 1) ? 7 :
  // 8: enableDnssecValidation (22)
  (kl == 22 && eq6(s, 200, 101,110,97,98,108,101) == 1 &&
               eq6(s, 206, 68,110,115,115,101,99) == 1 &&
               eq10(s, 212, 86,97,108,105,100,97,116,105,111,110) == 1) ? 8 :
  // 9: logQueries (10)
  (kl == 10 && eq10(s, 200, 108,111,103,81,117,101,114,105,101,115) == 1) ? 9 :
  // 10: useSoaSerialDateScheme (22)
  (kl == 22 && eq6(s, 200, 117,115,101,83,111,97) == 1 &&
               eq6(s, 206, 83,101,114,105,97,108) == 1 &&
               eq10(s, 212, 68,97,116,101,83,99,104,101,109,101) == 1) ? 10 :
  // 11: tsigKeys (8)
  (kl == 8 && eq8(s, 200, 116,115,105,103,75,101,121,115) == 1) ? 11 :
  // 12: forwarders (10)
  (kl == 10 && eq10(s, 200, 102,111,114,119,97,114,100,101,114,115) == 1) ? 12 :
  0;

// Value expectation per key: 1=str, 2=arr, 3=port(1..65535), 4=bool, 5=int>=0, 6=arr_or_null
fn key_vtype(k: int) -> int =
  (k == 1 || k == 6) ? 1 :
  (k == 2) ? 2 :
  (k == 3) ? 3 :
  (k == 4 || k == 5 || k == 8 || k == 9 || k == 10) ? 4 :
  (k == 7) ? 5 :
  (k == 11 || k == 12) ? 6 : 0;

// Literal char lookup: kind 1="true"(4), 2="false"(5), 3="null"(4)
fn lit_len(k: int) -> int = (k == 2) ? 5 : 4;
fn lit_ch(k: int, idx: int) -> int =
  (k == 1) ? ((idx == 0) ? 116 : (idx == 1) ? 114 : (idx == 2) ? 117 : 101) :
  (k == 2) ? ((idx == 0) ? 102 : (idx == 1) ? 97 : (idx == 2) ? 108 : (idx == 3) ? 115 : 101) :
  ((idx == 0) ? 110 : (idx == 1) ? 117 : (idx == 2) ? 108 : 108);

fn set_err(s: ints) -> ints = wr(s, 100, 1);

// Called when a top-level value finishes (when nest_d == 0)
fn finish_top_val(s: ints, ok: int) -> ints =
  (ok == 0) ? set_err(s) :
  (let s1 = wr(s, 116, 0) in
   let s2 = wr(s1, 104, 4) in
   wr(s2, 105, 0));

// Called when a nested value finishes (when nest_d > 0)
fn finish_nested_val(s: ints) -> ints =
  let d = rd(s, 109) in
  let s1 = wr(s, 116, 0) in
  wr(s1, 320 + d - 1, 2); // array->2 (',' or ']'), obj->4 (',' or '}') via helper below

fn finish_val_common(s: ints) -> ints =
  let d = rd(s, 109) in
  (d == 0) ? finish_top_val(s, 1) :
  (let kind = rd(s, 300 + d - 1) in
   let next_st = (kind == 1) ? 4 : 2 in
   let s1 = wr(s, 116, 0) in
   wr(s1, 320 + d - 1, next_st));

// Finish reading a JSON number token before processing delimiter byte c
fn check_num_complete(s: ints, ns: int, vt: int, neg: int, acc: int, d: int) -> int =
  (ns != 2 && ns != 3 && ns != 5 && ns != 8) ? 0 :
  (d > 0) ? 1 :
  (vt == 3) ? ((neg == 0 && (ns == 2 || ns == 3) && acc >= 1 && acc <= 65535) ? 1 : 0) :
  (vt == 5) ? ((neg == 0 && (ns == 2 || ns == 3) && acc >= 0 && acc < 10000000) ? 1 : 0) :
  0;

// Start a value token (top-level or nested) at byte c
fn start_val(s: ints, c: int) -> ints =
  let d = rd(s, 109) in
  let vt = (d == 0) ? rd(s, 117) : 0 in
  (c == 34) ? (
    (d == 0 && vt != 1) ? set_err(s) :
    (let s1 = wr(s, 107, 1) in
     let s2 = wr(s1, 116, 2) in
     s2)
  ) :
  (c == 123) ? (
    (d == 0 && vt != 0) ? set_err(s) :
    (d >= 8) ? set_err(s) :
    (let s1 = wr(s, 300 + d, 1) in
     let s2 = wr(s1, 320 + d, 0) in
     wr(s2, 109, d + 1))
  ) :
  (c == 91) ? (
    (d == 0 && vt != 2 && vt != 6) ? set_err(s) :
    (d >= 8) ? set_err(s) :
    (let s1 = wr(s, 300 + d, 2) in
     let s2 = wr(s1, 320 + d, 0) in
     wr(s2, 109, d + 1))
  ) :
  (c == 116) ? (
    (d == 0 && vt != 4) ? set_err(s) :
    (let s1 = wr(s, 116, 4) in
     let s2 = wr(s1, 114, 1) in
     wr(s2, 115, 1))
  ) :
  (c == 102) ? (
    (d == 0 && vt != 4) ? set_err(s) :
    (let s1 = wr(s, 116, 4) in
     let s2 = wr(s1, 114, 2) in
     wr(s2, 115, 1))
  ) :
  (c == 110) ? (
    (d == 0 && vt != 6) ? set_err(s) :
    (let s1 = wr(s, 116, 4) in
     let s2 = wr(s1, 114, 3) in
     wr(s2, 115, 1))
  ) :
  (c == 45) ? (
    (d == 0) ? set_err(s) :
    (let s1 = wr(s, 116, 3) in
     let s2 = wr(s1, 112, 1) in
     let s3 = wr(s2, 111, 0) in
     wr(s3, 113, 1))
  ) :
  (c == 48) ? (
    (d == 0 && vt != 5) ? set_err(s) :
    (let s1 = wr(s, 116, 3) in
     let s2 = wr(s1, 112, 0) in
     let s3 = wr(s2, 111, 0) in
     wr(s3, 113, 2))
  ) :
  (c >= 49 && c <= 57) ? (
    (d == 0 && vt != 3 && vt != 5) ? set_err(s) :
    (let s1 = wr(s, 116, 3) in
     let s2 = wr(s1, 112, 0) in
     let s3 = wr(s2, 111, c - 48) in
     wr(s3, 113, 3))
  ) :
  set_err(s);

// Process non-token byte c at current parser position
fn handle_delim(s: ints, c: int) -> ints =
  let d = rd(s, 109) in
  (d == 0) ? (
    let ph = rd(s, 104) in
    (is_ws(c) == 1) ? s :
    (ph == 0) ? ((c == 123) ? (let s1 = wr(s, 104, 1) in wr(s1, 105, 0)) : set_err(s)) :
    (ph == 1) ? (
      (c == 125) ? ((rd(s, 105) == 1) ? set_err(s) : wr(s, 104, 5)) :
      (c == 34) ? (
        let s1 = wr(s, 107, 1) in
        let s2 = wr(s1, 116, 1) in
        wr(s2, 118, 0)
      ) : set_err(s)
    ) :
    (ph == 2) ? ((c == 58) ? wr(s, 104, 3) : set_err(s)) :
    (ph == 3) ? start_val(s, c) :
    (ph == 4) ? (
      (c == 44) ? (let s1 = wr(s, 104, 1) in wr(s1, 105, 1)) :
      (c == 125) ? wr(s, 104, 5) : set_err(s)
    ) :
    // ph == 5: only ws allowed after root '}'
    set_err(s)
  ) : (
    let kind = rd(s, 300 + d - 1) in
    let st = rd(s, 320 + d - 1) in
    (is_ws(c) == 1) ? s :
    (kind == 2) ? (
      // nested array: st 0=val/']', 1=val(after ','), 2=','/']'
      (st == 0) ? (
        (c == 93) ? (let s1 = wr(s, 109, d - 1) in finish_val_common(s1)) :
        start_val(s, c)
      ) :
      (st == 1) ? start_val(s, c) :
      (c == 44) ? wr(s, 320 + d - 1, 1) :
      (c == 93) ? (let s1 = wr(s, 109, d - 1) in finish_val_common(s1)) :
      set_err(s)
    ) : (
      // nested object: st 0=key/'}', 1=key(after ','), 2=':', 3=val, 4=','/'}'
      (st == 0) ? (
        (c == 125) ? (let s1 = wr(s, 109, d - 1) in finish_val_common(s1)) :
        (c == 34) ? (let s1 = wr(s, 107, 1) in wr(s1, 116, 5)) :
        set_err(s)
      ) :
      (st == 1) ? (
        (c == 34) ? (let s1 = wr(s, 107, 1) in wr(s1, 116, 5)) :
        set_err(s)
      ) :
      (st == 2) ? ((c == 58) ? wr(s, 320 + d - 1, 3) : set_err(s)) :
      (st == 3) ? start_val(s, c) :
      (c == 44) ? wr(s, 320 + d - 1, 1) :
      (c == 125) ? (let s1 = wr(s, 109, d - 1) in finish_val_common(s1)) :
      set_err(s)
    )
  );

// Process a byte inside a JSON string (top-level key, nested key, or string value)
fn step_str(s: ints, c: int) -> ints =
  let ins = rd(s, 107) in
  let ur = rd(s, 108) in
  (ur > 0) ? (
    (is_hex(c) == 1) ? wr(s, 108, ur - 1) : set_err(s)
  ) :
  (ins == 2) ? (
    (c == 117) ? (let s1 = wr(s, 107, 1) in wr(s1, 108, 4)) :
    (is_esc_ch(c) == 1) ? wr(s, 107, 1) : set_err(s)
  ) :
  (is_bad_ctrl_str(c) == 1) ? set_err(s) :
  (c == 92) ? wr(s, 107, 2) :
  (c == 34) ? (
    let tm = rd(s, 116) in
    let s1 = wr(s, 107, 0) in
    (tm == 1) ? (
      let kl = rd(s1, 118) in
      let kid = match_key(s1, kl) in
      (kid == 0) ? set_err(s1) :
      (let bit = pow2(kid - 1) in
       let mask = rd(s1, 103) in
       (bit_is_set(mask, bit) == 1) ? set_err(s1) :
       (let s2 = wr(s1, 103, mask + bit) in
        let s3 = wr(s2, 106, kid) in
        let s4 = wr(s3, 117, key_vtype(kid)) in
        let s5 = wr(s4, 116, 0) in
        wr(s5, 104, 2)))
    ) :
    (tm == 5) ? (
      let d = rd(s1, 109) in
      let s2 = wr(s1, 116, 0) in
      wr(s2, 320 + d - 1, 2)
    ) :
    finish_val_common(s1)
  ) :
  (rd(s, 116) == 1) ? (
    let kl = rd(s, 118) in
    (kl >= 30) ? set_err(s) :
    (let s1 = wr(s, 200 + kl, c) in
     wr(s1, 118, kl + 1))
  ) : s;

// Process a byte while in a JSON number token (tm == 3)
fn step_num(s: ints, c: int) -> ints =
  let ns = rd(s, 113) in
  (c == 45) ? (
    (ns == 6) ? wr(s, 113, 7) : set_err(s)
  ) :
  (c == 43) ? (
    (ns == 6) ? wr(s, 113, 7) : set_err(s)
  ) :
  (c == 46) ? (
    (ns == 2 || ns == 3) ? wr(s, 113, 4) : set_err(s)
  ) :
  (c == 101 || c == 69) ? (
    (ns == 2 || ns == 3 || ns == 5) ? wr(s, 113, 6) : set_err(s)
  ) :
  (is_digit(c) == 1) ? (
    (ns == 1) ? wr(s, 113, (c == 48) ? 2 : 3) :
    (ns == 2) ? set_err(s) :
    (ns == 3) ? (
      let acc = rd(s, 111) in
      let nacc = (acc < 10000000) ? (acc * 10 + (c - 48)) : 10000000 in
      wr(s, 111, nacc)
    ) :
    (ns == 4) ? wr(s, 113, 5) :
    (ns == 6 || ns == 7) ? wr(s, 113, 8) :
    s
  ) : (
    let d = rd(s, 109) in
    let ok = check_num_complete(s, ns, rd(s, 117), rd(s, 112), rd(s, 111), d) in
    (ok == 0) ? set_err(s) :
    (let s1 = finish_val_common(s) in
     handle_delim(s1, c))
  );

// Process a byte while in a JSON literal token (tm == 4: true/false/null)
fn step_lit(s: ints, c: int) -> ints =
  let lk = rd(s, 114) in
  let lp = rd(s, 115) in
  let ll = lit_len(lk) in
  (lp < ll) ? (
    (c == lit_ch(lk, lp)) ? wr(s, 115, lp + 1) : set_err(s)
  ) : (
    let s1 = finish_val_common(s) in
    handle_delim(s1, c)
  );

fn step_byte(s: ints, i: int, u: int) -> ints =
  let n = rd(s, 102) in
  (rd(s, 100) != 0 || i >= n) ? s :
  (let c = rd(s, 2000 + i) in
   let ins = rd(s, 107) in
   (ins > 0) ? step_str(s, c) :
   (is_bad_ctrl_out(c) == 1) ? set_err(s) :
   (let tm = rd(s, 116) in
    (tm == 3) ? step_num(s, c) :
    (tm == 4) ? step_lit(s, c) :
    handle_delim(s, c)));

fn validate_buf(s: ints, n: int) -> ints =
  (n <= 0) ? set_err(s) :
  (let s0 = wr(s, 100, 0) in
   let s1 = wr(s0, 101, 0) in
   let s2 = wr(s1, 102, n) in
   let s3 = wr(s2, 103, 0) in
   let s4 = wr(s3, 104, 0) in
   let s5 = wr(s4, 105, 0) in
   let s6 = wr(s5, 106, 0) in
   let s7 = wr(s6, 107, 0) in
   let s8 = wr(s7, 108, 0) in
   let s9 = wr(s8, 109, 0) in
   let s10 = wr(s9, 111, 0) in
   let s11 = wr(s10, 112, 0) in
   let s12 = wr(s11, 113, 0) in
   let s13 = wr(s12, 114, 0) in
   let s14 = wr(s13, 115, 0) in
   let s15 = wr(s14, 116, 0) in
   let s16 = wr(s15, 117, 0) in
   let s17 = wr(s16, 118, 0) in
   let s18 = iterate(step_byte, n, s17, 0) in
   (rd(s18, 100) != 0) ? s18 :
   (rd(s18, 107) != 0) ? set_err(s18) :
   (rd(s18, 109) != 0) ? set_err(s18) :
   (rd(s18, 116) != 0) ? set_err(s18) :
   (rd(s18, 104) != 5) ? set_err(s18) : s18);

fn run_tc(s: ints, id: int, n: int, expect_ok: int) -> ints =
  let s1 = validate_buf(s, n) in
  let got_ok = (rd(s1, 100) == 0) ? 1 : 0 in
  let pass = (got_ok == expect_ok) ? 1 : 0 in
  wr(s1, 16 + id, pass);

// Byte writers for concise test construction into s[2000..]
fn b1(s: ints, p: int, c0: int) -> ints = wr(s, 2000 + p, c0);
fn b2(s: ints, p: int, c0: int, c1: int) -> ints = b1(b1(s, p, c0), p+1, c1);
fn b3(s: ints, p: int, c0: int, c1: int, c2: int) -> ints = b1(b2(s, p, c0, c1), p+2, c2);
fn b4(s: ints, p: int, c0: int, c1: int, c2: int, c3: int) -> ints =
  b2(b2(s, p, c0, c1), p+2, c2, c3);
fn b5(s: ints, p: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> ints =
  b1(b4(s, p, c0, c1, c2, c3), p+4, c4);
fn b6(s: ints, p: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> ints =
  b2(b4(s, p, c0, c1, c2, c3), p+4, c4, c5);
fn b8(s: ints, p: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> ints =
  b4(b4(s, p, c0, c1, c2, c3), p+4, c4, c5, c6, c7);

// Key writers (quote + key + quote + ':')
fn pk_dom(s: ints, p: int) -> ints =
  // "dnsServerDomain": (18 B)
  b2(b6(b5(b5(s, p, 34,100,110,115,83), p+5, 101,114,118,101,114), p+10, 68,111,109,97,105,110), p+16, 34,58);
fn pk_ep(s: ints, p: int) -> ints =
  // "dnsServerLocalEndPoints": (26 B)
  b2(b6(b6(b6(b6(s, p, 34,100,110,115,83,101), p+6, 114,118,101,114,76,111), p+12, 99,97,108,69,110,100), p+18, 80,111,105,110,116,115), p+24, 34,58);
fn pk_port(s: ints, p: int) -> ints =
  // "webServiceHttpPort": (21 B)
  b3(b6(b6(b6(s, p, 34,119,101,98,83,101), p+6, 114,118,105,99,101,72), p+12, 116,116,112,80,111,114), p+18, 116,34,58);
fn pk_tls(s: ints, p: int) -> ints =
  // "webServiceEnableTls": (22 B)
  b4(b6(b6(b6(s, p, 34,119,101,98,83,101), p+6, 114,118,105,99,101,69), p+12, 110,97,98,108,101,84), p+18, 108,115,34,58);
fn pk_erec(s: ints, p: int) -> ints =
  // "enableRecursion": (18 B)
  b6(b6(b6(s, p, 34,101,110,97,98,108), p+6, 101,82,101,99,117,114), p+12, 115,105,111,110,34,58);
fn pk_rec(s: ints, p: int) -> ints =
  // "recursion": (12 B)
  b6(b6(s, p, 34,114,101,99,117,114), p+6, 115,105,111,110,34,58);
fn pk_qpm(s: ints, p: int) -> ints =
  // "qpmLimitRequests": (19 B)
  b1(b6(b6(b6(s, p, 34,113,112,109,76,105), p+6, 109,105,116,82,101,113), p+12, 117,101,115,116,115,34), p+18, 58);
fn pk_dnssec(s: ints, p: int) -> ints =
  // "enableDnssecValidation": (25 B)
  b1(b6(b6(b6(b6(s, p, 34,101,110,97,98,108), p+6, 101,68,110,115,115,101), p+12, 99,86,97,108,105,100), p+18, 97,116,105,111,110,34), p+24, 58);
fn pk_logq(s: ints, p: int) -> ints =
  // "logQueries": (13 B)
  b1(b6(b6(s, p, 34,108,111,103,81,117), p+6, 101,114,105,101,115,34), p+12, 58);
fn pk_soa(s: ints, p: int) -> ints =
  // "useSoaSerialDateScheme": (25 B)
  b1(b6(b6(b6(b6(s, p, 34,117,115,101,83,111), p+6, 97,83,101,114,105,97), p+12, 108,68,97,116,101,83), p+18, 99,104,101,109,101,34), p+24, 58);
fn pk_tsig(s: ints, p: int) -> ints =
  // "tsigKeys": (11 B)
  b5(b6(s, p, 34,116,115,105,103,75), p+6, 101,121,115,34,58);
fn pk_fwd(s: ints, p: int) -> ints =
  // "forwarders": (13 B)
  b1(b6(b6(s, p, 34,102,111,114,119,97), p+6, 114,100,101,114,115,34), p+12, 58);

// Helper value writers
fn pv_true(s: ints, p: int) -> ints = b4(s, p, 116,114,117,101);
fn pv_false(s: ints, p: int) -> ints = b5(s, p, 102,97,108,115,101);
fn pv_null(s: ints, p: int) -> ints = b4(s, p, 110,117,108,108);
fn pv_str_a(s: ints, p: int) -> ints = b3(s, p, 34,97,34); // "a"
fn pv_earr(s: ints, p: int) -> ints = b2(s, p, 91,93); // []

// Batch 1: T0..T15 (valid cases)
fn run_b1(s: ints) -> ints =
  // T0: empty object {} -> PASS
  let s1 = run_tc(b2(s, 0, 123, 125), 0, 2, 1) in
  // T1: {"dnsServerDomain":"a"} -> PASS (1+18+3+1=23)
  let s2 = run_tc(b1(pv_str_a(pk_dom(b1(s1, 0, 123), 1), 19), 22, 125), 1, 23, 1) in
  // T2: {"dnsServerLocalEndPoints":["a"]} -> PASS (1+26+5+1=33)
  let s3 = run_tc(b1(b1(pv_str_a(b1(pk_ep(b1(s2, 0, 123), 1), 27, 91), 28), 31, 93), 32, 125), 2, 33, 1) in
  // T3: {"dnsServerLocalEndPoints":[]} -> PASS (1+26+2+1=30)
  let s4 = run_tc(b1(pv_earr(pk_ep(b1(s3, 0, 123), 1), 27), 29, 125), 3, 30, 1) in
  // T4: {"webServiceHttpPort":5380} -> PASS (1+21+4+1=27)
  let s5 = run_tc(b1(b4(pk_port(b1(s4, 0, 123), 1), 22, 53,51,56,48), 26, 125), 4, 27, 1) in
  // T5: {"webServiceHttpPort":1} -> PASS (1+21+1+1=24)
  let s6 = run_tc(b1(b1(pk_port(b1(s5, 0, 123), 1), 22, 49), 23, 125), 5, 24, 1) in
  // T6: {"webServiceHttpPort":65535} -> PASS (1+21+5+1=28)
  let s7 = run_tc(b1(b5(pk_port(b1(s6, 0, 123), 1), 22, 54,53,53,51,53), 27, 125), 6, 28, 1) in
  // T7: {"webServiceEnableTls":true} -> PASS (1+22+4+1=28)
  let s8 = run_tc(b1(pv_true(pk_tls(b1(s7, 0, 123), 1), 23), 27, 125), 7, 28, 1) in
  // T8: {"webServiceEnableTls":false} -> PASS (1+22+5+1=29)
  let s9 = run_tc(b1(pv_false(pk_tls(b1(s8, 0, 123), 1), 23), 28, 125), 8, 29, 1) in
  // T9: {"enableRecursion":true} -> PASS (1+18+4+1=24)
  let s10 = run_tc(b1(pv_true(pk_erec(b1(s9, 0, 123), 1), 19), 23, 125), 9, 24, 1) in
  // T10: {"recursion":"a"} -> PASS (1+12+3+1=17)
  let s11 = run_tc(b1(pv_str_a(pk_rec(b1(s10, 0, 123), 1), 13), 16, 125), 10, 17, 1) in
  // T11: {"qpmLimitRequests":0} -> PASS (1+19+1+1=22)
  let s12 = run_tc(b1(b1(pk_qpm(b1(s11, 0, 123), 1), 20, 48), 21, 125), 11, 22, 1) in
  // T12: {"qpmLimitRequests":1000} -> PASS (1+19+4+1=25)
  let s13 = run_tc(b1(b4(pk_qpm(b1(s12, 0, 123), 1), 20, 49,48,48,48), 24, 125), 12, 25, 1) in
  // T13: {"enableDnssecValidation":true} -> PASS (1+25+4+1=31)
  let s14 = run_tc(b1(pv_true(pk_dnssec(b1(s13, 0, 123), 1), 26), 30, 125), 13, 31, 1) in
  // T14: {"logQueries":false} -> PASS (1+13+5+1=20)
  let s15 = run_tc(b1(pv_false(pk_logq(b1(s14, 0, 123), 1), 14), 19, 125), 14, 20, 1) in
  // T15: {"useSoaSerialDateScheme":true} -> PASS (1+25+4+1=31)
  run_tc(b1(pv_true(pk_soa(b1(s15, 0, 123), 1), 26), 30, 125), 15, 31, 1);

// Batch 2: T16..T29 (more valid cases + nested JSON + escapes + whitespace)
fn run_b2(s: ints) -> ints =
  // T16: {"tsigKeys":[]} -> PASS (1+11+2+1=15)
  let s1 = run_tc(b1(pv_earr(pk_tsig(b1(s, 0, 123), 1), 12), 14, 125), 16, 15, 1) in
  // T17: {"tsigKeys":null} -> PASS (1+11+4+1=17)
  let s2 = run_tc(b1(pv_null(pk_tsig(b1(s1, 0, 123), 1), 12), 16, 125), 17, 17, 1) in
  // T18: {"forwarders":[]} -> PASS (1+13+2+1=17)
  let s3 = run_tc(b1(pv_earr(pk_fwd(b1(s2, 0, 123), 1), 14), 16, 125), 18, 17, 1) in
  // T19: {"forwarders":null} -> PASS (1+13+4+1=19)
  let s4 = run_tc(b1(pv_null(pk_fwd(b1(s3, 0, 123), 1), 14), 18, 125), 19, 19, 1) in
  // T20: {"forwarders":[{"a":1,"b":true,"c":null,"d":-2.5e+1}]} -> PASS
  let t20a = b1(pk_fwd(b1(s4, 0, 123), 1), 14, 91) in
  let t20b = b8(t20a, 15, 123,34,97,34,58,49,44,34) in
  let t20c = b8(t20b, 23, 98,34,58,116,114,117,101,44) in
  let t20d = b8(t20c, 31, 34,99,34,58,110,117,108,108) in
  let t20e = b8(t20d, 39, 44,34,100,34,58,45,50,46) in
  let t20f = b6(t20e, 47, 53,101,43,49,125,93) in
  let s5 = run_tc(b1(t20f, 53, 125), 20, 54, 1) in
  // T21: multiple keys {"logQueries":true,"qpmLimitRequests":10} -> PASS (1+13+4+1+19+2+1=41)
  let t21a = b1(pv_true(pk_logq(b1(s5, 0, 123), 1), 14), 18, 44) in
  let s6 = run_tc(b1(b2(pk_qpm(t21a, 19), 38, 49,48), 40, 125), 21, 41, 1) in
  // T22: CRLF + spaces whitespace around {} -> PASS ( \r\n { \t } \r\n )
  let s7 = run_tc(b8(s6, 0, 32,13,10,123,9,125,13,10), 22, 8, 1) in
  // T23: string escape \" \\ \/ \n \u0041 -> PASS {"dnsServerDomain":"\"\\\/\n\u0041"}
  let t23a = b8(pk_dom(b1(s7, 0, 123), 1), 19, 34,92,34,92,92,92,47,92) in
  let t23b = b8(t23a, 27, 110,92,117,48,48,52,49,34) in
  let s8 = run_tc(b1(t23b, 35, 125), 23, 36, 1) in
  // T24: empty string value {"recursion":""} -> PASS (1+12+2+1=16)
  let s9 = run_tc(b1(b2(pk_rec(b1(s8, 0, 123), 1), 13, 34,34), 15, 125), 24, 16, 1) in
  // T25: nested empty obj in array {"tsigKeys":[{}]} -> PASS (1+11+4+1=17)
  let s10 = run_tc(b1(b4(pk_tsig(b1(s9, 0, 123), 1), 12, 91,123,125,93), 16, 125), 25, 17, 1) in
  // T26: nested array in array {"forwarders":[[]]} -> PASS (1+13+4+1=19)
  let s11 = run_tc(b1(b4(pk_fwd(b1(s10, 0, 123), 1), 14, 91,91,93,93), 18, 125), 26, 19, 1) in
  // T27: unknown top-level key {"foo":1} -> FAIL
  let s12 = run_tc(b8(s11, 0, 123,34,102,111,111,34,58,49), 27, 9, 0) in
  // T28: unknown top-level key complete {"foo":1} -> FAIL
  let s13 = run_tc(b1(b8(s12, 0, 123,34,102,111,111,34,58,49), 8, 125), 28, 9, 0) in
  // T29: duplicate top-level key {"logQueries":true,"logQueries":false} -> FAIL
  let t29a = b1(pv_true(pk_logq(b1(s13, 0, 123), 1), 14), 18, 44) in
  run_tc(b1(pv_false(pk_logq(t29a, 19), 32), 37, 125), 29, 38, 0);

// Batch 3: T30..T43 (all negative / edge-case rejections)
fn run_b3(s: ints) -> ints =
  // T30: trailing comma in root object {"logQueries":true,} -> FAIL
  let s1 = run_tc(b2(pv_true(pk_logq(b1(s, 0, 123), 1), 14), 18, 44,125), 30, 20, 0) in
  // T31: trailing comma in array {"forwarders":["a",]} -> FAIL
  let t31a = pv_str_a(b1(pk_fwd(b1(s1, 0, 123), 1), 14, 91), 15) in
  let s2 = run_tc(b3(t31a, 18, 44,93,125), 31, 21, 0) in
  // T32: trailing comma in nested object {"tsigKeys":[{"a":1,}]} -> FAIL
  let t32a = b8(pk_tsig(b1(s2, 0, 123), 1), 12, 91,123,34,97,34,58,49,44) in
  let s3 = run_tc(b3(t32a, 20, 125,93,125), 32, 23, 0) in
  // T33: port 0 -> FAIL {"webServiceHttpPort":0}
  let s4 = run_tc(b1(b1(pk_port(b1(s3, 0, 123), 1), 22, 48), 23, 125), 33, 24, 0) in
  // T34: port 65536 -> FAIL {"webServiceHttpPort":65536}
  let s5 = run_tc(b1(b5(pk_port(b1(s4, 0, 123), 1), 22, 54,53,53,51,54), 27, 125), 34, 28, 0) in
  // T35: negative qpmLimitRequests -> FAIL {"qpmLimitRequests":-1}
  let s6 = run_tc(b1(b2(pk_qpm(b1(s5, 0, 123), 1), 20, 45,49), 22, 125), 35, 23, 0) in
  // T36: wrong type for bool {"enableRecursion":"a"} -> FAIL
  let s7 = run_tc(b1(pv_str_a(pk_erec(b1(s6, 0, 123), 1), 19), 22, 125), 36, 23, 0) in
  // T37: wrong type for string {"recursion":true} -> FAIL
  let s8 = run_tc(b1(pv_true(pk_rec(b1(s7, 0, 123), 1), 13), 17, 125), 37, 18, 0) in
  // T38: wrong type for array {"dnsServerLocalEndPoints":null} -> FAIL
  let s9 = run_tc(b1(pv_null(pk_ep(b1(s8, 0, 123), 1), 27), 31, 125), 38, 32, 0) in
  // T39: control byte inside string {"recursion":"\n raw"} (0x0A raw) -> FAIL
  let s10 = run_tc(b1(b3(pk_rec(b1(s9, 0, 123), 1), 13, 34,10,34), 16, 125), 39, 17, 0) in
  // T40: control byte outside string {\x01} -> FAIL
  let s11 = run_tc(b3(s10, 0, 123,1,125), 40, 3, 0) in
  // T41: root array [] instead of root object -> FAIL
  let s12 = run_tc(b2(s11, 0, 91,93), 41, 2, 0) in
  // T42: trailing garbage after root object {}x -> FAIL
  let s13 = run_tc(b3(s12, 0, 123,125,120), 42, 3, 0) in
  // T43: unclosed root object { -> FAIL
  run_tc(b1(s13, 0, 123), 43, 1, 0);

fn sum_pass(s: ints, i: int, u: int) -> ints =
  let p = rd(s, 16 + i) in
  let v5 = rd(s, 5) in
  wr(s, 5, v5 + p);

fn main(a: ints) -> ints =
  let s1 = run_b1(a) in
  let s2 = run_b2(s1) in
  let s3 = run_b3(s2) in
  let s4 = wr(s3, 5, 0) in
  let s5 = iterate(sum_pass, 44, s4, 0) in
  let pass_cnt = rd(s5, 5) in
  let fail_cnt = 44 - pass_cnt in
  let all_ok = (pass_cnt == 44 && fail_cnt == 0) ? 1 : 0 in
  // MAGIC = 0x54444e53 = 1413762643 ("TDNS")
  let s6 = wr(s5, 0, 1413762643) in
  let s7 = wr(s6, 1, pass_cnt) in
  let s8 = wr(s7, 2, fail_cnt) in
  let s9 = wr(s8, 3, 44) in
  wr(s9, 4, all_ok);
