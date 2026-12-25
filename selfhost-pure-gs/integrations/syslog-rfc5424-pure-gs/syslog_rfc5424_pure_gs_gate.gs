// Standalone Pure-GS Zero-Libc Strict RFC 5424 Syslog Parser/Serializer + Secret Redactor & Log-Injection Sanitizer Gate
// Subsystem: selfhost-pure-gs/integrations/syslog-rfc5424-pure-gs/syslog_rfc5424_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Strict single-use linear `s:ints` (zero recursion, refcount == 1 per `ints` binding,
// reads and branches happen only on function parameters `s:ints`).
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : raw input message / fixture byte buffer
//   s[1024..2047] : serialized / scrubbed output byte buffer
//   s[2048..3071] : secondary expected / round-trip byte buffer
//   s[3080..3117] : parser/serializer/scrubber state registers
//     3080 = ok, 3081 = err, 3082 = pri, 3083 = facility, 3084 = severity, 3085 = version
//     3086..3087 = ts off, len
//     3088..3089 = host off, len
//     3090..3091 = app off, len
//     3092..3093 = proc off, len
//     3094..3095 = msgid off, len
//     3096..3097 = sd off, len
//     3098 = sd_count, 3099 = sd_param_count
//     3100..3101 = msg off, len
//     3102 = has_bom
//     3103 = cur (parse cursor)
//     3104 = state / mode
//     3105 = param_state (SD parsing)
//     3106 = esc_flag (SD parsing)
//     3107 = sd_err
//     3108 = scrub_skip (scrubber cursor skip)
//     3109 = ser_len
//     3110 = scrub_len
//     3111 = redacted_count
//     3112 = sanitized_count
//     3113 = scrub_mode (0=normal, 1=mask_val, 2=ansi_csi, 3=priv_key)
//     3114 = match_flag
//     3115 = ser_ok
//     3116 = parse_ok_agg
//     3117 = scrub_ok_agg
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, ser_ok, scrub_ok, magic=1398362933)
//   s[7944..7979] : per-check PASS(1)/FAIL(0) flags for checks 1..36


fn r(s:ints, i:int) -> int = ints_get(s, i, 0);

fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);

fn zero_range(s:ints, base:int, n:int) -> ints = n <= 0 ? s : iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));

fn copy_range(s:ints, src:int, dst:int, n:int) -> ints = n <= 0 ? s : iterate(copy_step, n, s, src, dst);

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;

fn to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

fn is_ctrl(c:int) -> int = ((c >= 0 && c < 32) || c == 127) ? 1 : 0;

fn is_delim(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13 || c == 38 || c == 59 || c == 34 || c == 39 || c == 44 || c == 93 || c == 125) ? 1 : 0;

// Byte writer helpers (chained single-use linear s:ints)

fn pb(s:ints, p:int, v:int) -> ints = w(s, p, v);

fn p2(s:ints, p:int, a:int, b:int) -> ints = pb(pb(s, p, a), p + 1, b);

fn p4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = p2(p2(s, p, a, b), p + 2, c, d);

fn p6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = p2(p4(s, p, a, b, c, d), p + 4, e, f);

fn p8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = p4(p4(s, p, a, b, c, d), p + 4, e, f, g, h);

// Check helper: store 1/0 into s[7944 + idx - 1]

fn rec_chk(s:ints, idx:int, ok:int) -> ints = w(s, 7943 + idx, ok != 0 ? 1 : 0);

// Compare byte slices s[a..a+n) vs s[b..b+n)

fn cmp_step(s:ints, i:int, a:int, b:int) -> ints =
  r(s, a + i) == r(s, b + i) ? s : w(s, 3114, 0);

fn cmp_eq(s:ints, a:int, b:int, n:int) -> ints =
  iterate(cmp_step, n, w(s, 3114, 1), a, b);

// Case-insensitive match of s[pos..pos+len) against pattern at s[pat..pat+len)

fn match_ci_step(s:ints, i:int, pos:int, pat:int) -> ints =
  to_lower(r(s, pos + i)) == to_lower(r(s, pat + i)) ? s : w(s, 3114, 0);

fn match_ci(s:ints, pos:int, end:int, pat:int, n:int) -> ints =
  pos + n > end ? w(s, 3114, 0) : iterate(match_ci_step, n, w(s, 3114, 1), pos, pat);

// Check if byte range contains substring pattern (sets s[3114] = 1 if found)

fn match_ci_check_inner(s:ints, i:int, a:int, b:int) -> ints =
  to_lower(r(s, a + i)) == to_lower(r(s, b + i)) ? s : w(s, 3115, 0);

fn match_ci_fin(s:ints) -> ints =
  r(s, 3115) != 0 ? w(s, 3114, 1) : s;

fn match_ci_check(s:ints, a:int, b:int, plen:int) -> ints =
  match_ci_fin(iterate(match_ci_check_inner, plen, w(s, 3115, 1), a, b));

fn contains_step(s:ints, i:int, base:int, pat:int, plen:int) -> ints =
  r(s, 3114) != 0 ? s : match_ci_check(s, base + i, pat, plen);

fn contains_ci(s:ints, base:int, len:int, pat:int, plen:int) -> ints =
  plen <= 0 || plen > len ? w(s, 3114, 0) :
  iterate(contains_step, len - plen + 1, w(s, 3114, 0), base, pat, plen);

// Reset parser registers

fn parse_reset(s:ints) -> ints = zero_range(s, 3080, 29);

// Scan PRI: expects '<' + 1..3 digits (no leading zero unless single '0') + '>'

