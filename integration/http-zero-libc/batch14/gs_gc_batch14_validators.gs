// Pure-GS zero-libc replacement for integration/http-zero-libc/batch14/gs_gc_batch14_validators.c
// Commands: diag-sanitize, diag-mask, diag-redact, sha256-hex, backup-code-hash, reaction-policy-json

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);


fn u16_get(b:int, base:int, idx:int) -> int =
  let p = base + idx * 2 in
  buf_byte(b, p) | (buf_byte(b, p + 1) << 8);

fn u16_set(b:int, base:int, idx:int, v:int) -> int =
  let p = base + idx * 2 in
  buf_set_byte(b, p, v & 255) + buf_set_byte(b, p + 1, (v >> 8) & 255);

fn eq_u56(idx:int, off:int, pat:int, n:int) -> int =
  (n <= 0 || cli_argv_byte(idx, off) == (pat & 255)) &&
  (n <= 1 || cli_argv_byte(idx, off + 1) == ((pat >> 8) & 255)) &&
  (n <= 2 || cli_argv_byte(idx, off + 2) == ((pat >> 16) & 255)) &&
  (n <= 3 || cli_argv_byte(idx, off + 3) == ((pat >> 24) & 255)) &&
  (n <= 4 || cli_argv_byte(idx, off + 4) == ((pat >> 32) & 255)) &&
  (n <= 5 || cli_argv_byte(idx, off + 5) == ((pat >> 40) & 255)) &&
  (n <= 6 || cli_argv_byte(idx, off + 6) == ((pat >> 48) & 255)) ? 1 : 0;

fn cstr_eq_u56_2(a0:int, n0:int, a1:int, n1:int) -> int =
  (eq_u56(1, 0, a0, n0) == 1 && (n1 == 0 || eq_u56(1, n0, a1, n1) == 1) && cli_argv_byte(1, n0 + n1) == 0) ? 1 : 0;

effect(write)
fn write_all_step(b:int, i:int) -> int =
  let n = rd64(b, 24) in
  let z = i < n ? sys_write_byte(1, buf_byte(b, 393216 + i)) : 0 in
  z != 999999999 ? b : b;

effect(write)
fn write_err_step(b:int, i:int) -> int = 0;

effect(write)
fn err_usage(dummy:int) -> int =
  sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,32)+
  sys_write_byte(2,117)+sys_write_byte(2,115)+sys_write_byte(2,97)+sys_write_byte(2,103)+sys_write_byte(2,101)+sys_write_byte(2,10);

effect(write)
fn err_argc(dummy:int) -> int =
  sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,32)+
  sys_write_byte(2,97)+sys_write_byte(2,114)+sys_write_byte(2,103)+sys_write_byte(2,99)+sys_write_byte(2,10);

effect(write)
fn err_stdin(dummy:int) -> int =
  sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,32)+
  sys_write_byte(2,115)+sys_write_byte(2,116)+sys_write_byte(2,100)+sys_write_byte(2,105)+sys_write_byte(2,110)+sys_write_byte(2,10);

effect(write)
fn err_cap(dummy:int) -> int =
  sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,32)+
  sys_write_byte(2,99)+sys_write_byte(2,97)+sys_write_byte(2,112)+sys_write_byte(2,10);

effect(write)
fn err_unk(dummy:int) -> int =
  sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,32)+
  sys_write_byte(2,117)+sys_write_byte(2,110)+sys_write_byte(2,107)+sys_write_byte(2,110)+sys_write_byte(2,111)+
  sys_write_byte(2,119)+sys_write_byte(2,110)+sys_write_byte(2,95)+sys_write_byte(2,99)+sys_write_byte(2,109)+sys_write_byte(2,100)+sys_write_byte(2,10);

effect(write)
fn err_max_chars(dummy:int) -> int =
  sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,32)+
  sys_write_byte(2,109)+sys_write_byte(2,97)+sys_write_byte(2,120)+sys_write_byte(2,95)+
  sys_write_byte(2,99)+sys_write_byte(2,104)+sys_write_byte(2,97)+sys_write_byte(2,114)+sys_write_byte(2,115)+sys_write_byte(2,10);

effect(write)
fn err_emoji(dummy:int) -> int =
  sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,32)+
  sys_write_byte(2,101)+sys_write_byte(2,109)+sys_write_byte(2,111)+sys_write_byte(2,106)+sys_write_byte(2,105)+sys_write_byte(2,10);

// =====================================================================
// Stdin reader: reads up to 65536 bytes into b[65536..131071]
// =====================================================================
effect(mmap, read)
fn read_stdin_step(b:int, i:int) -> int =
  let st = rd64(b, 56) in
  let total = rd64(b, 0) in
  let z = st != 0 ? 0 :
    (total >= 65536 ?
      (let r = sys_read(0, b + 1280, 1) in r > 0 ? wr64(b, 56, 2) : wr64(b, 56, 1)) :
      (let n = sys_read(0, b + 65536 + total, 65536 - total) in
       n < 0 ? wr64(b, 56, 2) : (n == 0 ? wr64(b, 56, 1) : wr64(b, 0, total + n)))) in
  z != 999999999 ? b : b;

effect(mmap, read)
fn read_all_stdin(b:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 56, 0) in
  let b1 = z != 999999999 ? iterate(read_stdin_step, 1024, b) : b in
  rd64(b1, 56) == 1 ? rd64(b1, 0) : (0 - 1);

