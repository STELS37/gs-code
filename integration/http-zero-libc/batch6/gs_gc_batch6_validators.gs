effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

fn i64_min(a:int, b:int) -> int = a < b ? a : b;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn d1_ok(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);
fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 : (let r1 = d1_ok(ai, pos+1) in r1 != 2 ? r1 :
  (let r2 = d1_ok(ai, pos+2) in r2 != 2 ? r2 : (let r3 = d1_ok(ai, pos+3) in r3 != 2 ? r3 : d1_ok(ai, pos+4))));
fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 : (let r1 = d5_ok(ai, pos+5) in r1 != 2 ? r1 :
  (let r2 = d5_ok(ai, pos+10) in r2 != 2 ? r2 : (let r3 = d5_ok(ai, pos+15) in r3 == 1 ? 1 :
  (r3 == 2 && cli_argv_byte(ai, pos+20) == 0 ? 1 : 0))));
fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0));
fn d5_acc(ai:int, pos:int, acc:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in c0 == 0 ? acc : (let a0 = acc*10+(c0-48) in
  let c1 = cli_argv_byte(ai, pos+1) in c1 == 0 ? a0 : (let a1 = a0*10+(c1-48) in
  let c2 = cli_argv_byte(ai, pos+2) in c2 == 0 ? a1 : (let a2 = a1*10+(c2-48) in
  let c3 = cli_argv_byte(ai, pos+3) in c3 == 0 ? a2 : (let a3 = a2*10+(c3-48) in
  let c4 = cli_argv_byte(ai, pos+4) in c4 == 0 ? a3 : a3*10+(c4-48)))));
fn d20_acc(ai:int, pos:int) -> int =
  let a0 = d5_acc(ai, pos, 0) in d5_ok(ai, pos) == 1 ? a0 :
  (let a1 = d5_acc(ai, pos+5, a0) in d5_ok(ai, pos+5) == 1 ? a1 :
  (let a2 = d5_acc(ai, pos+10, a1) in d5_ok(ai, pos+10) == 1 ? a2 : d5_acc(ai, pos+15, a2)));
fn parse_i64_val(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - d20_acc(ai, 1)) : d20_acc(ai, 0);

fn len8(ai:int, pos:int) -> int =
  cli_argv_byte(ai, pos) == 0 ? 0 : (cli_argv_byte(ai, pos+1) == 0 ? 1 : (cli_argv_byte(ai, pos+2) == 0 ? 2 :
  (cli_argv_byte(ai, pos+3) == 0 ? 3 : (cli_argv_byte(ai, pos+4) == 0 ? 4 : (cli_argv_byte(ai, pos+5) == 0 ? 5 :
  (cli_argv_byte(ai, pos+6) == 0 ? 6 : (cli_argv_byte(ai, pos+7) == 0 ? 7 : 8)))))));
fn len64(ai:int, pos:int) -> int =
  let a = len8(ai, pos) in a < 8 ? a : (let b = len8(ai, pos+8) in b < 8 ? 8+b :
  (let c = len8(ai, pos+16) in c < 8 ? 16+c : (let d = len8(ai, pos+24) in d < 8 ? 24+d :
  (let e = len8(ai, pos+32) in e < 8 ? 32+e : (let f = len8(ai, pos+40) in f < 8 ? 40+f :
  (let g = len8(ai, pos+48) in g < 8 ? 48+g : 56 + len8(ai, pos+56)))))));
fn len128(ai:int) -> int =
  let a = len64(ai, 0) in a < 64 ? a : 64 + len64(ai, 64);

effect(write)
fn put_u_rec(v:int, p:int) -> int = p == 0 ? 0 : (v < p ? 0 : sys_write_byte(1, 48 + ((v / p) % 10)));
effect(write)
fn put_u64(v:int) -> int =
  (v >= 1000000000000000000 ? put_u_rec(v, 1000000000000000000) : 0) +
  (v >= 100000000000000000 ? put_u_rec(v, 100000000000000000) : 0) +
  (v >= 10000000000000000 ? put_u_rec(v, 10000000000000000) : 0) +
  (v >= 1000000000000000 ? put_u_rec(v, 1000000000000000) : 0) +
  (v >= 100000000000000 ? put_u_rec(v, 100000000000000) : 0) +
  (v >= 10000000000000 ? put_u_rec(v, 10000000000000) : 0) +
  (v >= 1000000000000 ? put_u_rec(v, 1000000000000) : 0) +
  (v >= 100000000000 ? put_u_rec(v, 100000000000) : 0) +
  (v >= 10000000000 ? put_u_rec(v, 10000000000) : 0) +
  (v >= 1000000000 ? put_u_rec(v, 1000000000) : 0) +
  (v >= 100000000 ? put_u_rec(v, 100000000) : 0) +
  (v >= 10000000 ? put_u_rec(v, 10000000) : 0) +
  (v >= 1000000 ? put_u_rec(v, 1000000) : 0) +
  (v >= 100000 ? put_u_rec(v, 100000) : 0) +
  (v >= 10000 ? put_u_rec(v, 10000) : 0) +
  (v >= 1000 ? put_u_rec(v, 1000) : 0) +
  (v >= 100 ? put_u_rec(v, 100) : 0) +
  (v >= 10 ? put_u_rec(v, 10) : 0) +
  sys_write_byte(1, 48 + (v % 10));
effect(write)
fn put_i64(v:int) -> int = v < 0 ? (sys_write_byte(1, 45) + put_u64(0 - v)) : put_u64(v);
effect(write)
fn put_sp(d:int) -> int = sys_write_byte(1, 32);
effect(write)
fn put_nl(d:int) -> int = sys_write_byte(1, 10);

fn nr_norm_mode(c:int) -> int = (c == 1 || c == 2 || c == 3) ? c : 1;
fn nr_norm_stored(c:int) -> int = c == 4 ? 1 : ((c == 1 || c == 2 || c == 3) ? c : 3);

fn is_bidi_ctrl(cp:int) -> int =
  (cp == 1564 || cp == 8206 || cp == 8207 || (cp >= 8234 && cp <= 8238) || (cp >= 8294 && cp <= 8297)) ? 1 : 0;
fn is_ctrl_unit(cp:int) -> int = (cp <= 31 || cp == 127 || is_bidi_ctrl(cp) == 1) ? 1 : 0;
fn is_trim_unit(cp:int) -> int =
  ((cp >= 9 && cp <= 13) || cp == 32 || cp == 160 || cp == 5760 || (cp >= 8192 && cp <= 8202) ||
   cp == 8232 || cp == 8233 || cp == 8239 || cp == 8287 || cp == 12288 || cp == 65279) ? 1 : 0;

//reaction-emoji step over UTF-8 byte stream of argv[3] (len n <= 128).
// Pack state into 2 ints via helper structs? No structs: pack into one 64-bit int:
//   bits [0..7]   = byte pos i (0..255)
//   bits [8..15]  = u16 pos u (0..255)
//   bits [16..23] = first non-trim u16 index a (0..255)
//   bits [24..31] = last+1 non-trim u16 index b (0..255)
//   bits [32..37] = count between first non-trim and current non-trim (0..63)
//   bits [38..43] = pending_trim_cps (0..63)
//   bits [44]     = started (1 if seen non-trim)
//   bits [45]     = has_ctrl
//   bits [46]     = err (-4 invalid utf8)
//   bits [47]     = has_ctrl_pending (ctrl seen since last non-trim; unused because ctrl is never trim!)
// Note: a trim unit is NEVER a control unit (tabs/newlines 9..13 are trim, not ctrl! Wait: C checks ctrl on k in [a, b)).
// Actually 9..13 ARE <=31, so ctrl INSIDE [a,b) includes 9..13! We track `seen_ctrl_since_last_nt` bit 47.
fn re_step(st:int, n:int) -> int =
  let err = (st >> 46) & 1 in
  let pos = st & 255 in
  err == 1 || pos >= n ? st :
  (let u = (st >> 8) & 255 in
   let a = (st >> 16) & 255 in
   let b = (st >> 24) & 255 in
   let cnt = (st >> 32) & 63 in
   let ptrim = (st >> 38) & 63 in
   let started = (st >> 44) & 1 in
   let hctrl = (st >> 45) & 1 in
   let pctrl = (st >> 47) & 1 in
   let b0 = cli_argv_byte(3, pos) in
   let b1 = cli_argv_byte(3, pos + 1) in
   let b2 = cli_argv_byte(3, pos + 2) in
   let b3 = cli_argv_byte(3, pos + 3) in
   let step = b0 < 128 ? 1 :
              (((b0 & 224) == 192 && pos + 1 < n) ? 2 :
              (((b0 & 240) == 224 && pos + 2 < n) ? 3 :
              (((b0 & 248) == 240 && pos + 3 < n) ? 4 : 0))) in
   step == 0 ? (st | (1 << 46)) :
   (let cp = step == 1 ? b0 :
             (step == 2 ? (((b0 & 31) << 6) | (b1 & 63)) :
             (step == 3 ? (((b0 & 15) << 12) | ((b1 & 63) << 6) | (b2 & 63)) :
                          (((b0 & 7) << 18) | ((b1 & 63) << 12) | ((b2 & 63) << 6) | (b3 & 63)))) in
    let ustep = cp <= 65535 ? 1 : 2 in
    let is_tr = (cp <= 65535 && is_trim_unit(cp) == 1) ? 1 : 0 in
    let is_ct = (cp <= 65535 && is_ctrl_unit(cp) == 1) ? 1 : 0 in
    let np = pos + step in
    let nu = u + ustep in
    is_tr == 1 ?
      (started == 0 ?
        (np | (nu << 8) | (a << 16) | (b << 24) | (cnt << 32) | (ptrim << 38)) :
        (let npt = ptrim + 1 > 63 ? 63 : ptrim + 1 in
         let npc = (pctrl == 1 || is_ct == 1) ? 1 : 0 in
         np | (nu << 8) | (a << 16) | (b << 24) | (cnt << 32) | (npt << 38) | (1 << 44) | (hctrl << 45) | (npc << 47))) :
      (let na = started == 0 ? u : a in
       let nb = nu in
       let ncnt0 = started == 0 ? 1 : (cnt + ptrim + 1) in
       let ncnt = ncnt0 > 63 ? 63 : ncnt0 in
       let nhc = (started == 1 && (hctrl == 1 || pctrl == 1)) || is_ct == 1 ? 1 : 0 in
       np | (nu << 8) | (na << 16) | (nb << 24) | (ncnt << 32) | (1 << 44) | (nhc << 45))));

fn re_8(st:int, n:int) -> int =
  let s = re_step(st, n) in let s = re_step(s, n) in let s = re_step(s, n) in let s = re_step(s, n) in
  let s = re_step(s, n) in let s = re_step(s, n) in let s = re_step(s, n) in re_step(s, n);
fn re_64(st:int, n:int) -> int =
  let s = re_8(st, n) in let s = re_8(s, n) in let s = re_8(s, n) in let s = re_8(s, n) in
  let s = re_8(s, n) in let s = re_8(s, n) in let s = re_8(s, n) in re_8(s, n);
fn re_all(n:int) -> int = re_64(re_64(0, n), n);

effect(write)
fn err_arg(fd:int) -> int =
  let w0 = put_u56(fd, 20075164072038981, 7) in
  w0 + put_u56(fd, 10, 1);
effect(write)
fn err_argc(fd:int) -> int =
  let w0 = put_u56(fd, 20075164072038981, 7) in
  w0 + put_u56(fd, 2627, 2);
effect(write)
fn err_int(fd:int) -> int =
  let w0 = put_u56(fd, 23729975082504773, 7) in
  w0 + put_u56(fd, 10, 1);
effect(write)
fn err_dom(fd:int) -> int =
  let w0 = put_u56(fd, 21760728282321477, 7) in
  w0 + put_u56(fd, 172902721, 4);
effect(write)
fn err_cmd(fd:int) -> int =
  let w0 = put_u56(fd, 19225250173702725, 7) in
  w0 + put_u56(fd, 10, 1);
fn is_notify_mode(ai:int) -> int = eq_u56(ai, 0, 12799854714842990, 7) == 1 && eq_u56(ai, 7, 1701080941, 4) == 1 && cli_argv_byte(ai, 11) == 0 ? 1 : 0;
fn is_notify_stored(ai:int) -> int = eq_u56(ai, 0, 12799854714842990, 7) == 1 && eq_u56(ai, 7, 110386874381427, 6) == 1 && cli_argv_byte(ai, 13) == 0 ? 1 : 0;
fn is_notify_render(ai:int) -> int = eq_u56(ai, 0, 12799854714842990, 7) == 1 && eq_u56(ai, 7, 125779802219890, 6) == 1 && cli_argv_byte(ai, 13) == 0 ? 1 : 0;
fn is_reaction_emoji(ai:int) -> int = eq_u56(ai, 0, 31359671019332978, 7) == 1 && eq_u56(ai, 7, 29671899363880302, 7) == 1 && cli_argv_byte(ai, 14) == 0 ? 1 : 0;
fn is_reaction_page(ai:int) -> int = eq_u56(ai, 0, 31359671019332978, 7) == 1 && eq_u56(ai, 7, 111494690778478, 6) == 1 && cli_argv_byte(ai, 13) == 0 ? 1 : 0;
fn is_wallet_payout(ai:int) -> int = eq_u56(ai, 0, 12794352911540599, 7) == 1 && eq_u56(ai, 7, 128047730221424, 6) == 1 && cli_argv_byte(ai, 13) == 0 ? 1 : 0;
fn is_escrow_settle(ai:int) -> int = eq_u56(ai, 0, 12797694496174949, 7) == 1 && eq_u56(ai, 7, 111516484658547, 6) == 1 && cli_argv_byte(ai, 13) == 0 ? 1 : 0;
fn is_tiered_withdraw(ai:int) -> int = eq_u56(ai, 0, 12776760825702772, 7) == 1 && eq_u56(ai, 7, 27428848315689335, 7) == 1 && eq_u56(ai, 14, 119, 1) == 1 && cli_argv_byte(ai, 15) == 0 ? 1 : 0;

effect(write, exit_group)
fn cmd_notify_mode(argc:int) -> int =
  argc != 3 || parse_i64_ok(2) == 0 ? (let w = err_arg(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let w = put_i64(nr_norm_mode(parse_i64_val(2))) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_notify_stored(argc:int) -> int =
  argc != 3 || parse_i64_ok(2) == 0 ? (let w = err_arg(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let w = put_i64(nr_norm_stored(parse_i64_val(2))) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_notify_render(argc:int) -> int =
  argc != 8 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 ||
   parse_i64_ok(5) == 0 || parse_i64_ok(6) == 0 || parse_i64_ok(7) == 0 ?
   (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let h = parse_i64_val(3) == 1 ? 1 : 0 in
    let kind = parse_i64_val(4) in
    let ht = parse_i64_val(5) == 1 ? 1 : 0 in
    let hb = parse_i64_val(6) == 1 ? 1 : 0 in
    let hc = parse_i64_val(7) == 1 ? 1 : 0 in
    let eff = h == 1 ? 3 : nr_norm_mode(parse_i64_val(2)) in
    let is_call = kind == 1 ? 1 : 0 in
    let use_t = (eff != 3 && ht == 1) ? 1 : 0 in
    let use_b = (eff == 1 && hb == 1) ? 1 : 0 in
    let gbody = (kind >= 1 && kind <= 4) ? kind : 0 in
    let has_tag = (is_call == 0 && hc == 1) ? 1 : 0 in
    let w = put_i64(eff) + put_sp(0) + put_i64(use_t) + put_sp(0) + put_i64(use_b) + put_sp(0) +
            put_i64(gbody) + put_sp(0) + put_i64(is_call) + put_sp(0) + put_i64(has_tag) + put_sp(0) +
            put_i64(0) + put_nl(0) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_reaction_emoji(argc:int) -> int =
  argc != 4 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 ? (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let is_null = parse_i64_val(2) in
    is_null == 1 ? (let w = put_i64(0 - 5) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_null != 0 ? (let w = put_i64(0 - 4) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let n = len128(3) in
      let st = re_all(n) in
      let err = (st >> 46) & 1 in
      let started = (st >> 44) & 1 in
      let hctrl = (st >> 45) & 1 in
      let cnt = (st >> 32) & 63 in
      let a = (st >> 16) & 255 in
      let b = (st >> 24) & 255 in
      err == 1 ? (let w = put_i64(0 - 4) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (started == 0 ? (let w = put_i64(0 - 1) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (hctrl == 1 ? (let w = put_i64(0 - 2) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
        (cnt > 16 ? (let w = put_i64(0 - 3) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
         (let w = put_u64(a * 2147483648 + b) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)))))))));

effect(write, exit_group)
fn cmd_reaction_page(argc:int) -> int =
  argc != 6 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 ?
   (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let is_null = parse_i64_val(2) in
    let fb = parse_i64_val(3) in
    let az = parse_i64_val(4) in
    is_null == 1 ? (let w = put_i64(fb) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_null != 0 || (az != 0 && az != 1) ?
      (let w = put_i64(0 - 2) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let n = len128(5) in
       let c0 = cli_argv_byte(5, 0) in
       (n == 0 || n > 16) ? (let w = put_i64(0 - 1) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       ((n == 1 && c0 == 48) ?
         (let w = put_i64(az == 1 ? 0 : (0 - 1)) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
         ((c0 < 49 || c0 > 57 || parse_i64_ok(5) == 0) ?
           (let w = put_i64(0 - 1) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
           (let v = parse_i64_val(5) in
            v > 9007199254740991 ? (let w = put_i64(0 - 1) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
            (let w = put_u64(v) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)))))))));

effect(write, exit_group)
fn cmd_wallet_payout(argc:int) -> int =
  argc != 5 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 ?
   (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let amt = parse_i64_val(2) in let mf = parse_i64_val(3) in let mr = parse_i64_val(4) in
    (amt < 0 || amt > 100000000 || mf < 0 || mf > 10000000 || mr < 0 || mr > 10000000 || amt < mf || amt > mf + mr + 1000000) ?
      (let w = err_dom(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
      (let rem = amt - mf in
       let net = i64_min(rem, 1000000) in
       let rem2 = rem - net in
       let res = i64_min(rem2, mr) in
       let fee = mf + (rem2 - res) in
       let w = put_i64(net) + put_sp(0) + put_i64(fee) + put_sp(0) + put_i64(res) + put_nl(0) in
       sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn cmd_escrow_settle(argc:int) -> int =
  argc != 5 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 ?
   (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let tot = parse_i64_val(2) in let ms = parse_i64_val(3) in let mf = parse_i64_val(4) in
    (tot < 0 || tot > 100000000 || ms < 0 || ms > 100000000 || mf < 0 || mf > 10000000 || tot < ms || tot > ms + mf + 5000000) ?
      (let w = err_dom(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
      (let rem = tot - ms in
       let refv = i64_min(rem, 5000000) in
       let rem2 = rem - refv in
       let fee = i64_min(rem2, mf) in
       let seller = ms + (rem2 - fee) in
       let w = put_i64(seller) + put_sp(0) + put_i64(refv) + put_sp(0) + put_i64(fee) + put_nl(0) in
       sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn cmd_tiered_withdraw(argc:int) -> int =
  argc != 4 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 ?
   (let w = err_dom(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let vip = parse_i64_val(2) in let req = parse_i64_val(3) in
    ((vip != 0 && vip != 1) || req < 0 || req > 5000000) ?
      (let w = err_dom(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
      (let cap = vip == 1 ? 5000000 : 500000 in
       let inst = i64_min(req, cap) in
       let q = req - inst in
       let w = put_i64(inst) + put_sp(0) + put_i64(q) + put_nl(0) in
       sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (let w = err_cmd(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (is_notify_mode(1) == 1 ? cmd_notify_mode(argc) :
  (is_notify_stored(1) == 1 ? cmd_notify_stored(argc) :
  (is_notify_render(1) == 1 ? cmd_notify_render(argc) :
  (is_reaction_emoji(1) == 1 ? cmd_reaction_emoji(argc) :
  (is_reaction_page(1) == 1 ? cmd_reaction_page(argc) :
  (is_wallet_payout(1) == 1 ? cmd_wallet_payout(argc) :
  (is_escrow_settle(1) == 1 ? cmd_escrow_settle(argc) :
  (is_tiered_withdraw(1) == 1 ? cmd_tiered_withdraw(argc) :
   (let w = err_cmd(2) in sys_exit(w < (0 - 1000000) ? 99 : 1))))))))));