fn scan_pri_digit(s:ints, i:int, base:int, max_end:int) -> ints =
  r(s, 3081) != 0 ? s :
  (r(s, 3104) != 0 ? s :
   (base + i >= max_end ? w(s, 3081, 1) :
    (r(s, base + i) == 62 ?
      (i == 0 ? w(s, 3081, 1) : w(w(s, 3104, 1), 3103, base + i + 1)) :
     (is_digit(r(s, base + i)) == 0 ? w(s, 3081, 1) :
      ((i == 1 && r(s, base) == 48) ? w(s, 3081, 2) :
       (i >= 3 ? w(s, 3081, 3) :
        w(s, 3082, r(s, 3082) * 10 + (r(s, base + i) - 48))))))));

fn parse_pri_fin(s:ints) -> ints =
  r(s, 3081) != 0 || r(s, 3104) == 0 ? w(s, 3081, r(s, 3081) == 0 ? 1 : r(s, 3081)) :
  (r(s, 3082) < 0 || r(s, 3082) > 191 ? w(s, 3081, 4) :
   w(w(s, 3083, r(s, 3082) / 8), 3084, r(s, 3082) % 8));

// Parse VERSION: must be single '1' followed by SP (32)

fn parse_pri(s:ints, base:int, len:int) -> ints =
  len < 4 || r(s, base) != 60 ? w(s, 3081, 1) :
  parse_pri_fin(iterate(scan_pri_digit, 5, w(s, 3104, 0), base + 1, base + len));

fn parse_ver(s:ints, base:int, len:int) -> ints =
  r(s, 3081) != 0 ? s :
  (r(s, 3103) + 2 > base + len ? w(s, 3081, 5) :
   (r(s, r(s, 3103)) != 49 || r(s, r(s, 3103) + 1) != 32 ? w(s, 3081, 6) :
    w(w(s, 3085, 1), 3103, r(s, 3103) + 2)));

// Scan one space-delimited header token into (off_reg, len_reg)

fn tok_step(s:ints, i:int, start:int, end:int) -> ints =
  r(s, 3104) != 0 || r(s, 3081) != 0 ? s :
  (start + i >= end ? w(s, 3104, 2) :
   (r(s, start + i) == 32 ? w(w(s, 3104, 1), 3103, start + i) :
    (is_ctrl(r(s, start + i)) != 0 ? w(s, 3081, 7) : s)));

fn parse_tok_fin(s:ints, off_reg:int, len_reg:int, req_sp:int, end:int) -> ints =
  r(s, 3081) != 0 ? s :
  (r(s, 3104) == 1 ?
    (r(s, 3103) == r(s, off_reg) ? w(s, 3081, 8) :
     w(w(s, len_reg, r(s, 3103) - r(s, off_reg)), 3103, r(s, 3103) + 1)) :
   (req_sp != 0 ? w(s, 3081, 9) :
    (end == r(s, off_reg) ? w(s, 3081, 8) :
     w(w(s, len_reg, end - r(s, off_reg)), 3103, end))));

// Parse STRUCTURED-DATA

fn parse_tok(s:ints, base:int, len:int, off_reg:int, len_reg:int, req_sp:int) -> ints =
  r(s, 3081) != 0 ? s :
  parse_tok_fin(
    iterate(tok_step, (base + len) - r(s, 3103) + 1, w(w(s, 3104, 0), off_reg, r(s, 3103)), r(s, 3103), base + len),
    off_reg, len_reg, req_sp, base + len);

fn sd_char(s:ints, pos:int, c:int) -> ints =
  r(s, 3105) == 0 ?
    (c == 91 ? w(w(s, 3105, 1), 3098, r(s, 3098) + 1) :
     (c == 32 ? w(w(s, 3104, 1), 3103, pos) :
      w(s, 3081, 11))) :
  (r(s, 3105) == 1 ?
    (c == 93 ? w(s, 3105, 0) :
     (c == 32 ? w(s, 3105, 2) :
      (is_ctrl(c) != 0 ? w(s, 3081, 12) : s))) :
  (r(s, 3105) == 2 ?
    (c == 61 ? w(s, 3105, 3) :
     (c == 93 ? w(s, 3105, 0) :
      (is_ctrl(c) != 0 ? w(s, 3081, 12) : s))) :
  (r(s, 3105) == 3 ?
    (c == 34 ? w(w(s, 3105, 4), 3106, 0) : w(s, 3081, 13)) :
  (r(s, 3105) == 4 ?
    (r(s, 3106) != 0 ?
      ((c == 34 || c == 92 || c == 93) ? w(s, 3106, 0) : w(s, 3081, 14)) :
     (c == 92 ? w(s, 3106, 1) :
      (c == 34 ? w(w(s, 3105, 5), 3099, r(s, 3099) + 1) :
       (is_ctrl(c) != 0 ? w(s, 3081, 12) : s)))) :
  (c == 93 ? w(s, 3105, 0) :
   (c == 32 ? w(s, 3105, 2) : w(s, 3081, 15)))))));

fn sd_step(s:ints, i:int, start:int, end:int) -> ints =
  r(s, 3104) != 0 || r(s, 3081) != 0 ? s :
  (start + i >= end ?
    (r(s, 3105) != 0 ? w(s, 3081, 10) : w(w(s, 3104, 2), 3103, end)) :
   sd_char(s, start + i, r(s, start + i)));

fn parse_sd_fin(s:ints) -> ints =
  r(s, 3081) != 0 ? s :
  (r(s, 3105) != 0 ? w(s, 3081, 10) :
   (r(s, 3104) == 1 ?
     w(w(s, 3097, r(s, 3103) - r(s, 3096)), 3103, r(s, 3103) + 1) :
    w(s, 3097, r(s, 3103) - r(s, 3096))));

// Scan MSG for UTF-8 BOM (EF BB BF) and reject raw control chars