// =====================================================================
// UTF-8 <-> UTF-16
// =====================================================================
effect(mmap)
fn utf8_to_u16_step(b:int, _k:int) -> int =
  let st = rd64(b, 56) in
  let i = rd64(b, 32) in
  let slen = rd64(b, 144) in
  let o = rd64(b, 40) in
  let sbase = rd64(b, 128) in
  let dbase = rd64(b, 136) in
  let dcap = rd64(b, 152) in
  let z = (st != 0 || i >= slen) ? (st == 0 ? wr64(b, 56, 1) : 0) :
    (let b0 = buf_byte(b, sbase + i) in
     let b1 = (i + 1 < slen) ? buf_byte(b, sbase + i + 1) : 0 in
     let b2 = (i + 2 < slen) ? buf_byte(b, sbase + i + 2) : 0 in
     let b3 = (i + 3 < slen) ? buf_byte(b, sbase + i + 3) : 0 in
     let is1 = b0 < 128 ? 1 : 0 in
     let is2 = ((b0 & 224) == 192 && i + 1 < slen && (b1 & 192) == 128) ? 1 : 0 in
     let is3 = ((b0 & 240) == 224 && i + 2 < slen && (b1 & 192) == 128 && (b2 & 192) == 128) ? 1 : 0 in
     let is4 = ((b0 & 248) == 240 && i + 3 < slen && (b1 & 192) == 128 && (b2 & 192) == 128 && (b3 & 192) == 128) ? 1 : 0 in
     let raw_cp = is1 == 1 ? b0 :
       (is2 == 1 ? (((b0 & 31) << 6) | (b1 & 63)) :
        (is3 == 1 ? (((b0 & 15) << 12) | ((b1 & 63) << 6) | (b2 & 63)) :
         (is4 == 1 ? (((b0 & 7) << 18) | ((b1 & 63) << 12) | ((b2 & 63) << 6) | (b3 & 63)) : 65533))) in
     let adv = is1 == 1 ? 1 : (is2 == 1 ? 2 : (is3 == 1 ? 3 : (is4 == 1 ? 4 : 1))) in
     let cp = (is2 == 1 && raw_cp < 128) ? 65533 :
              ((is3 == 1 && (raw_cp < 2048 || (raw_cp >= 55296 && raw_cp <= 57343))) ? 65533 :
               ((is4 == 1 && (raw_cp < 65536 || raw_cp > 1114111)) ? 65533 : raw_cp)) in
     cp <= 65535 ?
       (o + 1 > dcap ? wr64(b, 56, 2) : (u16_set(b, dbase, o, cp) + wr64(b, 40, o + 1) + wr64(b, 32, i + adv))) :
       (o + 2 > dcap ? wr64(b, 56, 2) :
        (let v = cp - 65536 in
         u16_set(b, dbase, o, 55296 + (v >> 10)) + u16_set(b, dbase, o + 1, 56320 + (v & 1023)) +
         wr64(b, 40, o + 2) + wr64(b, 32, i + adv)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn utf8_to_u16_run(b:int, sbase:int, slen:int, dbase:int, dcap:int) -> int =
  let z = wr64(b, 56, 0) + wr64(b, 32, 0) + wr64(b, 40, 0) +
          wr64(b, 128, sbase) + wr64(b, 144, slen) + wr64(b, 136, dbase) + wr64(b, 152, dcap) in
  let b1 = z != 999999999 ? iterate(utf8_to_u16_step, slen + 1, b) : b in
  rd64(b1, 56) == 2 ? (0 - 1) : rd64(b1, 40);

effect(mmap)
fn u16_to_utf8_step(b:int, _k:int) -> int =
  let st = rd64(b, 56) in
  let i = rd64(b, 32) in
  let slen = rd64(b, 144) in
  let o = rd64(b, 40) in
  let sbase = rd64(b, 128) in
  let dbase = rd64(b, 136) in
  let dcap = rd64(b, 152) in
  let z = (st != 0 || i >= slen) ? (st == 0 ? wr64(b, 56, 1) : 0) :
    (let u0 = u16_get(b, sbase, i) in
     let lo = (i + 1 < slen) ? u16_get(b, sbase, i + 1) : 0 in
     let is_pair = (u0 >= 55296 && u0 <= 56319 && i + 1 < slen && lo >= 56320 && lo <= 57343) ? 1 : 0 in
     let u = is_pair == 1 ? (65536 + (((u0 - 55296) << 10) | (lo - 56320))) : u0 in
     let ni = is_pair == 1 ? (i + 2) : (i + 1) in
     u < 128 ?
       (o + 1 > dcap ? wr64(b, 56, 2) : (buf_set_byte(b, dbase + o, u) + wr64(b, 40, o + 1) + wr64(b, 32, ni))) :
       (u < 2048 ?
         (o + 2 > dcap ? wr64(b, 56, 2) :
          (buf_set_byte(b, dbase + o, 192 | (u >> 6)) + buf_set_byte(b, dbase + o + 1, 128 | (u & 63)) +
           wr64(b, 40, o + 2) + wr64(b, 32, ni))) :
         (u < 65536 ?
           (o + 3 > dcap ? wr64(b, 56, 2) :
            (buf_set_byte(b, dbase + o, 224 | (u >> 12)) + buf_set_byte(b, dbase + o + 1, 128 | ((u >> 6) & 63)) +
             buf_set_byte(b, dbase + o + 2, 128 | (u & 63)) + wr64(b, 40, o + 3) + wr64(b, 32, ni))) :
           (o + 4 > dcap ? wr64(b, 56, 2) :
            (buf_set_byte(b, dbase + o, 240 | (u >> 18)) + buf_set_byte(b, dbase + o + 1, 128 | ((u >> 12) & 63)) +
             buf_set_byte(b, dbase + o + 2, 128 | ((u >> 6) & 63)) + buf_set_byte(b, dbase + o + 3, 128 | (u & 63)) +
             wr64(b, 40, o + 4) + wr64(b, 32, ni)))))) in
  z != 999999999 ? b : b;

effect(mmap)
fn u16_to_utf8_run(b:int, sbase:int, slen:int, dbase:int, dcap:int) -> int =
  let z = wr64(b, 56, 0) + wr64(b, 32, 0) + wr64(b, 40, 0) +
          wr64(b, 128, sbase) + wr64(b, 144, slen) + wr64(b, 136, dbase) + wr64(b, 152, dcap) in
  let b1 = z != 999999999 ? iterate(u16_to_utf8_step, slen + 1, b) : b in
  rd64(b1, 56) == 2 ? (0 - 1) : rd64(b1, 40);

// =====================================================================
// Module 1: diag-redact (sanitize, mask, redact)
// =====================================================================
fn d_is_ws(u:int) -> int =
  ((u >= 9 && u <= 13) || u == 32 || u == 160 || u == 5760 ||
   (u >= 8192 && u <= 8202) || u == 8232 || u == 8233 ||
   u == 8239 || u == 8287 || u == 12288 || u == 65279) ? 1 : 0;
fn d_is_ctrl(u:int) -> int = (u <= 31 || u == 127) ? 1 : 0;
fn d_is_digit(u:int) -> int = (u >= 48 && u <= 57) ? 1 : 0;
fn d_is_alpha(u:int) -> int = ((u >= 65 && u <= 90) || (u >= 97 && u <= 122)) ? 1 : 0;
fn d_is_alnum(u:int) -> int = (d_is_alpha(u) == 1 || d_is_digit(u) == 1) ? 1 : 0;
fn d_is_word(u:int) -> int = (d_is_alnum(u) == 1 || u == 95) ? 1 : 0;
fn d_lower(u:int) -> int = (u >= 65 && u <= 90) ? (u + 32) : u;
fn d_is_url_char(u:int) -> int = (d_is_ws(u) == 0 && u != 34 && u != 39 && u != 60 && u != 62) ? 1 : 0;
fn d_is_email_local(u:int) -> int = (d_is_alnum(u) == 1 || u == 46 || u == 95 || u == 37 || u == 43 || u == 45) ? 1 : 0;
fn d_is_email_domain(u:int) -> int = (d_is_alnum(u) == 1 || u == 46 || u == 45) ? 1 : 0;
fn d_is_blob_char(u:int) -> int = (d_is_alnum(u) == 1 || u == 43 || u == 61 || u == 95 || u == 45) ? 1 : 0;
fn d_is_phone_sep(u:int) -> int = (d_is_ws(u) == 1 || u == 40 || u == 41 || u == 46 || u == 45) ? 1 : 0;

effect(mmap)
fn d_sanitize_step(b:int, i:int) -> int =
  let u = u16_get(b, rd64(b, 128), i) in
  let w = rd64(b, 40) in
  let pend = rd64(b, 48) in
  let dbase = rd64(b, 136) in
  let z = (d_is_ctrl(u) == 1 || d_is_ws(u) == 1) ?
    (w > 0 ? wr64(b, 48, 1) : 0) :
    (pend == 1 ?
      (w + 2 > 65536 ? wr64(b, 56, 2) : (u16_set(b, dbase, w, 32) + u16_set(b, dbase, w + 1, u) + wr64(b, 40, w + 2) + wr64(b, 48, 0))) :
      (w + 1 > 65536 ? wr64(b, 56, 2) : (u16_set(b, dbase, w, u) + wr64(b, 40, w + 1)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_sanitize(b:int, sbase:int, len:int, dbase:int) -> int =
  let z = wr64(b, 56, 0) + wr64(b, 40, 0) + wr64(b, 48, 0) + wr64(b, 128, sbase) + wr64(b, 136, dbase) in
  let b1 = z != 999999999 ? iterate(d_sanitize_step, len, b) : b in
  rd64(b1, 56) == 2 ? (0 - 1) : rd64(b1, 40);

effect(mmap)
fn d_url_scheme_len(b:int, sbase:int, pos:int, len:int) -> int =
  let https = (pos + 8 <= len && d_lower(u16_get(b,sbase,pos))==104 && d_lower(u16_get(b,sbase,pos+1))==116 &&
    d_lower(u16_get(b,sbase,pos+2))==116 && d_lower(u16_get(b,sbase,pos+3))==112 &&
    d_lower(u16_get(b,sbase,pos+4))==115 && u16_get(b,sbase,pos+5)==58 &&
    u16_get(b,sbase,pos+6)==47 && u16_get(b,sbase,pos+7)==47) ? 1 : 0 in
  let http = (pos + 7 <= len && d_lower(u16_get(b,sbase,pos))==104 && d_lower(u16_get(b,sbase,pos+1))==116 &&
    d_lower(u16_get(b,sbase,pos+2))==116 && d_lower(u16_get(b,sbase,pos+3))==112 &&
    u16_get(b,sbase,pos+4)==58 && u16_get(b,sbase,pos+5)==47 && u16_get(b,sbase,pos+6)==47) ? 1 : 0 in
  let wss = (pos + 6 <= len && d_lower(u16_get(b,sbase,pos))==119 && d_lower(u16_get(b,sbase,pos+1))==115 &&
    d_lower(u16_get(b,sbase,pos+2))==115 && u16_get(b,sbase,pos+3)==58 &&
    u16_get(b,sbase,pos+4)==47 && u16_get(b,sbase,pos+5)==47) ? 1 : 0 in
  let ws = (pos + 5 <= len && d_lower(u16_get(b,sbase,pos))==119 && d_lower(u16_get(b,sbase,pos+1))==115 &&
    u16_get(b,sbase,pos+2)==58 && u16_get(b,sbase,pos+3)==47 && u16_get(b,sbase,pos+4)==47) ? 1 : 0 in
  https == 1 ? 8 : (http == 1 ? 7 : (wss == 1 ? 6 : (ws == 1 ? 5 : 0)));

effect(mmap)
fn d_url_scan_step(b:int, _k:int) -> int =
  let j = rd64(b, 72) in let len = rd64(b, 144) in let sbase = rd64(b, 128) in
  let z = (rd64(b, 192) == 0 && j < len && d_is_url_char(u16_get(b, sbase, j)) == 1) ? wr64(b, 72, j + 1) : wr64(b, 192, 1) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_pass_url_step(b:int, _k:int) -> int =
  let st = rd64(b, 56) in let i = rd64(b, 32) in let len = rd64(b, 144) in
  let w = rd64(b, 40) in let sbase = rd64(b, 128) in let dbase = rd64(b, 136) in
  let z = (st != 0 || i >= len) ? (st == 0 ? wr64(b, 56, 1) : 0) :
    (let prev_ok = (i == 0 || d_is_word(u16_get(b, sbase, i - 1)) == 0) ? 1 : 0 in
     let slen = prev_ok == 1 ? d_url_scheme_len(b, sbase, i, len) : 0 in
     (slen > 0 && i + slen < len && d_is_url_char(u16_get(b, sbase, i + slen)) == 1) ?
       (let z0 = wr64(b, 72, i + slen) + wr64(b, 192, 0) in
        let b1 = z0 != 999999999 ? iterate(d_url_scan_step, len - i, b) : b in
        let j = rd64(b1, 72) in
        w + 5 > 65536 ? wr64(b1, 56, 2) :
        (u16_set(b1, dbase, w, 60)+u16_set(b1, dbase, w+1, 117)+u16_set(b1, dbase, w+2, 114)+
         u16_set(b1, dbase, w+3, 108)+u16_set(b1, dbase, w+4, 62)+wr64(b1, 40, w+5)+wr64(b1, 32, j))) :
       (w >= 65536 ? wr64(b, 56, 2) : (u16_set(b, dbase, w, u16_get(b, sbase, i)) + wr64(b, 40, w + 1) + wr64(b, 32, i + 1)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_pass_url(b:int, sbase:int, len:int, dbase:int) -> int =
  let z = wr64(b, 56, 0) + wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 128, sbase) + wr64(b, 144, len) + wr64(b, 136, dbase) in
  let b1 = z != 999999999 ? iterate(d_pass_url_step, len + 1, b) : b in
  rd64(b1, 56) == 2 ? (0 - 1) : rd64(b1, 40);

// email scan helpers
effect(mmap)
fn d_email_loc_step(b:int, _k:int) -> int =
  let j = rd64(b, 72) in let len = rd64(b, 144) in let sbase = rd64(b, 128) in
  let z = (rd64(b, 192) == 0 && j < len && d_is_email_local(u16_get(b, sbase, j)) == 1) ? wr64(b, 72, j + 1) : wr64(b, 192, 1) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_email_dom_step(b:int, _k:int) -> int =
  let j = rd64(b, 72) in let len = rd64(b, 144) in let sbase = rd64(b, 128) in
  let z = (rd64(b, 192) == 0 && j < len && d_is_email_domain(u16_get(b, sbase, j)) == 1) ? wr64(b, 72, j + 1) : wr64(b, 192, 1) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_email_tld_step(b:int, t:int) -> int =
  let dstart = rd64(b, 200) in let dend = rd64(b, 208) in let sbase = rd64(b, 128) in
  let idx = dend - 1 - t in
  let c = u16_get(b, sbase, idx) in
  let run = rd64(b, 216) in
  let found = rd64(b, 224) in
  let z = found != 0 ? 0 :
    (d_is_alpha(c) == 1 ? wr64(b, 216, run + 1) :
     ((c == 46 && run >= 2 && idx > dstart) ? wr64(b, 224, idx + 1 + run) : wr64(b, 216, 0))) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_email_match_end(b:int, sbase:int, pos:int, len:int) -> int =
  d_is_email_local(u16_get(b, sbase, pos)) == 0 ? (0 - 1) :
  (let z0 = wr64(b, 72, pos) + wr64(b, 192, 0) in
   let b1 = z0 != 999999999 ? iterate(d_email_loc_step, len - pos, b) : b in
   let lend = rd64(b1, 72) in
   (lend >= len || u16_get(b1, sbase, lend) != 64) ? (0 - 1) :
   (let dstart = lend + 1 in
    dstart + 3 > len ? (0 - 1) :
    (let z1 = wr64(b1, 72, dstart) + wr64(b1, 192, 0) in
     let b2 = z1 != 999999999 ? iterate(d_email_dom_step, len - dstart, b1) : b1 in
     let dend = rd64(b2, 72) in
     dend - dstart < 4 ? (0 - 1) :
     (let z2 = wr64(b2, 200, dstart) + wr64(b2, 208, dend) + wr64(b2, 216, 0) + wr64(b2, 224, 0) in
      let b3 = z2 != 999999999 ? iterate(d_email_tld_step, dend - dstart, b2) : b2 in
      rd64(b3, 224) > 0 ? rd64(b3, 224) : (0 - 1)))));

effect(mmap)
fn d_pass_email_step(b:int, _k:int) -> int =
  let st = rd64(b, 56) in let i = rd64(b, 32) in let len = rd64(b, 144) in
  let w = rd64(b, 40) in let sbase = rd64(b, 128) in let dbase = rd64(b, 136) in
  let z = (st != 0 || i >= len) ? (st == 0 ? wr64(b, 56, 1) : 0) :
    (let mend = d_email_match_end(b, sbase, i, len) in
     mend > i ?
       (w + 8 > 65536 ? wr64(b, 56, 2) :
        (u16_set(b,dbase,w,101)+u16_set(b,dbase,w+1,42)+u16_set(b,dbase,w+2,42)+u16_set(b,dbase,w+3,42)+
         u16_set(b,dbase,w+4,64)+u16_set(b,dbase,w+5,42)+u16_set(b,dbase,w+6,42)+u16_set(b,dbase,w+7,42)+
         wr64(b,40,w+8)+wr64(b,32,mend))) :
       (w >= 65536 ? wr64(b, 56, 2) : (u16_set(b, dbase, w, u16_get(b, sbase, i)) + wr64(b, 40, w + 1) + wr64(b, 32, i + 1)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_pass_email(b:int, sbase:int, len:int, dbase:int) -> int =
  let z = wr64(b, 56, 0) + wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 128, sbase) + wr64(b, 144, len) + wr64(b, 136, dbase) in
  let b1 = z != 999999999 ? iterate(d_pass_email_step, len + 1, b) : b in
  rd64(b1, 56) == 2 ? (0 - 1) : rd64(b1, 40);

// blob pass
effect(mmap)
fn d_blob_scan_step(b:int, _k:int) -> int =
  let j = rd64(b, 72) in let len = rd64(b, 144) in let sbase = rd64(b, 128) in
  let z = (rd64(b, 192) == 0 && j < len && d_is_blob_char(u16_get(b, sbase, j)) == 1) ? wr64(b, 72, j + 1) : wr64(b, 192, 1) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_pass_blob_step(b:int, _k:int) -> int =
  let st = rd64(b, 56) in let i = rd64(b, 32) in let len = rd64(b, 144) in
  let w = rd64(b, 40) in let sbase = rd64(b, 128) in let dbase = rd64(b, 136) in
  let z = (st != 0 || i >= len) ? (st == 0 ? wr64(b, 56, 1) : 0) :
    (d_is_blob_char(u16_get(b, sbase, i)) == 0 ?
      (w >= 65536 ? wr64(b, 56, 2) : (u16_set(b, dbase, w, u16_get(b, sbase, i)) + wr64(b, 40, w + 1) + wr64(b, 32, i + 1))) :
      (let z0 = wr64(b, 72, i) + wr64(b, 192, 0) in
       let b1 = z0 != 999999999 ? iterate(d_blob_scan_step, len - i, b) : b in
       let endp = rd64(b1, 72) in
       endp - i >= 25 ?
         (w + 6 > 65536 ? wr64(b1, 56, 2) :
          (u16_set(b1,dbase,w,60)+u16_set(b1,dbase,w+1,98)+u16_set(b1,dbase,w+2,108)+
           u16_set(b1,dbase,w+3,111)+u16_set(b1,dbase,w+4,98)+u16_set(b1,dbase,w+5,62)+
           wr64(b1,40,w+6)+wr64(b1,32,endp))) :
         (w >= 65536 ? wr64(b1, 56, 2) : (u16_set(b1, dbase, w, u16_get(b1, sbase, i)) + wr64(b1, 40, w + 1) + wr64(b1, 32, i + 1))))) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_pass_blob(b:int, sbase:int, len:int, dbase:int) -> int =
  let z = wr64(b, 56, 0) + wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 128, sbase) + wr64(b, 144, len) + wr64(b, 136, dbase) in
  let b1 = z != 999999999 ? iterate(d_pass_blob_step, len + 1, b) : b in
  rd64(b1, 56) == 2 ? (0 - 1) : rd64(b1, 40);

// phone pass
effect(mmap)
fn d_phone_scan_step(b:int, t:int) -> int =
  let st = rd64(b, 192) in let p1 = rd64(b, 200) in let len = rd64(b, 144) in let sbase = rd64(b, 128) in
  let idx = p1 + t in
  let z = (st != 0 || idx >= len) ? (st == 0 ? wr64(b, 192, 1) : 0) :
    (let c = u16_get(b, sbase, idx) in
     d_is_digit(c) == 1 ?
       (let digs = rd64(b, 216) + 1 in
        let next_ok = (idx + 1 >= len || d_is_alnum(u16_get(b, sbase, idx + 1)) == 0) ? 1 : 0 in
        wr64(b, 216, digs) + ((digs >= 7 && digs <= 15 && next_ok == 1) ? wr64(b, 224, idx + 1) : 0) +
        (digs >= 15 ? wr64(b, 192, 1) : 0)) :
       (d_is_phone_sep(c) == 0 ? wr64(b, 192, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_phone_match_end(b:int, sbase:int, pos:int, len:int) -> int =
  (pos > 0 && d_is_alnum(u16_get(b, sbase, pos - 1)) == 1) ? (0 - 1) :
  (let p1 = u16_get(b, sbase, pos) == 43 ? (pos + 1) : pos in
   (p1 >= len || d_is_digit(u16_get(b, sbase, p1)) == 0) ? (0 - 1) :
   (let z = wr64(b, 192, 0) + wr64(b, 200, p1) + wr64(b, 216, 0) + wr64(b, 224, 0) in
    let b1 = z != 999999999 ? iterate(d_phone_scan_step, len - p1, b) : b in
    rd64(b1, 224) > 0 ? rd64(b1, 224) : (0 - 1)));

effect(mmap)
fn d_pass_phone_step(b:int, _k:int) -> int =
  let st = rd64(b, 56) in let i = rd64(b, 32) in let len = rd64(b, 144) in
  let w = rd64(b, 40) in let sbase = rd64(b, 128) in let dbase = rd64(b, 136) in
  let z = (st != 0 || i >= len) ? (st == 0 ? wr64(b, 56, 1) : 0) :
    (let mend = d_phone_match_end(b, sbase, i, len) in
     mend > i ?
       (w + 7 > 65536 ? wr64(b, 56, 2) :
        (u16_set(b,dbase,w,35)+u16_set(b,dbase,w+1,35)+u16_set(b,dbase,w+2,35)+u16_set(b,dbase,w+3,35)+
         u16_set(b,dbase,w+4,35)+u16_set(b,dbase,w+5,35)+u16_set(b,dbase,w+6,35)+
         wr64(b,40,w+7)+wr64(b,32,mend))) :
       (w >= 65536 ? wr64(b, 56, 2) : (u16_set(b, dbase, w, u16_get(b, sbase, i)) + wr64(b, 40, w + 1) + wr64(b, 32, i + 1)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_pass_phone(b:int, sbase:int, len:int, dbase:int) -> int =
  let z = wr64(b, 56, 0) + wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 128, sbase) + wr64(b, 144, len) + wr64(b, 136, dbase) in
  let b1 = z != 999999999 ? iterate(d_pass_phone_step, len + 1, b) : b in
  rd64(b1, 56) == 2 ? (0 - 1) : rd64(b1, 40);

// digits pass
effect(mmap)
fn d_dig_scan_step(b:int, _k:int) -> int =
  let j = rd64(b, 72) in let len = rd64(b, 144) in let sbase = rd64(b, 128) in
  let z = (rd64(b, 192) == 0 && j < len && d_is_digit(u16_get(b, sbase, j)) == 1) ? wr64(b, 72, j + 1) : wr64(b, 192, 1) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_pass_digits_step(b:int, _k:int) -> int =
  let st = rd64(b, 56) in let i = rd64(b, 32) in let len = rd64(b, 144) in
  let w = rd64(b, 40) in let sbase = rd64(b, 128) in let dbase = rd64(b, 136) in
  let z = (st != 0 || i >= len) ? (st == 0 ? wr64(b, 56, 1) : 0) :
    (d_is_digit(u16_get(b, sbase, i)) == 0 ?
      (w >= 65536 ? wr64(b, 56, 2) : (u16_set(b, dbase, w, u16_get(b, sbase, i)) + wr64(b, 40, w + 1) + wr64(b, 32, i + 1))) :
      (let z0 = wr64(b, 72, i) + wr64(b, 192, 0) in
       let b1 = z0 != 999999999 ? iterate(d_dig_scan_step, len - i, b) : b in
       let endp = rd64(b1, 72) in
       endp - i >= 7 ?
         (w + 7 > 65536 ? wr64(b1, 56, 2) :
          (u16_set(b1,dbase,w,35)+u16_set(b1,dbase,w+1,35)+u16_set(b1,dbase,w+2,35)+u16_set(b1,dbase,w+3,35)+
           u16_set(b1,dbase,w+4,35)+u16_set(b1,dbase,w+5,35)+u16_set(b1,dbase,w+6,35)+
           wr64(b1,40,w+7)+wr64(b1,32,endp))) :
         (w >= 65536 ? wr64(b1, 56, 2) : (u16_set(b1, dbase, w, u16_get(b1, sbase, i)) + wr64(b1, 40, w + 1) + wr64(b1, 32, i + 1))))) in
  z != 999999999 ? b : b;

effect(mmap)
fn d_pass_digits(b:int, sbase:int, len:int, dbase:int) -> int =
  let z = wr64(b, 56, 0) + wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 128, sbase) + wr64(b, 144, len) + wr64(b, 136, dbase) in
  let b1 = z != 999999999 ? iterate(d_pass_digits_step, len + 1, b) : b in
  rd64(b1, 56) == 2 ? (0 - 1) : rd64(b1, 40);

effect(mmap)
fn d_run_mask(b:int, len:int) -> int =
  let l1 = d_pass_url(b, 131072, len, 262144) in
  l1 < 0 ? (0 - 1) :
  (let l2 = d_pass_email(b, 262144, l1, 131072) in
   l2 < 0 ? (0 - 1) :
   (let l3 = d_pass_blob(b, 131072, l2, 262144) in
    l3 < 0 ? (0 - 1) :
    (let l4 = d_pass_phone(b, 262144, l3, 131072) in
     l4 < 0 ? (0 - 1) :
     d_pass_digits(b, 131072, l4, 262144))));

// =====================================================================
// Module 2: Streaming FIPS 180-4 SHA-256
// =====================================================================
fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
fn sha_load_w(b:int, i:int) -> int =
  let off = rd64(b, 400) + i * 4 in
  let w = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
  let z = wr64(b, 512 + i * 8, w & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = rd64(b, 512 + (i - 15) * 8) in
  let w2 = rd64(b, 512 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (rd64(b, 512 + (i - 16) * 8) + s0 + rd64(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  let z = wr64(b, 512 + i * 8, w) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_round(b:int, i:int) -> int =
  let a = rd64(b, 320) in let bb = rd64(b, 328) in let c = rd64(b, 336) in let d = rd64(b, 344) in
  let e = rd64(b, 352) in let f = rd64(b, 360) in let g = rd64(b, 368) in let h = rd64(b, 376) in
  let S1 = (ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + sha256_k(i) + rd64(b, 512 + i * 8)) & 4294967295 in
  let S0 = (ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22)) & 4294967295 in
  let maj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = wr64(b, 376, g) + wr64(b, 368, f) + wr64(b, 360, e) + wr64(b, 352, (d + t1) & 4294967295) +
          wr64(b, 344, c) + wr64(b, 336, bb) + wr64(b, 328, a) + wr64(b, 320, (t1 + t2) & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  let z = wr64(b, 256 + i * 8, (rd64(b, 256 + i * 8) + rd64(b, 320 + i * 8)) & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  let z = wr64(b, 320 + i * 8, rd64(b, 256 + i * 8)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = wr64(b, 400, blk_off) in
  let b1 = z0 != 999999999 ? iterate(sha_load_w, 16, b) : b in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_feed_byte(b:int, raw:int) -> int =
  let mode = rd64(b, 176) in
  let skip = (mode == 1 && (raw == 45 || raw == 32 || (raw >= 9 && raw <= 13))) ? 1 : 0 in
  skip == 1 ? b :
  (let v = (mode == 1 && raw >= 65 && raw <= 90) ? (raw + 32) : raw in
   let bp = rd64(b, 168) in
   let z = buf_set_byte(b, 1024 + bp, v) + wr64(b, 160, rd64(b, 160) + 1) + wr64(b, 168, bp + 1) in
   let b1 = z != 999999999 ? b : b in
   bp + 1 == 64 ? (let b2 = sha_compress(b1, 1024) in (wr64(b2, 168, 0) != 999999999 ? b2 : b2)) : b1);

effect(mmap)
fn sha_feed_chunk_step(b:int, i:int) -> int =
  let n = rd64(b, 0) in
  i < n ? sha_feed_byte(b, buf_byte(b, 65536 + i)) : b;

effect(mmap, read)
fn sha_read_loop_step(b:int, _k:int) -> int =
  let st = rd64(b, 56) in
  let n = st != 0 ? 0 : sys_read(0, b + 65536, 65536) in
  st != 0 ? b :
  (n < 0 ? (wr64(b, 56, 2) != 999999999 ? b : b) :
   (n == 0 ? (wr64(b, 56, 1) != 999999999 ? b : b) :
    (let z = wr64(b, 0, n) in
     let b1 = z != 999999999 ? b : b in
     iterate(sha_feed_chunk_step, n, b1))));

effect(mmap)
fn sha_zero_tail(b:int, i:int) -> int =
  let bp = rd64(b, 168) in
  let z = (bp + i < 64) ? buf_set_byte(b, 1024 + bp + i, 0) : 0 in
  z != 999999999 ? b : b;

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap, write)
fn sha_emit_hex_step(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let z =
    sys_write_byte(1, hex_ch((w >> 28) & 15)) + sys_write_byte(1, hex_ch((w >> 24) & 15)) +
    sys_write_byte(1, hex_ch((w >> 20) & 15)) + sys_write_byte(1, hex_ch((w >> 16) & 15)) +
    sys_write_byte(1, hex_ch((w >> 12) & 15)) + sys_write_byte(1, hex_ch((w >> 8) & 15)) +
    sys_write_byte(1, hex_ch((w >> 4) & 15)) + sys_write_byte(1, hex_ch(w & 15)) in
  z != 999999999 ? b : b;

effect(mmap, read, write, exit_group)
fn cmd_sha_stream(b:int, argc:int, mode:int) -> int =
  argc != 2 ? (err_argc(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
  (let z0 = wr64(b, 256, 1779033703) + wr64(b, 264, 3144134277) +
            wr64(b, 272, 1013904242) + wr64(b, 280, 2773480762) +
            wr64(b, 288, 1359893119) + wr64(b, 296, 2600822924) +
            wr64(b, 304, 528734635) + wr64(b, 312, 1541459225) +
            wr64(b, 160, 0) + wr64(b, 168, 0) + wr64(b, 176, mode) + wr64(b, 56, 0) in
   let b1 = z0 != 999999999 ? iterate(sha_read_loop_step, 1024, b) : b in
   rd64(b1, 56) != 1 ? (err_stdin(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
   (let total = rd64(b1, 160) in
    let bits = total * 8 in
    let bp0 = rd64(b1, 168) in
    let z1 = buf_set_byte(b1, 1024 + bp0, 128) + wr64(b1, 168, bp0 + 1) in
    let b2 = z1 != 999999999 ? iterate(sha_zero_tail, 64, b1) : b1 in
    let bp1 = rd64(b2, 168) in
    let b3 = bp1 > 56 ?
      (let bc = sha_compress(b2, 1024) in
       let z2 = wr64(bc, 168, 0) in
       z2 != 999999999 ? iterate(sha_zero_tail, 64, bc) : bc) : b2 in
    let z3 =
      buf_set_byte(b3, 1024 + 56, (bits >> 56) & 255) +
      buf_set_byte(b3, 1024 + 57, (bits >> 48) & 255) +
      buf_set_byte(b3, 1024 + 58, (bits >> 40) & 255) +
      buf_set_byte(b3, 1024 + 59, (bits >> 32) & 255) +
      buf_set_byte(b3, 1024 + 60, (bits >> 24) & 255) +
      buf_set_byte(b3, 1024 + 61, (bits >> 16) & 255) +
      buf_set_byte(b3, 1024 + 62, (bits >> 8) & 255) +
      buf_set_byte(b3, 1024 + 63, bits & 255) in
    let b4 = z3 != 999999999 ? sha_compress(b3, 1024) : b3 in
    let b5 = iterate(sha_emit_hex_step, 8, b4) in
    let w = sys_write_byte(1, 10) + (rd64(b5, 160) >= 0 ? 0 : 0) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

// =====================================================================
// Module 3: reaction-policy-json (iterative, zero recursion)
// =====================================================================
fn jp_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
   ((c >= 65 && c <= 70) ? (c - 55) : (0 - 1)));

effect(mmap)
fn jp_skip_ws_step(b:int, _k:int) -> int =
  let pos = rd64(b, 64) in let jlen = rd64(b, 0) in
  let z = (rd64(b, 192) == 0 && pos < jlen && jp_is_ws(buf_byte(b, 65536 + pos)) == 1) ? wr64(b, 64, pos + 1) : wr64(b, 192, 1) in
  z != 999999999 ? b : b;

effect(mmap)
fn jp_skip_ws(b:int) -> int =
  let z = wr64(b, 192, 0) in
  z != 999999999 ? iterate(jp_skip_ws_step, rd64(b, 0) + 1, b) : b;

effect(mmap)
fn jp_str_step(b:int, _k:int) -> int =
  let st = rd64(b, 56) in let pos = rd64(b, 64) in let jlen = rd64(b, 0) in
  let o = rd64(b, 40) in let store = rd64(b, 136) in
  let z = (st != 0) ? 0 :
    (pos >= jlen ? wr64(b, 56, 2) :
     (let c = buf_byte(b, 65536 + pos) in
      c == 34 ? (wr64(b, 64, pos + 1) + wr64(b, 56, 1)) :
      (c < 32 ? wr64(b, 56, 2) :
       (c == 92 ?
         (pos + 1 >= jlen ? wr64(b, 56, 2) :
          (let e = buf_byte(b, 65536 + pos + 1) in
           let simple = (e==34 || e==92 || e==47) ? e : (e==98 ? 8 : (e==102 ? 12 : (e==110 ? 10 : (e==114 ? 13 : (e==116 ? 9 : (0-1)))))) in
           simple >= 0 ?
             (store == 0 ? (wr64(b, 40, o + 1) + wr64(b, 64, pos + 2)) :
              (o >= 4096 ? wr64(b, 56, 2) : (u16_set(b, 16384, o, simple) + wr64(b, 40, o + 1) + wr64(b, 64, pos + 2)))) :
             (e == 117 ?
               (pos + 5 >= jlen ? wr64(b, 56, 2) :
                (let h0 = hex_val(buf_byte(b, 65536+pos+2)) in let h1 = hex_val(buf_byte(b, 65536+pos+3)) in
                 let h2 = hex_val(buf_byte(b, 65536+pos+4)) in let h3 = hex_val(buf_byte(b, 65536+pos+5)) in
                 (h0 < 0 || h1 < 0 || h2 < 0 || h3 < 0) ? wr64(b, 56, 2) :
                 (let u = (h0 << 12) | (h1 << 8) | (h2 << 4) | h3 in
                  store == 0 ? (wr64(b, 40, o + 1) + wr64(b, 64, pos + 6)) :
                  (o >= 4096 ? wr64(b, 56, 2) : (u16_set(b, 16384, o, u) + wr64(b, 40, o + 1) + wr64(b, 64, pos + 6)))))) :
               wr64(b, 56, 2)))) :
         (c < 128 ?
           (store == 0 ? (wr64(b, 40, o + 1) + wr64(b, 64, pos + 1)) :
            (o >= 4096 ? wr64(b, 56, 2) : (u16_set(b, 16384, o, c) + wr64(b, 40, o + 1) + wr64(b, 64, pos + 1)))) :
           (let b1 = (pos+1 < jlen) ? buf_byte(b, 65536+pos+1) : 0 in
            let b2 = (pos+2 < jlen) ? buf_byte(b, 65536+pos+2) : 0 in
            let b3 = (pos+3 < jlen) ? buf_byte(b, 65536+pos+3) : 0 in
            let is2 = ((c & 224) == 192 && pos+1 < jlen && (b1 & 192) == 128) ? 1 : 0 in
            let is3 = ((c & 240) == 224 && pos+2 < jlen && (b1 & 192) == 128 && (b2 & 192) == 128) ? 1 : 0 in
            let is4 = ((c & 248) == 240 && pos+3 < jlen && (b1 & 192) == 128 && (b2 & 192) == 128 && (b3 & 192) == 128) ? 1 : 0 in
            let cp = is2 == 1 ? (((c & 31) << 6) | (b1 & 63)) :
              (is3 == 1 ? (((c & 15) << 12) | ((b1 & 63) << 6) | (b2 & 63)) :
               (is4 == 1 ? (((c & 7) << 18) | ((b1 & 63) << 12) | ((b2 & 63) << 6) | (b3 & 63)) : 0)) in
            let adv = is2 == 1 ? 2 : (is3 == 1 ? 3 : (is4 == 1 ? 4 : 0)) in
            let ok = (adv == 2 && cp >= 128) || (adv == 3 && cp >= 2048 && (cp < 55296 || cp > 57343)) || (adv == 4 && cp >= 65536 && cp <= 1114111) ? 1 : 0 in
            ok == 0 ? wr64(b, 56, 2) :
            (store == 0 ? (wr64(b, 40, o + 1) + wr64(b, 64, pos + adv)) :
             (cp <= 65535 ?
               (o >= 4096 ? wr64(b, 56, 2) : (u16_set(b, 16384, o, cp) + wr64(b, 40, o + 1) + wr64(b, 64, pos + adv))) :
               (o + 2 > 4096 ? wr64(b, 56, 2) :
                (let v = cp - 65536 in
                 u16_set(b, 16384, o, 55296 + (v >> 10)) + u16_set(b, 16384, o + 1, 56320 + (v & 1023)) +
                 wr64(b, 40, o + 2) + wr64(b, 64, pos + adv))))))))))) in
  z != 999999999 ? b : b;

effect(mmap)
fn jp_parse_string(b:int, store:int) -> int =
  let pos = rd64(b, 64) in let jlen = rd64(b, 0) in
  (pos >= jlen || buf_byte(b, 65536 + pos) != 34) ? (0 - 1) :
  (let z = wr64(b, 64, pos + 1) + wr64(b, 56, 0) + wr64(b, 40, 0) + wr64(b, 136, store) in
   let b1 = z != 999999999 ? iterate(jp_str_step, jlen - pos + 1, b) : b in
   rd64(b1, 56) == 1 ? rd64(b1, 40) : (0 - 1));

effect(mmap)
fn jp_num_dig_step(b:int, _k:int) -> int =
  let pos = rd64(b, 64) in let jlen = rd64(b, 0) in
  let c = pos < jlen ? buf_byte(b, 65536 + pos) : 0 in
  let z = (rd64(b, 192) == 0 && pos < jlen && c >= 48 && c <= 57) ?
    (wr64(b, 64, pos + 1) + (c >= 49 && rd64(b, 208) == 1 ? wr64(b, 200, 1) : 0)) : wr64(b, 192, 1) in
  z != 999999999 ? b : b;

effect(mmap)
fn jp_parse_number(b:int) -> int =
  let jlen = rd64(b, 0) in
  let z0 = wr64(b, 200, 0) + wr64(b, 208, 1) in
  let p0 = z0 != 999999999 ? rd64(b, 64) : 0 in
  let p1 = (p0 < jlen && buf_byte(b, 65536 + p0) == 45) ? (p0 + 1) : p0 in
  p1 >= jlen ? 0 :
  (let c0 = buf_byte(b, 65536 + p1) in
   let p2 = c0 == 48 ? (p1 + 1) :
     ((c0 >= 49 && c0 <= 57) ?
       (let z1 = wr64(b, 64, p1 + 1) + wr64(b, 192, 0) + wr64(b, 200, 1) in
        let b1 = z1 != 999999999 ? iterate(jp_num_dig_step, jlen - p1, b) : b in
        rd64(b1, 64)) : (0 - 1)) in
   p2 < 0 ? 0 :
   (let has_dot = (p2 < jlen && buf_byte(b, 65536 + p2) == 46) ? 1 : 0 in
    let p3 = has_dot == 0 ? p2 :
      ((p2 + 1 >= jlen || buf_byte(b, 65536 + p2 + 1) < 48 || buf_byte(b, 65536 + p2 + 1) > 57) ? (0 - 1) :
       (let z2 = wr64(b, 64, p2 + 1) + wr64(b, 192, 0) in
        let b2 = z2 != 999999999 ? iterate(jp_num_dig_step, jlen - p2, b) : b in
        rd64(b2, 64))) in
    p3 < 0 ? 0 :
    (let c_e = p3 < jlen ? buf_byte(b, 65536 + p3) : 0 in
     let p4 = (c_e != 101 && c_e != 69) ? p3 :
       (let pe1 = (p3 + 1 < jlen && (buf_byte(b, 65536 + p3 + 1) == 43 || buf_byte(b, 65536 + p3 + 1) == 45)) ? (p3 + 2) : (p3 + 1) in
        (pe1 >= jlen || buf_byte(b, 65536 + pe1) < 48 || buf_byte(b, 65536 + pe1) > 57) ? (0 - 1) :
        (let z3 = wr64(b, 64, pe1) + wr64(b, 192, 0) + wr64(b, 208, 0) in
         let b3 = z3 != 999999999 ? iterate(jp_num_dig_step, jlen - pe1, b) : b in
         rd64(b3, 64))) in
     p4 < 0 ? 0 : (wr64(b, 64, p4) != 999999999 ? 1 : 1))));

effect(mmap)
fn jp_match_true(b:int) -> int =
  let p = rd64(b, 64) in let jlen = rd64(b, 0) in
  (p + 4 <= jlen && buf_byte(b,65536+p)==116 && buf_byte(b,65536+p+1)==114 && buf_byte(b,65536+p+2)==117 && buf_byte(b,65536+p+3)==101) ?
    (wr64(b,64,p+4)+wr64(b,200,1) != 999999999 ? 1 : 1) : 0;

effect(mmap)
fn jp_match_false(b:int) -> int =
  let p = rd64(b, 64) in let jlen = rd64(b, 0) in
  (p + 5 <= jlen && buf_byte(b,65536+p)==102 && buf_byte(b,65536+p+1)==97 && buf_byte(b,65536+p+2)==108 && buf_byte(b,65536+p+3)==115 && buf_byte(b,65536+p+4)==101) ?
    (wr64(b,64,p+5)+wr64(b,200,0) != 999999999 ? 1 : 1) : 0;

effect(mmap)
fn jp_match_null(b:int) -> int =
  let p = rd64(b, 64) in let jlen = rd64(b, 0) in
  (p + 4 <= jlen && buf_byte(b,65536+p)==110 && buf_byte(b,65536+p+1)==117 && buf_byte(b,65536+p+2)==108 && buf_byte(b,65536+p+3)==108) ?
    (wr64(b,64,p+4)+wr64(b,200,0) != 999999999 ? 1 : 1) : 0;

// Iterative strict JSON value skipper (stack at 4096)
// state 232: 0=running, 1=done, 2=err
// state 240: stack depth
// state 248: expect (0=value, 1=key_or_end, 2=colon, 3=comma_or_end, 4=val_or_arr_end)
effect(mmap)
fn jp_skip_val_step(b:int, _k:int) -> int =
  let st = rd64(b, 232) in
  let b0 = st == 0 ? jp_skip_ws(b) : b in
  let pos = rd64(b0, 64) in let jlen = rd64(b0, 0) in
  let d = rd64(b0, 240) in let ex = rd64(b0, 248) in
  let c = pos < jlen ? buf_byte(b0, 65536 + pos) : (0 - 1) in
  let z = st != 0 ? 0 :
    (ex == 1 ?
      (c == 125 ?
        (d == 0 ? wr64(b0, 232, 2) : (wr64(b0, 64, pos + 1) + wr64(b0, 240, d - 1) + (d - 1 == 0 ? wr64(b0, 232, 1) : wr64(b0, 248, 3)))) :
        (c == 34 ? (jp_parse_string(b0, 0) < 0 ? wr64(b0, 232, 2) : wr64(b0, 248, 2)) : wr64(b0, 232, 2))) :
     (ex == 2 ?
      (c == 58 ? (wr64(b0, 64, pos + 1) + wr64(b0, 248, 0)) : wr64(b0, 232, 2)) :
     (ex == 3 ?
      (d == 0 ? wr64(b0, 232, 1) :
       (let top = rd64(b0, 4096 + (d - 1) * 8) in
        (top == 1 && c == 125) || (top == 2 && c == 93) ?
          (wr64(b0, 64, pos + 1) + wr64(b0, 240, d - 1) + (d - 1 == 0 ? wr64(b0, 232, 1) : wr64(b0, 248, 3))) :
          (c == 44 ? (wr64(b0, 64, pos + 1) + wr64(b0, 248, top == 1 ? 5 : 0)) : wr64(b0, 232, 2)))) :
     (ex == 5 ?
      (c == 34 ? (jp_parse_string(b0, 0) < 0 ? wr64(b0, 232, 2) : wr64(b0, 248, 2)) : wr64(b0, 232, 2)) :
     (ex == 4 ?
      (c == 93 ?
        (d == 0 ? wr64(b0, 232, 2) : (wr64(b0, 64, pos + 1) + wr64(b0, 240, d - 1) + (d - 1 == 0 ? wr64(b0, 232, 1) : wr64(b0, 248, 3)))) :
        wr64(b0, 248, 0)) :
     // ex == 0: value
     (c == 123 ?
       (d >= 64 ? wr64(b0, 232, 2) : (wr64(b0, 4096 + d * 8, 1) + wr64(b0, 240, d + 1) + wr64(b0, 64, pos + 1) + wr64(b0, 248, 1))) :
      (c == 91 ?
       (d >= 64 ? wr64(b0, 232, 2) : (wr64(b0, 4096 + d * 8, 2) + wr64(b0, 240, d + 1) + wr64(b0, 64, pos + 1) + wr64(b0, 248, 4))) :
       (c == 34 ? (jp_parse_string(b0, 0) < 0 ? wr64(b0, 232, 2) : (wr64(b0, 200, rd64(b0, 40) > 0 ? 1 : 0) + (d == 0 ? wr64(b0, 232, 1) : wr64(b0, 248, 3)))) :
        (c == 116 ? (jp_match_true(b0) == 0 ? wr64(b0, 232, 2) : (d == 0 ? wr64(b0, 232, 1) : wr64(b0, 248, 3))) :
         (c == 102 ? (jp_match_false(b0) == 0 ? wr64(b0, 232, 2) : (d == 0 ? wr64(b0, 232, 1) : wr64(b0, 248, 3))) :
          (c == 110 ? (jp_match_null(b0) == 0 ? wr64(b0, 232, 2) : (d == 0 ? wr64(b0, 232, 1) : wr64(b0, 248, 3))) :
           ((c == 45 || (c >= 48 && c <= 57)) ? (jp_parse_number(b0) == 0 ? wr64(b0, 232, 2) : (d == 0 ? wr64(b0, 232, 1) : wr64(b0, 248, 3))) :
            wr64(b0, 232, 2))))))))))))) in
  z != 999999999 ? b0 : b0;

effect(mmap)
fn jp_skip_value(b:int) -> int =
  let z = wr64(b, 232, 0) + wr64(b, 240, 0) + wr64(b, 248, 0) in
  let b1 = z != 999999999 ? iterate(jp_skip_val_step, rd64(b, 0) * 2 + 4, b) : b in
  rd64(b1, 232) == 1 ? 1 : 0;

fn jstr_is_disabled(b:int, klen:int) -> int =
  (klen == 8 && u16_get(b,16384,0)==100 && u16_get(b,16384,1)==105 && u16_get(b,16384,2)==115 && u16_get(b,16384,3)==97 &&
   u16_get(b,16384,4)==98 && u16_get(b,16384,5)==108 && u16_get(b,16384,6)==101 && u16_get(b,16384,7)==100) ? 1 : 0;

fn jstr_is_allowed(b:int, klen:int) -> int =
  (klen == 7 && u16_get(b,16384,0)==97 && u16_get(b,16384,1)==108 && u16_get(b,16384,2)==108 && u16_get(b,16384,3)==111 &&
   u16_get(b,16384,4)==119 && u16_get(b,16384,5)==101 && u16_get(b,16384,6)==100) ? 1 : 0;

effect(mmap)
fn jstr_eq_emoji_step(b:int, i:int) -> int =
  let z = u16_get(b, 16384, i) != u16_get(b, 8192, i) ? wr64(b, 192, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn jstr_eq_emoji(b:int, slen:int) -> int =
  slen != rd64(b, 80) ? 0 :
  (let z = wr64(b, 192, 1) in
   let b1 = z != 999999999 ? iterate(jstr_eq_emoji_step, slen, b) : b in
   rd64(b1, 192));

// top-level allowed array loop: state 224 (0=run, 1=done, 2=err)
effect(mmap)
fn rp_arr_step(b:int, _k:int) -> int =
  let ast = rd64(b, 224) in
  let b0 = ast == 0 ? jp_skip_ws(b) : b in
  let pos = rd64(b0, 64) in let jlen = rd64(b0, 0) in
  let c = pos < jlen ? buf_byte(b0, 65536 + pos) : (0 - 1) in
  let z = ast != 0 ? 0 :
    (let okv = c == 34 ?
       (let slen = jp_parse_string(b0, 1) in slen < 0 ? 0 : ((jstr_eq_emoji(b0, slen) == 1 ? wr64(b0, 120, 1) : 0) != 999999999 ? 1 : 1)) :
       jp_skip_value(b0) in
     okv == 0 ? wr64(b0, 224, 2) :
     (let b1 = jp_skip_ws(b0) in
      let p2 = rd64(b1, 64) in
      p2 >= jlen ? wr64(b1, 224, 2) :
      (let c2 = buf_byte(b1, 65536 + p2) in
       c2 == 44 ? wr64(b1, 64, p2 + 1) : (c2 == 93 ? (wr64(b1, 64, p2 + 1) + wr64(b1, 224, 1)) : wr64(b1, 224, 2))))) in
  z != 999999999 ? b0 : b0;

// top-level object loop: state 216 (0=run, 1=done, 2=fail_open)
effect(mmap)
fn rp_obj_step(b:int, _k:int) -> int =
  let ost = rd64(b, 216) in
  let b0 = ost == 0 ? jp_skip_ws(b) : b in
  let klen = ost == 0 ? jp_parse_string(b0, 1) : (0 - 1) in
  let is_dis = (ost == 0 && klen >= 0) ? jstr_is_disabled(b0, klen) : 0 in
  let is_all = (ost == 0 && klen >= 0) ? jstr_is_allowed(b0, klen) : 0 in
  let b1 = (ost == 0 && klen >= 0) ? jp_skip_ws(b0) : b0 in
  let p1 = rd64(b1, 64) in let jlen = rd64(b1, 0) in
  let z = ost != 0 ? 0 :
    ((klen < 0 || p1 >= jlen || buf_byte(b1, 65536 + p1) != 58) ? wr64(b1, 216, 2) :
     (let z0 = wr64(b1, 64, p1 + 1) in
      let b2 = z0 != 999999999 ? jp_skip_ws(b1) : b1 in
      let okv = is_dis == 1 ?
        (let r = jp_skip_value(b2) in r == 0 ? 0 : ((wr64(b2, 88, 1) + wr64(b2, 96, rd64(b2, 200))) != 999999999 ? 1 : 1)) :
        (is_all == 1 ?
          (let z1 = wr64(b2, 104, 1) + wr64(b2, 120, 0) in
           let p2 = z1 != 999999999 ? rd64(b2, 64) : 0 in
           (p2 < jlen && buf_byte(b2, 65536 + p2) == 91) ?
             (let z2 = wr64(b2, 112, 1) + wr64(b2, 64, p2 + 1) in
              let b3 = z2 != 999999999 ? jp_skip_ws(b2) : b2 in
              let p3 = rd64(b3, 64) in
              (p3 < jlen && buf_byte(b3, 65536 + p3) == 93) ?
                (wr64(b3, 64, p3 + 1) != 999999999 ? 1 : 1) :
                (let z3 = wr64(b3, 224, 0) in
                 let b4 = z3 != 999999999 ? iterate(rp_arr_step, jlen + 1, b3) : b3 in
                 rd64(b4, 224) == 1 ? 1 : 0)) :
             (wr64(b2, 112, 0) != 999999999 ? jp_skip_value(b2) : 0)) :
          jp_skip_value(b2)) in
      okv == 0 ? wr64(b2, 216, 2) :
      (let b5 = jp_skip_ws(b2) in
       let p4 = rd64(b5, 64) in
       p4 >= jlen ? wr64(b5, 216, 2) :
       (let c4 = buf_byte(b5, 65536 + p4) in
        c4 == 44 ? wr64(b5, 64, p4 + 1) : (c4 == 125 ? (wr64(b5, 64, p4 + 1) + wr64(b5, 216, 1)) : wr64(b5, 216, 2)))))) in
  z != 999999999 ? b1 : b1;

effect(mmap)
fn copy_emoji_arg_step(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  let z = rd64(b, 192) != 0 ? 0 : (c == 0 ? wr64(b, 192, 1) : (buf_set_byte(b, 393216 + i, c) + wr64(b, 72, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap, read, write, exit_group)
fn cmd_reaction_policy(b:int, argc:int) -> int =
  argc != 3 ? (err_argc(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
  (let n = read_all_stdin(b) in
   n < 0 ? (err_stdin(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
   (let z0 = wr64(b, 192, 0) + wr64(b, 72, 0) in
    let b1 = z0 != 999999999 ? iterate(copy_emoji_arg_step, 4096, b) : b in
    let elen = utf8_to_u16_run(b1, 393216, rd64(b1, 72), 8192, 1024) in
    elen < 0 ? (err_emoji(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
    (let z1 = wr64(b1, 0, n) + wr64(b1, 64, 0) + wr64(b1, 80, elen) +
              wr64(b1, 88, 0) + wr64(b1, 96, 0) + wr64(b1, 104, 0) + wr64(b1, 112, 0) + wr64(b1, 120, 0) in
     let b2 = z1 != 999999999 ? jp_skip_ws(b1) : b1 in
     let p0 = rd64(b2, 64) in
     let allow = (p0 >= n || buf_byte(b2, 65536 + p0) != 123) ? 1 :
       (let z2 = wr64(b2, 64, p0 + 1) in
        let b3 = z2 != 999999999 ? jp_skip_ws(b2) : b2 in
        let p1 = rd64(b3, 64) in
        let b4 = (p1 < n && buf_byte(b3, 65536 + p1) == 125) ?
          (wr64(b3, 64, p1 + 1) + wr64(b3, 216, 1) != 999999999 ? b3 : b3) :
          (let z3 = wr64(b3, 216, 0) in
           z3 != 999999999 ? iterate(rp_obj_step, n + 1, b3) : b3) in
        rd64(b4, 216) != 1 ? 1 :
        (let b5 = jp_skip_ws(b4) in
         rd64(b5, 64) != n ? 1 :
         ((rd64(b5, 88) == 1 && rd64(b5, 96) != 0) ? 0 :
          ((rd64(b5, 104) == 0 || rd64(b5, 112) == 0) ? 1 : (rd64(b5, 120) == 1 ? 1 : 0))))) in
     let w = sys_write_byte(1, allow == 1 ? 49 : 48) + sys_write_byte(1, 10) in
     sys_exit(w < (0 - 1000000) ? 99 : 0))));

// =====================================================================
// diag-* commands
// =====================================================================
effect(mmap)
fn parse_u32_step(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  let v = rd64(b, 184) in
  let z = rd64(b, 192) != 0 ? 0 :
    (c == 0 ? (i == 0 ? wr64(b, 192, 2) : wr64(b, 192, 1)) :
     ((c < 48 || c > 57) ? wr64(b, 192, 2) :
      (let nv = v * 10 + (c - 48) in nv > 2147483647 ? wr64(b, 192, 2) : wr64(b, 184, nv)))) in
  z != 999999999 ? b : b;

effect(mmap, read, write, exit_group)
fn cmd_diag_sanitize(b:int, argc:int) -> int =
  argc != 2 ? (err_argc(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
  (let n = read_all_stdin(b) in
   n < 0 ? (err_stdin(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
   (let ulen = utf8_to_u16_run(b, 65536, n, 131072, 65536) in
    ulen < 0 ? (err_cap(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
    (let olen = d_sanitize(b, 131072, ulen, 262144) in
     olen < 0 ? (err_cap(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
     (let blen = u16_to_utf8_run(b, 262144, olen, 393216, 262144) in
      blen < 0 ? (err_cap(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
      (let z = wr64(b, 24, blen) in
       let b1 = z != 999999999 ? iterate(write_all_step, blen, b) : b in
       sys_exit(rd64(b1, 24) >= 0 ? 0 : 99))))));

effect(mmap, read, write, exit_group)
fn cmd_diag_mask(b:int, argc:int) -> int =
  argc != 2 ? (err_argc(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
  (let n = read_all_stdin(b) in
   n < 0 ? (err_stdin(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
   (let ulen = utf8_to_u16_run(b, 65536, n, 131072, 65536) in
    ulen < 0 ? (err_cap(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
    (let olen = d_run_mask(b, ulen) in
     olen < 0 ? (err_cap(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
     (let blen = u16_to_utf8_run(b, 262144, olen, 393216, 262144) in
      blen < 0 ? (err_cap(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
      (let z = wr64(b, 24, blen) in
       let b1 = z != 999999999 ? iterate(write_all_step, blen, b) : b in
       sys_exit(rd64(b1, 24) >= 0 ? 0 : 99))))));

effect(mmap, read, write, exit_group)
fn cmd_diag_redact(b:int, argc:int) -> int =
  argc != 3 ? (err_argc(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
  (let z0 = wr64(b, 184, 0) + wr64(b, 192, 0) in
   let bp = z0 != 999999999 ? iterate(parse_u32_step, 32, b) : b in
   rd64(bp, 192) != 1 ? (err_max_chars(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
   (let maxc = rd64(bp, 184) in
    let n = read_all_stdin(bp) in
    n < 0 ? (err_stdin(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
    (let ulen = utf8_to_u16_run(bp, 65536, n, 131072, 65536) in
     ulen < 0 ? (err_cap(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
     (let slen = d_sanitize(bp, 131072, ulen, 262144) in
      slen < 0 ? (err_cap(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
      (let olen0 = d_pass_url(bp, 262144, slen, 131072) in
       let olen1 = olen0 < 0 ? (0 - 1) : d_pass_email(bp, 131072, olen0, 262144) in
       let olen2 = olen1 < 0 ? (0 - 1) : d_pass_blob(bp, 262144, olen1, 131072) in
       let olen3 = olen2 < 0 ? (0 - 1) : d_pass_phone(bp, 131072, olen2, 262144) in
       let olen4 = olen3 < 0 ? (0 - 1) : d_pass_digits(bp, 262144, olen3, 131072) in
       olen4 < 0 ? (err_cap(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
       (let olen = olen4 > maxc ? maxc : olen4 in
        let blen = u16_to_utf8_run(bp, 131072, olen, 393216, 262144) in
        blen < 0 ? (err_cap(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
        (let z = wr64(bp, 24, blen) in
         let b1 = z != 999999999 ? iterate(write_all_step, blen, bp) : bp in
         sys_exit(rd64(b1, 24) >= 0 ? 0 : 99))))))));

effect(mmap, read, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(4194304) in
  let argc = cli_argc() in
  argc < 2 ? (err_usage(0) != 999999999 ? sys_exit(2) : sys_exit(2)) :
  ((cli_argv_byte(1,0)==100 && cli_argv_byte(1,1)==105 && cli_argv_byte(1,2)==97 && cli_argv_byte(1,3)==103 && cli_argv_byte(1,4)==45 && cli_argv_byte(1,5)==115 && cli_argv_byte(1,6)==97 && cli_argv_byte(1,7)==110 && cli_argv_byte(1,8)==105 && cli_argv_byte(1,9)==116 && cli_argv_byte(1,10)==105 && cli_argv_byte(1,11)==122 && cli_argv_byte(1,12)==101 && cli_argv_byte(1,13)==0) ? cmd_diag_sanitize(b, argc) :
   ((cli_argv_byte(1,0)==100 && cli_argv_byte(1,1)==105 && cli_argv_byte(1,2)==97 && cli_argv_byte(1,3)==103 && cli_argv_byte(1,4)==45 && cli_argv_byte(1,5)==109 && cli_argv_byte(1,6)==97 && cli_argv_byte(1,7)==115 && cli_argv_byte(1,8)==107 && cli_argv_byte(1,9)==0) ? cmd_diag_mask(b, argc) :
    ((cli_argv_byte(1,0)==100 && cli_argv_byte(1,1)==105 && cli_argv_byte(1,2)==97 && cli_argv_byte(1,3)==103 && cli_argv_byte(1,4)==45 && cli_argv_byte(1,5)==114 && cli_argv_byte(1,6)==101 && cli_argv_byte(1,7)==100 && cli_argv_byte(1,8)==97 && cli_argv_byte(1,9)==99 && cli_argv_byte(1,10)==116 && cli_argv_byte(1,11)==0) ? cmd_diag_redact(b, argc) :
     ((cli_argv_byte(1,0)==115 && cli_argv_byte(1,1)==104 && cli_argv_byte(1,2)==97 && cli_argv_byte(1,3)==50 && cli_argv_byte(1,4)==53 && cli_argv_byte(1,5)==54 && cli_argv_byte(1,6)==45 && cli_argv_byte(1,7)==104 && cli_argv_byte(1,8)==101 && cli_argv_byte(1,9)==120 && cli_argv_byte(1,10)==0) ? cmd_sha_stream(b, argc, 0) :
      ((cli_argv_byte(1,0)==98 && cli_argv_byte(1,1)==97 && cli_argv_byte(1,2)==99 && cli_argv_byte(1,3)==107 && cli_argv_byte(1,4)==117 && cli_argv_byte(1,5)==112 && cli_argv_byte(1,6)==45 && cli_argv_byte(1,7)==99 && cli_argv_byte(1,8)==111 && cli_argv_byte(1,9)==100 && cli_argv_byte(1,10)==101 && cli_argv_byte(1,11)==45 && cli_argv_byte(1,12)==104 && cli_argv_byte(1,13)==97 && cli_argv_byte(1,14)==115 && cli_argv_byte(1,15)==104 && cli_argv_byte(1,16)==0) ? cmd_sha_stream(b, argc, 1) :
       ((cli_argv_byte(1,0)==114 && cli_argv_byte(1,1)==101 && cli_argv_byte(1,2)==97 && cli_argv_byte(1,3)==99 && cli_argv_byte(1,4)==116 && cli_argv_byte(1,5)==105 && cli_argv_byte(1,6)==111 && cli_argv_byte(1,7)==110 && cli_argv_byte(1,8)==45 && cli_argv_byte(1,9)==112 && cli_argv_byte(1,10)==111 && cli_argv_byte(1,11)==108 && cli_argv_byte(1,12)==105 && cli_argv_byte(1,13)==99 && cli_argv_byte(1,14)==121 && cli_argv_byte(1,15)==45 && cli_argv_byte(1,16)==106 && cli_argv_byte(1,17)==115 && cli_argv_byte(1,18)==111 && cli_argv_byte(1,19)==110 && cli_argv_byte(1,20)==0) ? cmd_reaction_policy(b, argc) :
        (err_unk(0) != 999999999 ? sys_exit(2) : sys_exit(2))))))));