fn parse_sd(s:ints, base:int, len:int) -> ints =
  r(s, 3081) != 0 ? s :
  (r(s, 3103) >= base + len ? w(s, 3081, 10) :
   (r(s, r(s, 3103)) == 45 ?
     (r(s, 3103) + 1 == base + len ?
       w(w(w(s, 3096, r(s, 3103)), 3097, 1), 3103, base + len) :
      (r(s, r(s, 3103) + 1) == 32 ?
        w(w(w(s, 3096, r(s, 3103)), 3097, 1), 3103, r(s, 3103) + 2) :
       w(s, 3081, 11))) :
    (r(s, r(s, 3103)) != 91 ? w(s, 3081, 11) :
     parse_sd_fin(
       iterate(sd_step, (base + len) - r(s, 3103) + 1,
               w(w(w(w(s, 3104, 0), 3105, 0), 3106, 0), 3096, r(s, 3103)),
               r(s, 3103), base + len)))));

fn msg_ctrl_step(s:ints, i:int, start:int) -> ints =
  r(s, 3081) != 0 ? s :
  (is_ctrl(r(s, start + i)) != 0 ? w(s, 3081, 16) : s);

fn parse_msg_fin(s:ints, start:int, mlen:int) -> ints =
  r(s, 3081) != 0 ? s :
  (mlen >= 3 && r(s, start) == 239 && r(s, start + 1) == 187 && r(s, start + 2) == 191 ?
    w(w(s, 3102, 1), 3080, 1) :
   w(w(s, 3102, 0), 3080, 1));

// Full RFC 5424 parser on s[base..base+len)

fn parse_msg_nonempty(s:ints, start:int, mlen:int) -> ints =
  parse_msg_fin(
    iterate(msg_ctrl_step, mlen,
            w(w(s, 3100, start), 3101, mlen), start),
    start, mlen);

fn parse_msg(s:ints, base:int, len:int) -> ints =
  r(s, 3081) != 0 ? s :
  (r(s, 3103) >= base + len ?
    w(w(w(s, 3100, r(s, 3103)), 3101, 0), 3080, 1) :
   parse_msg_nonempty(s, r(s, 3103), (base + len) - r(s, 3103)));

fn syslog_parse(s:ints, base:int, len:int) -> ints =
  parse_msg(
    parse_sd(
      parse_tok(
        parse_tok(
          parse_tok(
            parse_tok(
              parse_tok(
                parse_ver(
                  parse_pri(parse_reset(s), base, len),
                  base, len),
                base, len, 3086, 3087, 1),
              base, len, 3088, 3089, 1),
            base, len, 3090, 3091, 1),
          base, len, 3092, 3093, 1),
        base, len, 3094, 3095, 1),
      base, len),
    base, len);

// Serializer: 4 parameters (s, dst_off, fac, sev)

fn ser_emit_digits(s:ints, p:int, pri:int) -> ints =
  pri >= 100 ?
    p4(s, p, 48 + (pri / 100), 48 + ((pri / 10) % 10), 48 + (pri % 10), 62) :
  (pri >= 10 ?
    p2(p2(s, p, 48 + (pri / 10), 48 + (pri % 10)), p + 2, 62, 0) :
   p2(s, p, 48 + pri, 62));

fn pri_digit_len(pri:int) -> int = pri >= 100 ? 3 : (pri >= 10 ? 2 : 1);

fn ser_append_fin(s:ints, len_reg:int, add_sp:int) -> ints =
  add_sp != 0 ?
    w(w(s, 1024 + r(s, 3109) + r(s, len_reg), 32), 3109, r(s, 3109) + r(s, len_reg) + 1) :
   w(s, 3109, r(s, 3109) + r(s, len_reg));

fn ser_append_field(s:ints, off_reg:int, len_reg:int, add_sp:int) -> ints =
  ser_append_fin(copy_range(s, r(s, off_reg), 1024 + r(s, 3109), r(s, len_reg)), len_reg, add_sp);

fn ser_msg_tail(s:ints) -> ints =
  r(s, 3101) <= 0 ? s :
  ser_append_field(
    w(w(s, 1024 + r(s, 3109), 32), 3109, r(s, 3109) + 1),
    3100, 3101, 0);

// Redaction & Log-Injection Sanitizer pattern staging: s[3120..3199]

fn ser_fields(s:ints) -> ints =
  ser_msg_tail(
    ser_append_field(
      ser_append_field(
        ser_append_field(
          ser_append_field(
            ser_append_field(
              ser_append_field(s, 3086, 3087, 1),
              3088, 3089, 1),
            3090, 3091, 1),
          3092, 3093, 1),
        3094, 3095, 1),
      3096, 3097, 0));

fn ser_body(s:ints, dst_off:int, pri:int) -> ints =
  ser_fields(
    p2(ser_emit_digits(s, dst_off + 1, pri), dst_off + 1 + pri_digit_len(pri) + 1, 49, 32));

fn syslog_serialize(s:ints, dst_off:int, fac:int, sev:int) -> ints =
  (fac < 0 || fac > 23 || sev < 0 || sev > 7) ? w(s, 3115, 0) :
  ser_body(
    w(w(w(s, 3109, 1 + pri_digit_len(fac * 8 + sev) + 3), 3115, 1), dst_off, 60),
    dst_off, fac * 8 + sev);

fn stage_pats2(s:ints) -> ints =
  p2(p8(p4(s,
    3176, 105, 110, 32, 0),
    3180, 91, 82, 69, 68, 65, 67, 84, 69),
    3188, 68, 93);

fn stage_pats(s:ints) -> ints =
  stage_pats2(p8(p8(p8(p8(p8(p8(p8(s,
    3120, 98, 101, 97, 114, 101, 114, 32, 0),
    3128, 97, 112, 105, 95, 107, 101, 121, 61),
    3136, 112, 97, 115, 115, 119, 111, 114, 100),
    3144, 61, 0, 0, 0, 116, 111, 107, 101),
    3152, 110, 61, 0, 0, 120, 45, 97, 112),
    3160, 105, 45, 107, 101, 121, 58, 0, 0),
    3168, 45, 45, 45, 45, 45, 98, 101, 103));

fn emit_redacted(s:ints, dst:int) -> ints =
  w(w(copy_range(s, 3180, dst + r(s, 3110), 10), 3110, r(s, 3110) + 10), 3111, r(s, 3111) + 1);

fn emit_char(s:ints, dst:int, c:int) -> ints =
  w(w(s, dst + r(s, 3110), c), 3110, r(s, 3110) + 1);

fn scrub_reset(s:ints) -> ints =
  w(w(w(w(w(s, 3108, 0), 3110, 0), 3111, 0), 3112, 0), 3113, 0);

fn add_len7(s:ints) -> ints = w(s, 3110, r(s, 3110) + 7);

fn add_len8(s:ints) -> ints = w(s, 3110, r(s, 3110) + 8);

fn add_len9(s:ints) -> ints = w(s, 3110, r(s, 3110) + 9);

fn add_len6(s:ints) -> ints = w(s, 3110, r(s, 3110) + 6);

fn add_len10_sp(s:ints) -> ints = w(s, 3110, r(s, 3110) + 10);

fn scrub_after_pk(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  r(s, 3114) != 0 ?
    w(emit_redacted(s, dst), 3113, 3) :
  emit_char(s, dst, c);

fn scrub_check_pk(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  scrub_after_pk(match_ci(s, pos, end, 3168, 11), pos, end, dst, c);

fn scrub_after_xapi(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  r(s, 3114) != 0 ?
    w(w(emit_redacted(add_len10_sp(copy_range(s, pos, dst + r(s, 3110), 10)), dst), 3113, 1), 3108, 10) :
  scrub_check_pk(s, pos, end, dst, c);

fn scrub_check_xapi(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  scrub_after_xapi(match_ci(s, pos, end, 3156, 10), pos, end, dst, c);

fn scrub_after_tok(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  r(s, 3114) != 0 ?
    w(w(emit_redacted(add_len6(copy_range(s, pos, dst + r(s, 3110), 6)), dst), 3113, 1), 3108, 5) :
  scrub_check_xapi(s, pos, end, dst, c);

fn scrub_check_tok(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  scrub_after_tok(match_ci(s, pos, end, 3148, 6), pos, end, dst, c);

fn scrub_after_pwd(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  r(s, 3114) != 0 ?
    w(w(emit_redacted(add_len9(copy_range(s, pos, dst + r(s, 3110), 9)), dst), 3113, 1), 3108, 8) :
  scrub_check_tok(s, pos, end, dst, c);

fn scrub_check_pwd(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  scrub_after_pwd(match_ci(s, pos, end, 3136, 9), pos, end, dst, c);

fn scrub_after_apikey(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  r(s, 3114) != 0 ?
    w(w(emit_redacted(add_len8(copy_range(s, pos, dst + r(s, 3110), 8)), dst), 3113, 1), 3108, 7) :
  scrub_check_pwd(s, pos, end, dst, c);

fn scrub_check_apikey(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  scrub_after_apikey(match_ci(s, pos, end, 3128, 8), pos, end, dst, c);

fn scrub_after_bearer(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  r(s, 3114) != 0 ?
    w(w(emit_redacted(add_len7(copy_range(s, pos, dst + r(s, 3110), 7)), dst), 3113, 1), 3108, 6) :
  scrub_check_apikey(s, pos, end, dst, c);

fn scrub_check_bearer(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  scrub_after_bearer(match_ci(s, pos, end, 3120, 7), pos, end, dst, c);

fn scrub_normal(s:ints, pos:int, end:int, dst:int, c:int) -> ints =
  (c == 13 || c == 10) ?
    emit_char(w(s, 3112, r(s, 3112) + 1), dst, 32) :
  (c == 27 && pos + 1 < end && r(s, pos + 1) == 91 ?
    w(w(w(s, 3113, 2), 3108, 1), 3112, r(s, 3112) + 1) :
  (is_ctrl(c) != 0 ?
    emit_char(w(s, 3112, r(s, 3112) + 1), dst, 63) :
  scrub_check_bearer(s, pos, end, dst, c)));

fn scrub_step(s:ints, i:int, src:int, end:int, dst:int) -> ints =
  r(s, 3108) > 0 ? w(s, 3108, r(s, 3108) - 1) :
  (r(s, 3113) == 1 ?
    (is_delim(r(s, src + i)) != 0 ?
      emit_char(w(s, 3113, 0), dst, r(s, src + i)) : s) :
  (r(s, 3113) == 2 ?
    ((r(s, src + i) >= 64 && r(s, src + i) <= 126) ? w(s, 3113, 0) : s) :
  (r(s, 3113) == 3 ? s :
  scrub_normal(s, src + i, end, dst, r(s, src + i)))));

fn syslog_scrub(s:ints, src:int, len:int, dst:int) -> ints =
  len <= 0 ? scrub_reset(s) :
  iterate(scrub_step, len, scrub_reset(s), src, src + len, dst);

// Fixtures for Checks 1..16 (RFC 5424 Parser)

fn fix_basic(s:ints) -> ints =
  p6(p8(p8(p8(p8(p8(s,
    0, 60, 51, 52, 62, 49, 32, 50, 48),
    8, 48, 51, 45, 49, 48, 45, 49, 49),
    16, 84, 50, 50, 58, 49, 52, 58, 49),
    24, 53, 90, 32, 104, 49, 32, 97, 112),
    32, 112, 32, 45, 32, 73, 68, 52, 55),
    40, 32, 45, 32, 104, 105, 0);

fn fix_min(s:ints) -> ints =
  p4(p8(p8(s,
    0, 60, 48, 62, 49, 32, 45, 32, 45),
    8, 32, 45, 32, 45, 32, 45, 32, 45),
    16, 32, 111, 107, 0);

fn fix_max(s:ints) -> ints =
  p4(p8(p8(s,
    0, 60, 49, 57, 49, 62, 49, 32, 45),
    8, 32, 45, 32, 45, 32, 45, 32, 45),
    16, 32, 45, 32, 120);

fn fix_sd1(s:ints) -> ints =
  p4(p8(p8(p8(p8(s,
    0, 60, 51, 52, 62, 49, 32, 45, 32),
    8, 45, 32, 45, 32, 45, 32, 45, 32),
    16, 91, 97, 64, 49, 32, 107, 61, 34),
    24, 118, 34, 32, 120, 61, 34, 121, 34),
    32, 93, 32, 109, 0);

fn fix_sd_esc(s:ints) -> ints =
  p2(p8(p8(p8(p8(s,
    0, 60, 51, 52, 62, 49, 32, 45, 32),
    8, 45, 32, 45, 32, 45, 32, 45, 32),
    16, 91, 97, 64, 49, 32, 107, 61, 34),
    24, 92, 34, 92, 92, 92, 93, 34, 93),
    32, 32, 109);

fn fix_sd2(s:ints) -> ints =
  p2(p8(p8(p8(p8(p8(s,
    0, 60, 51, 52, 62, 49, 32, 45, 32),
    8, 45, 32, 45, 32, 45, 32, 45, 32),
    16, 91, 97, 64, 49, 32, 107, 61, 34),
    24, 118, 34, 93, 91, 98, 64, 50, 32),
    32, 120, 61, 34, 121, 34, 93, 32, 109),
    40, 0, 0);

fn fix_bom(s:ints) -> ints =
  p8(p8(p8(s,
    0, 60, 51, 52, 62, 49, 32, 45, 32),
    8, 45, 32, 45, 32, 45, 32, 45, 32),
    16, 45, 32, 239, 187, 191, 111, 107, 0);

fn fix_empty_msg(s:ints) -> ints =
  p2(p8(p8(s,
    0, 60, 51, 52, 62, 49, 32, 45, 32),
    8, 45, 32, 45, 32, 45, 32, 45, 32),
    16, 45, 0);

// Check runners 1..16

fn c1_fin(s:ints) -> ints = rec_chk(s, 1, r(s, 3080) == 1 && r(s, 3082) == 34 && r(s, 3083) == 4 && r(s, 3084) == 2 && r(s, 3085) == 1 && r(s, 3101) == 2 ? 1 : 0);

fn c1(s:ints) -> ints = c1_fin(syslog_parse(fix_basic(zero_range(s, 0, 64)), 0, 45));

fn c2_fin(s:ints) -> ints = rec_chk(s, 2, r(s, 3080) == 1 && r(s, 3082) == 0 && r(s, 3083) == 0 && r(s, 3084) == 0 ? 1 : 0);

fn c2(s:ints) -> ints = c2_fin(syslog_parse(fix_min(zero_range(s, 0, 64)), 0, 19));

fn c3_fin(s:ints) -> ints = rec_chk(s, 3, r(s, 3080) == 1 && r(s, 3082) == 191 && r(s, 3083) == 23 && r(s, 3084) == 7 ? 1 : 0);

fn c3(s:ints) -> ints = c3_fin(syslog_parse(fix_max(zero_range(s, 0, 64)), 0, 20));

fn c4_fin(s:ints) -> ints = rec_chk(s, 4, r(s, 3080) == 1 && r(s, 3087) == 1 && r(s, 3089) == 1 && r(s, 3091) == 1 && r(s, 3093) == 1 && r(s, 3095) == 1 && r(s, 3097) == 1 ? 1 : 0);

fn c4(s:ints) -> ints = c4_fin(syslog_parse(fix_min(zero_range(s, 0, 64)), 0, 19));

fn c5_fin(s:ints) -> ints = rec_chk(s, 5, r(s, 3080) == 1 && r(s, 3098) == 1 && r(s, 3099) == 2 && r(s, 3101) == 1 ? 1 : 0);

fn c5(s:ints) -> ints = c5_fin(syslog_parse(fix_sd1(zero_range(s, 0, 64)), 0, 35));

fn c6_fin(s:ints) -> ints = rec_chk(s, 6, r(s, 3080) == 1 && r(s, 3098) == 1 && r(s, 3099) == 1 ? 1 : 0);

fn c6(s:ints) -> ints = c6_fin(syslog_parse(fix_sd_esc(zero_range(s, 0, 64)), 0, 34));

fn c7_fin(s:ints) -> ints = rec_chk(s, 7, r(s, 3080) == 1 && r(s, 3098) == 2 && r(s, 3099) == 2 ? 1 : 0);

fn c7(s:ints) -> ints = c7_fin(syslog_parse(fix_sd2(zero_range(s, 0, 64)), 0, 40));

fn c8_fin(s:ints) -> ints = rec_chk(s, 8, r(s, 3080) == 1 && r(s, 3102) == 1 && r(s, 3101) == 5 ? 1 : 0);

fn c8(s:ints) -> ints = c8_fin(syslog_parse(fix_bom(zero_range(s, 0, 64)), 0, 23));

fn c9_fin(s:ints) -> ints = rec_chk(s, 9, r(s, 3080) == 1 && r(s, 3101) == 0 ? 1 : 0);

fn c9(s:ints) -> ints = c9_fin(syslog_parse(fix_empty_msg(zero_range(s, 0, 64)), 0, 17));

fn c10_fin(s:ints) -> ints = rec_chk(s, 10, r(s, 3080) == 0 && r(s, 3081) != 0 ? 1 : 0);

fn c10(s:ints) -> ints = c10_fin(syslog_parse(w(fix_min(zero_range(s, 0, 64)), 0, 65), 0, 19));

fn c11_fin(s:ints) -> ints = rec_chk(s, 11, r(s, 3080) == 0 && r(s, 3081) == 4 ? 1 : 0);

fn c11(s:ints) -> ints = c11_fin(syslog_parse(w(fix_max(zero_range(s, 0, 64)), 3, 50), 0, 20));

fn c12_fin(s:ints) -> ints = rec_chk(s, 12, r(s, 3080) == 0 && r(s, 3081) == 2 ? 1 : 0);

fn c12(s:ints) -> ints = c12_fin(syslog_parse(p4(fix_min(zero_range(s, 0, 64)), 0, 60, 48, 48, 62), 0, 19));

fn c13_fin(s:ints) -> ints = rec_chk(s, 13, r(s, 3080) == 0 && r(s, 3081) == 6 ? 1 : 0);

fn c13(s:ints) -> ints = c13_fin(syslog_parse(w(fix_min(zero_range(s, 0, 64)), 3, 50), 0, 19));

fn c14_fin(s:ints) -> ints = rec_chk(s, 14, r(s, 3080) == 0 && r(s, 3081) != 0 ? 1 : 0);

fn c14(s:ints) -> ints = c14_fin(syslog_parse(w(fix_sd1(zero_range(s, 0, 64)), 32, 32), 0, 35));

fn c15_fin(s:ints) -> ints = rec_chk(s, 15, r(s, 3080) == 0 && r(s, 3081) == 14 ? 1 : 0);

fn c15(s:ints) -> ints = c15_fin(syslog_parse(w(fix_sd_esc(zero_range(s, 0, 64)), 25, 97), 0, 34));

fn c16_fin(s:ints) -> ints = rec_chk(s, 16, r(s, 3080) == 0 && r(s, 3081) == 16 ? 1 : 0);

fn c16(s:ints) -> ints = c16_fin(syslog_parse(w(fix_min(zero_range(s, 0, 64)), 18, 7), 0, 19));

fn run_parse_checks(s:ints) -> ints =
  c16(c15(c14(c13(c12(c11(c10(c9(c8(c7(c6(c5(c4(c3(c2(c1(s))))))))))))))));

// Checks 17..22: Serializer & Round-Trip

fn ser_from_parsed(s:ints) -> ints =
  syslog_serialize(zero_range(s, 1024, 128), 1024, r(s, 3083), r(s, 3084));

fn c17_fin(s:ints) -> ints = rec_chk(s, 17, r(s, 3115) == 1 && r(s, 3109) == 45 && r(s, 3114) == 1 ? 1 : 0);

fn c17_cmp(s:ints) -> ints = c17_fin(cmp_eq(s, 0, 1024, 45));

fn c17(s:ints) -> ints = c17_cmp(ser_from_parsed(syslog_parse(fix_basic(zero_range(s, 0, 64)), 0, 45)));

fn c18_fin(s:ints) -> ints = rec_chk(s, 18, r(s, 3115) == 1 && r(s, 3109) == 19 && r(s, 3114) == 1 ? 1 : 0);

fn c18_cmp(s:ints) -> ints = c18_fin(cmp_eq(s, 0, 1024, 19));

fn c18(s:ints) -> ints = c18_cmp(ser_from_parsed(syslog_parse(fix_min(zero_range(s, 0, 64)), 0, 19)));

fn c19_fin(s:ints) -> ints = rec_chk(s, 19, r(s, 3115) == 1 && r(s, 3109) == 35 && r(s, 3114) == 1 ? 1 : 0);

fn c19_cmp(s:ints) -> ints = c19_fin(cmp_eq(s, 0, 1024, 35));

fn c19(s:ints) -> ints = c19_cmp(ser_from_parsed(syslog_parse(fix_sd1(zero_range(s, 0, 64)), 0, 35)));

fn c20_fin(s:ints) -> ints = rec_chk(s, 20, r(s, 3115) == 1 && r(s, 3109) == 23 && r(s, 3114) == 1 ? 1 : 0);

fn c20_cmp(s:ints) -> ints = c20_fin(cmp_eq(s, 0, 1024, 23));

fn c20(s:ints) -> ints = c20_cmp(ser_from_parsed(syslog_parse(fix_bom(zero_range(s, 0, 64)), 0, 23)));

fn c21_fin(s:ints) -> ints = rec_chk(s, 21, r(s, 3080) == 1 && r(s, 3082) == 34 && r(s, 3098) == 2 && r(s, 3099) == 2 && r(s, 3101) == 1 ? 1 : 0);

fn c21_reparse(s:ints) -> ints = c21_fin(syslog_parse(s, 1024, r(s, 3109)));

fn c21(s:ints) -> ints = c21_reparse(ser_from_parsed(syslog_parse(fix_sd2(zero_range(s, 0, 64)), 0, 40)));

fn c22_fin(s:ints) -> ints = rec_chk(s, 22, r(s, 3115) == 0 ? 1 : 0);

fn c22(s:ints) -> ints = c22_fin(syslog_serialize(zero_range(s, 1024, 64), 1024, 24, 0));

fn run_ser_checks(s:ints) -> ints = c22(c21(c20(c19(c18(c17(s))))));

// Checks 23..36: Secret Redactor, Log-Injection Sanitizer & Combined Pipeline

fn needle_secret(s:ints) -> ints = p4(s, 2048, 115, 51, 99, 114);

fn fix_bearer(s:ints) -> ints =
  p6(p8(p8(p8(zero_range(s, 0, 64),
    0, 65, 117, 116, 104, 111, 114, 105, 122),
    8, 97, 116, 105, 111, 110, 58, 32, 66),
    16, 101, 97, 114, 101, 114, 32, 115, 51),
    24, 99, 114, 51, 116, 33, 0);

fn c23_fin(s:ints) -> ints = rec_chk(s, 23, r(s, 3111) == 1 && r(s, 3114) == 0 ? 1 : 0);

fn c23_chk(s:ints) -> ints = c23_fin(contains_ci(needle_secret(s), 1024, r(s, 3110), 2048, 4));

fn c23(s:ints) -> ints = c23_chk(syslog_scrub(fix_bearer(s), 0, 29, 1024));

fn fix_apikey(s:ints) -> ints =
  p8(p8(zero_range(s, 0, 64),
    0, 97, 112, 105, 95, 107, 101, 121, 61),
    8, 115, 51, 99, 114, 49, 50, 51, 0);

fn c24_fin(s:ints) -> ints = rec_chk(s, 24, r(s, 3111) == 1 && r(s, 3114) == 0 ? 1 : 0);

fn c24_chk(s:ints) -> ints = c24_fin(contains_ci(needle_secret(s), 1024, r(s, 3110), 2048, 4));

fn c24(s:ints) -> ints = c24_chk(syslog_scrub(fix_apikey(s), 0, 15, 1024));

fn fix_pwd(s:ints) -> ints =
  p6(p8(zero_range(s, 0, 64),
    0, 112, 97, 115, 115, 119, 111, 114, 100),
    8, 61, 115, 51, 99, 114, 33);

fn c25_fin(s:ints) -> ints = rec_chk(s, 25, r(s, 3111) == 1 && r(s, 3114) == 0 ? 1 : 0);

fn c25_chk(s:ints) -> ints = c25_fin(contains_ci(needle_secret(s), 1024, r(s, 3110), 2048, 4));

fn c25(s:ints) -> ints = c25_chk(syslog_scrub(fix_pwd(s), 0, 14, 1024));

fn fix_tok(s:ints) -> ints =
  p4(p8(zero_range(s, 0, 64),
    0, 116, 111, 107, 101, 110, 61, 115, 51),
    8, 99, 114, 57, 57);

fn c26_fin(s:ints) -> ints = rec_chk(s, 26, r(s, 3111) == 1 && r(s, 3114) == 0 ? 1 : 0);

fn c26_chk(s:ints) -> ints = c26_fin(contains_ci(needle_secret(s), 1024, r(s, 3110), 2048, 4));

fn c26(s:ints) -> ints = c26_chk(syslog_scrub(fix_tok(s), 0, 12, 1024));

fn fix_xapi(s:ints) -> ints =
  p2(p8(p8(zero_range(s, 0, 64),
    0, 88, 45, 65, 80, 73, 45, 75, 101),
    8, 121, 58, 32, 115, 51, 99, 114, 55),
    16, 56, 57);

fn c27_fin(s:ints) -> ints = rec_chk(s, 27, r(s, 3111) == 1 && r(s, 3114) == 0 ? 1 : 0);

fn c27_chk(s:ints) -> ints = c27_fin(contains_ci(needle_secret(s), 1024, r(s, 3110), 2048, 4));

fn c27(s:ints) -> ints = c27_chk(syslog_scrub(fix_xapi(s), 0, 18, 1024));

fn fix_pk(s:ints) -> ints =
  p8(p8(p8(p8(zero_range(s, 0, 64),
    0, 45, 45, 45, 45, 45, 66, 69, 71),
    8, 73, 78, 32, 80, 82, 73, 86, 65),
    16, 84, 69, 32, 75, 69, 89, 45, 45),
    24, 45, 45, 45, 115, 51, 99, 114, 0);

fn c28_fin(s:ints) -> ints = rec_chk(s, 28, r(s, 3111) == 1 && r(s, 3114) == 0 ? 1 : 0);

fn c28_chk(s:ints) -> ints = c28_fin(contains_ci(needle_secret(s), 1024, r(s, 3110), 2048, 4));

fn c28(s:ints) -> ints = c28_chk(syslog_scrub(fix_pk(s), 0, 31, 1024));

fn c29_fin(s:ints) -> ints = rec_chk(s, 29, r(s, 3112) == 2 && r(s, 3110) == 4 && r(s, 1025) == 32 && r(s, 1026) == 32 ? 1 : 0);

fn c29(s:ints) -> ints = c29_fin(syslog_scrub(p4(zero_range(s, 0, 16), 0, 97, 13, 10, 98), 0, 4, 1024));

fn c30_fin(s:ints) -> ints = rec_chk(s, 30, r(s, 3112) == 1 && r(s, 3110) == 2 && r(s, 1024) == 120 && r(s, 1025) == 121 ? 1 : 0);

fn c30(s:ints) -> ints = c30_fin(syslog_scrub(p8(zero_range(s, 0, 16), 0, 120, 27, 91, 51, 49, 109, 121, 0), 0, 7, 1024));

fn c31_fin(s:ints) -> ints = rec_chk(s, 31, r(s, 3112) == 2 && r(s, 3110) == 4 && r(s, 1025) == 63 && r(s, 1026) == 63 ? 1 : 0);

fn c31(s:ints) -> ints = c31_fin(syslog_scrub(p4(zero_range(s, 0, 16), 0, 97, 7, 127, 98), 0, 4, 1024));

fn fix_combo_sec(s:ints) -> ints =
  p2(p8(p8(p8(zero_range(s, 0, 64),
    0, 66, 101, 97, 114, 101, 114, 32, 115),
    8, 51, 99, 114, 32, 112, 97, 115, 115),
    16, 119, 111, 114, 100, 61, 115, 51, 99),
    24, 114, 0);

fn c32_fin(s:ints) -> ints = rec_chk(s, 32, r(s, 3111) == 2 && r(s, 3114) == 0 ? 1 : 0);

fn c32_chk(s:ints) -> ints = c32_fin(contains_ci(needle_secret(s), 1024, r(s, 3110), 2048, 4));

fn c32(s:ints) -> ints = c32_chk(syslog_scrub(fix_combo_sec(s), 0, 25, 1024));

fn fix_combo_inj(s:ints) -> ints =
  p2(p8(p8(zero_range(s, 0, 64),
    0, 13, 10, 27, 91, 51, 50, 109, 116),
    8, 111, 107, 101, 110, 61, 115, 51, 99),
    16, 114, 0);

fn c33_fin(s:ints) -> ints = rec_chk(s, 33, r(s, 3111) == 1 && r(s, 3112) == 3 && r(s, 3114) == 0 ? 1 : 0);

fn c33_chk(s:ints) -> ints = c33_fin(contains_ci(needle_secret(s), 1024, r(s, 3110), 2048, 4));

fn c33(s:ints) -> ints = c33_chk(syslog_scrub(fix_combo_inj(s), 0, 17, 1024));

fn fix_benign(s:ints) -> ints =
  p4(p8(zero_range(s, 0, 32),
    0, 104, 101, 108, 108, 111, 32, 119, 111),
    8, 114, 108, 100, 0);

fn c34_fin(s:ints) -> ints = rec_chk(s, 34, r(s, 3111) == 0 && r(s, 3112) == 0 && r(s, 3110) == 11 && r(s, 3114) == 1 ? 1 : 0);

fn c34_cmp(s:ints) -> ints = c34_fin(cmp_eq(s, 0, 1024, 11));

fn c34(s:ints) -> ints = c34_cmp(syslog_scrub(fix_benign(s), 0, 11, 1024));

fn fix_amp(s:ints) -> ints =
  p2(p8(p8(zero_range(s, 0, 32),
    0, 97, 112, 105, 95, 107, 101, 121, 61),
    8, 115, 51, 99, 114, 38, 111, 107, 61),
    16, 49, 0);

fn c35_fin(s:ints) -> ints = rec_chk(s, 35, r(s, 3111) == 1 && r(s, 3114) == 0 && r(s, 1024 + 18) == 38 ? 1 : 0);

fn c35_chk(s:ints) -> ints = c35_fin(contains_ci(needle_secret(s), 1024, r(s, 3110), 2048, 4));

fn c35(s:ints) -> ints = c35_chk(syslog_scrub(fix_amp(s), 0, 17, 1024));

fn fix_pipe(s:ints) -> ints =
  p8(p8(p8(p8(zero_range(s, 0, 64),
    0, 60, 51, 52, 62, 49, 32, 45, 32),
    8, 45, 32, 45, 32, 45, 32, 45, 32),
    16, 45, 32, 116, 111, 107, 101, 110, 61),
    24, 115, 51, 99, 114, 0, 0, 0, 0);

fn c36_fin(s:ints) -> ints = rec_chk(s, 36, r(s, 3080) == 1 && r(s, 3082) == 34 && r(s, 3111) == 1 && r(s, 3114) == 0 ? 1 : 0);

fn c36_chk(s:ints) -> ints = c36_fin(contains_ci(p4(s, 2500, 115, 51, 99, 114), 1024, r(s, 3109), 2500, 4));

fn c36_reparse(s:ints) -> ints = c36_chk(syslog_parse(s, 1024, r(s, 3109)));

fn c36_ser(s:ints) -> ints =
  c36_reparse(
    syslog_serialize(
      w(w(zero_range(s, 1024, 128), 3100, 2048), 3101, r(s, 3110)),
      1024, r(s, 3083), r(s, 3084)));

fn c36_scrub(s:ints) -> ints = c36_ser(syslog_scrub(s, r(s, 3100), r(s, 3101), 2048));

fn c36(s:ints) -> ints = c36_scrub(syslog_parse(fix_pipe(s), 0, 28));

fn run_scrub_checks(s:ints) -> ints =
  c36(c35(c34(c33(c32(c31(c30(c29(c28(c27(c26(c25(c24(c23(s))))))))))))));

fn sum_step(s:ints, i:int) -> ints =
  r(s, 7944 + i) == 1 ?
    w(s, 7937, r(s, 7937) + 1) :
   w(s, 7939, i + 1);

fn agg_step(s:ints, i:int, base:int, out_reg:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, out_reg, 0);

fn agg_group(s:ints, base:int, n:int, out_reg:int) -> ints =
  iterate(agg_step, n, w(s, out_reg, 1), base, out_reg);

fn finalize_done(s:ints) -> ints =
  w(w(w(s, 7938, 36), 7943, 1398362933),
    7936, r(s, 7937) == 36 ? 1 : 0);

fn finalize(s:ints) -> ints =
  finalize_done(
    agg_group(
      agg_group(
        agg_group(
          iterate(sum_step, 36, zero_range(s, 7936, 8)),
          7944, 16, 7940),
        7960, 6, 7941),
      7966, 14, 7942));

fn main(s:ints) -> ints =
  finalize(run_scrub_checks(run_ser_checks(run_parse_checks(stage_pats(s)))));
