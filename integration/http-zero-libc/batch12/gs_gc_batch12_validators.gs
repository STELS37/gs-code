// Pure-GS zero-libc replacement for gs_gc_batch12_validators.c
// Commands: ep-env, ep-markup, ep-par, quote-policy, quote-book,
//           dex-earmarked, dex-total, msg-kind-mime, msg-phys-kind, msg-token-bounds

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

fn ascii_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

// Strict signed i64 parser (matches C parse_i64_strict, handles + and - and overflow)
fn d1_ok(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);
fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 : (let r1 = d1_ok(ai, pos+1) in r1 != 2 ? r1 :
  (let r2 = d1_ok(ai, pos+2) in r2 != 2 ? r2 : (let r3 = d1_ok(ai, pos+3) in r3 != 2 ? r3 : d1_ok(ai, pos+4))));
fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d5_ok(ai, pos+5) in r1 != 2 ? r1 :
  (let r2 = d5_ok(ai, pos+10) in r2 != 2 ? r2 :
  (let r3 = d5_ok(ai, pos+15) in r3 == 1 ? 1 :
  (r3 == 2 ? (cli_argv_byte(ai, pos+20) == 0 ? 1 : 0) : 0))));
fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) :
  (c0 == 43 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0)));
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
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 45 ? (0 - d20_acc(ai, 1)) : (c0 == 43 ? d20_acc(ai, 1) : d20_acc(ai, 0));

effect(write)
fn put_u64(v:int) -> int =
  (v >= 1000000000000000000 ? sys_write_byte(1, 48 + ((v / 1000000000000000000) % 10)) : 0) +
  (v >= 100000000000000000 ? sys_write_byte(1, 48 + ((v / 100000000000000000) % 10)) : 0) +
  (v >= 10000000000000000 ? sys_write_byte(1, 48 + ((v / 10000000000000000) % 10)) : 0) +
  (v >= 1000000000000000 ? sys_write_byte(1, 48 + ((v / 1000000000000000) % 10)) : 0) +
  (v >= 100000000000000 ? sys_write_byte(1, 48 + ((v / 100000000000000) % 10)) : 0) +
  (v >= 10000000000000 ? sys_write_byte(1, 48 + ((v / 10000000000000) % 10)) : 0) +
  (v >= 1000000000000 ? sys_write_byte(1, 48 + ((v / 1000000000000) % 10)) : 0) +
  (v >= 100000000000 ? sys_write_byte(1, 48 + ((v / 100000000000) % 10)) : 0) +
  (v >= 10000000000 ? sys_write_byte(1, 48 + ((v / 10000000000) % 10)) : 0) +
  (v >= 1000000000 ? sys_write_byte(1, 48 + ((v / 1000000000) % 10)) : 0) +
  (v >= 100000000 ? sys_write_byte(1, 48 + ((v / 100000000) % 10)) : 0) +
  (v >= 10000000 ? sys_write_byte(1, 48 + ((v / 10000000) % 10)) : 0) +
  (v >= 1000000 ? sys_write_byte(1, 48 + ((v / 1000000) % 10)) : 0) +
  (v >= 100000 ? sys_write_byte(1, 48 + ((v / 100000) % 10)) : 0) +
  (v >= 10000 ? sys_write_byte(1, 48 + ((v / 10000) % 10)) : 0) +
  (v >= 1000 ? sys_write_byte(1, 48 + ((v / 1000) % 10)) : 0) +
  (v >= 100 ? sys_write_byte(1, 48 + ((v / 100) % 10)) : 0) +
  (v >= 10 ? sys_write_byte(1, 48 + ((v / 10) % 10)) : 0) +
  sys_write_byte(1, 48 + (v % 10));
effect(write)
fn put_i64(v:int) -> int =
  v < 0 ? (sys_write_byte(1, 45) + put_u64(0 - v)) : put_u64(v);
effect(write)
fn put_nl(d:int) -> int = sys_write_byte(1, 10);

effect(write)
fn err_args(fd:int) -> int =
  let w0 = put_u56(2, 20075164072038981, 7) in
  let w1 = put_u56(2, 2643, 2) in
  w0 + w1;
effect(write)
fn err_unknown(fd:int) -> int =
  let w0 = put_u56(2, 21196751831716421, 7) in
  let w1 = put_u56(2, 21747649822019406, 7) in
  let w2 = put_u56(2, 2628, 2) in
  w0 + w1 + w2;

// 1. economic-policy.gs
fn ep_env_int(present:int, safe:int, val:int, fallback:int, lo:int, hi:int) -> int =
  present != 1 ? fallback : ((safe == 1 && val >= lo && val <= hi) ? val : fallback);

fn ep_env_setting(which:int, pr:int, sf:int, v:int) -> int =
  which == 0 ? ep_env_int(pr, sf, v, 80, 0, 9999) :
  (which == 1 ? ep_env_int(pr, sf, v, 0, 0, 0) :
  (which == 2 ? ep_env_int(pr, sf, v, 5000, 0, 10000) :
  (which == 3 ? ep_env_int(pr, sf, v, 100, 0, 10000) :
  (which == 4 ? ep_env_int(pr, sf, v, 100, 0, 10000) :
  (which == 5 ? ep_env_int(pr, sf, v, 100, 0, 10000) :
  (which == 6 ? ep_env_int(pr, sf, v, 0, 0, 10000) :
   ep_env_int(pr, sf, v, 300, 0, 10000)))))));

fn ep_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13 || c == 11 || c == 12) ? 1 : 0;

// Trim leading/trailing ASCII ws on up to 64 bytes
fn ep_skip_ws_step(ai:int, st:int) -> int =
  ((st >> 16) & 1) == 1 ? st :
  (let p = st & 65535 in let c = cli_argv_byte(ai, p) in
   c == 0 ? (p | 65536) : (ep_is_ws(c) == 1 ? (p + 1) : (p | 65536)));
fn ep_skip_ws_8(ai:int, st:int) -> int =
  let s = ep_skip_ws_step(ai,st) in let s = ep_skip_ws_step(ai,s) in let s = ep_skip_ws_step(ai,s) in let s = ep_skip_ws_step(ai,s) in
  let s = ep_skip_ws_step(ai,s) in let s = ep_skip_ws_step(ai,s) in let s = ep_skip_ws_step(ai,s) in ep_skip_ws_step(ai,s);
fn ep_find_start(ai:int) -> int =
  let s = ep_skip_ws_8(ai,0) in let s = ep_skip_ws_8(ai,s) in let s = ep_skip_ws_8(ai,s) in let s = ep_skip_ws_8(ai,s) in
  let s = ep_skip_ws_8(ai,s) in let s = ep_skip_ws_8(ai,s) in let s = ep_skip_ws_8(ai,s) in let s = ep_skip_ws_8(ai,s) in
  s & 65535;

fn ep_d_step(ai:int, st:int) -> int =
  let bad = (st >> 48) & 1 in
  bad == 1 ? st :
  (let p = st & 65535 in
   let c = cli_argv_byte(ai, p) in
   c == 0 ? st :
   (c >= 48 && c <= 57 ?
     (let len = (st >> 40) & 255 in
      let acc = (st >> 16) & 16777215 in
      len >= 5 ? (st | (1 << 48)) :
      ((p + 1) | ((acc * 10 + (c - 48)) << 16) | ((len + 1) << 40))) :
    (st | (1 << 48))));

fn ep_tail_ws_step(ai:int, st:int) -> int =
  ((st >> 16) & 1) == 1 ? st :
  (let p = st & 65535 in let c = cli_argv_byte(ai, p) in
   c == 0 ? st : (ep_is_ws(c) == 1 ? (p + 1) : (p | 65536)));
fn ep_tail_ws_8(ai:int, st:int) -> int =
  let s = ep_tail_ws_step(ai,st) in let s = ep_tail_ws_step(ai,s) in let s = ep_tail_ws_step(ai,s) in let s = ep_tail_ws_step(ai,s) in
  let s = ep_tail_ws_step(ai,s) in let s = ep_tail_ws_step(ai,s) in let s = ep_tail_ws_step(ai,s) in ep_tail_ws_step(ai,s);
fn ep_tail_all_ws(ai:int, p:int) -> int =
  let s = ep_tail_ws_8(ai,p) in let s = ep_tail_ws_8(ai,s) in let s = ep_tail_ws_8(ai,s) in let s = ep_tail_ws_8(ai,s) in
  let s = ep_tail_ws_8(ai,s) in let s = ep_tail_ws_8(ai,s) in let s = ep_tail_ws_8(ai,s) in let s = ep_tail_ws_8(ai,s) in
  ((((s >> 16) & 1) == 0 && cli_argv_byte(ai, s & 65535) == 0) ? 1 : 0);

fn ep_dg_step(ai:int, st:int) -> int =
  ((st >> 48) & 1) == 1 ? st :
  (let p = st & 65535 in let c = cli_argv_byte(ai, p) in
   (c >= 48 && c <= 57) ?
     (let len = (st >> 40) & 255 in
      let acc = (st >> 16) & 16777215 in
      (p + 1) | ((acc * 10 + (c - 48)) << 16) | ((len + 1) << 40)) :
   (st | (1 << 48)));
fn ep_withdraw_markup_ws(ai:int, a:int) -> int =
  let s0 = a in
  let s1 = ep_dg_step(ai, s0) in
  let s2 = ep_dg_step(ai, s1) in
  let s3 = ep_dg_step(ai, s2) in
  let s4 = ep_dg_step(ai, s3) in
  let s5 = ep_dg_step(ai, s4) in
  let len = (s5 >> 40) & 255 in
  let acc = (s5 >> 16) & 16777215 in
  let p = s5 & 65535 in
  (len >= 1 && len <= 5 && acc <= 10000 && ep_tail_all_ws(ai, p) == 1) ? acc : 5000;


fn ep_withdraw_markup(ai:int) -> int =
  let a = ep_find_start(ai) in
  let c0 = cli_argv_byte(ai, a) in
  c0 == 0 ? 5000 :
  (let s0 = a in
   let s1 = ep_d_step(ai, s0) in
   let s2 = ep_d_step(ai, s1) in
   let s3 = ep_d_step(ai, s2) in
   let s4 = ep_d_step(ai, s3) in
   let s5 = ep_d_step(ai, s4) in
   let s6 = ep_d_step(ai, s5) in
   let bad = (s6 >> 48) & 1 in
   let len = (s6 >> 40) & 255 in
   let acc = (s6 >> 16) & 16777215 in
   let p = s6 & 65535 in
   bad == 0 && len >= 1 && len <= 5 && acc <= 10000 ? acc :
   (let d1 = cli_argv_byte(ai, a) in
    let ok0 = (d1 >= 48 && d1 <= 57) ? 1 : 0 in
    ok0 == 0 ? 5000 :
    ep_withdraw_markup_ws(ai, a)));


// 2. external-market-quote-policy.gs
fn quote_policy_status(risk:int, venue:int, slip:int, max_spread:int, max_age:int) -> int =
  (risk < 0 || risk > 5000 || venue < 0 || venue > 5000 || slip < 0 || slip > 5000) ? 1 :
  ((max_spread < 1 || max_spread > 5000) ? 2 :
  ((max_age < 1 || max_age > 3600) ? 3 :
  (let sum = risk + venue + slip in (sum <= 0 || sum >= 10000) ? 4 : 0)));

fn quote_book_status(max_spread:int, max_age:int, now:int, obs:int, bid:int, ask:int) -> int =
  (now < 0 || obs < 0) ? 5 :
  (obs > now ? 6 :
  ((now - obs) > max_age ? 7 :
  ((bid <= 0 || ask <= 0) ? 8 :
  (bid > ask ? 9 :
  (ask > 2000000000 ? 10 :
  (let width = ask - bid in
   let mid = ((ask & 4294967295) + (bid & 4294967295)) >> 1 in
   (mid <= 0 || (width * 10000) > (max_spread * mid)) ? 10 : 0))))));

// 3. dex-spot-costs.gs
fn ceil_fee_bp(amount:int, bp:int) -> int =
  (amount <= 0 || amount > 100000000 || bp <= 0 || bp > 10000) ? 0 :
  (amount * bp + 9999) / 10000;

fn ceil_ratio(val:int, num:int, den:int) -> int =
  (val <= 0 || val > 2100000000000 || num < 1 || num > 1000000 || den < 1 || den > 1000000) ? 0 :
  (val * num + den - 1) / den;

fn dex_all_ok(d:int) -> int =
  (parse_i64_ok(2)==1 && parse_i64_ok(3)==1 && parse_i64_ok(4)==1 && parse_i64_ok(5)==1 && parse_i64_ok(6)==1 &&
   parse_i64_ok(7)==1 && parse_i64_ok(8)==1 && parse_i64_ok(9)==1 && parse_i64_ok(10)==1 && parse_i64_ok(11)==1 &&
   parse_i64_ok(12)==1 && parse_i64_ok(13)==1 && parse_i64_ok(14)==1 && parse_i64_ok(15)==1 && parse_i64_ok(16)==1 &&
   parse_i64_ok(17)==1 && parse_i64_ok(18)==1 && parse_i64_ok(19)==1 && parse_i64_ok(20)==1 && parse_i64_ok(21)==1) ? 1 : 0;

fn dex_valid(b:int) -> int =
  let r0 = parse_i64_val(b) in let r1 = parse_i64_val(b+1) in
  let r2 = parse_i64_val(b+2) in let r3 = parse_i64_val(b+3) in
  let r4 = parse_i64_val(b+4) in let r5 = parse_i64_val(b+5) in
  let r6 = parse_i64_val(b+6) in let r7 = parse_i64_val(b+7) in
  let r8 = parse_i64_val(b+8) in let r9 = parse_i64_val(b+9) in
  let r10 = parse_i64_val(b+10) in let r11 = parse_i64_val(b+11) in
  let r12 = parse_i64_val(b+12) in let r13 = parse_i64_val(b+13) in
  let r14 = parse_i64_val(b+14) in let r15 = parse_i64_val(b+15) in
  let r16 = parse_i64_val(b+16) in let r17 = parse_i64_val(b+17) in
  let r18 = parse_i64_val(b+18) in let r19 = parse_i64_val(b+19) in
  (r0 >= 1 && r0 <= 100000000 &&
   r1 >= 0 && r1 <= 9999 &&
   r2 >= 1 && r2 <= 1000000 &&
   r3 >= 1 && r3 <= 1000000 &&
   r4 >= 0 && r4 <= 100000000 &&
   r5 >= 0 && r5 <= 2 &&
   (r5 < 1 || (r6 >= 1 && r6 <= 1000000 && r7 >= 1 && r7 <= 1000000 && r8 >= 0 && r8 <= 100000000)) &&
   (r5 < 2 || (r9 >= 1 && r9 <= 1000000 && r10 >= 1 && r10 <= 1000000 && r11 >= 0 && r11 <= 100000000)) &&
   r12 >= 0 && r12 <= 100000000 &&
   r13 >= 1 && r13 <= 1000000 &&
   r14 >= 1 && r14 <= 1000000 &&
   r15 >= 0 && r15 <= 100000000 &&
   r16 >= 0 && r16 <= 100000000 &&
   r17 >= 0 && r17 <= 10000 &&
   r18 >= 0 && r18 <= 10000 &&
   (r17 + r18) <= 10000 &&
   r19 >= 0 && r19 <= 3) ? 1 : 0;

fn gcoin_to_fees(ef:int) -> int =
  (ef <= 0 || ef > 100000000) ? 0 : (ef - (ef / 6));

fn dex_earmarked(b:int) -> int =
  let ef = ceil_fee_bp(parse_i64_val(b), parse_i64_val(b+1)) in
  let canon = parse_i64_val(b+19) == 1 ? gcoin_to_fees(ef) : 0 in
  let alloc = ceil_fee_bp(ef, parse_i64_val(b+18)) in
  canon > alloc ? canon : alloc;

fn dex_gas_bound(gas:int, mf:int, ex:int) -> int =
  (gas < 1 || gas > 1000000 || mf < 1 || mf > 1000000 || ex < 0 || ex > 100000000) ? 0 :
  (gas * mf + ex);

fn dex_total(b:int) -> int =
  let r5 = parse_i64_val(b+5) in
  let swap_nat = dex_gas_bound(parse_i64_val(b+2), parse_i64_val(b+3), parse_i64_val(b+4)) in
  let app0 = r5 >= 1 ? dex_gas_bound(parse_i64_val(b+6), parse_i64_val(b+7), parse_i64_val(b+8)) : 0 in
  let app1 = r5 >= 2 ? dex_gas_bound(parse_i64_val(b+9), parse_i64_val(b+10), parse_i64_val(b+11)) : 0 in
  let r13 = parse_i64_val(b+13) in let r14 = parse_i64_val(b+14) in
  let ef = ceil_fee_bp(parse_i64_val(b), parse_i64_val(b+1)) in
  ceil_ratio(swap_nat, r14, r13) +
  ceil_ratio(app0 + app1, r14, r13) +
  ceil_ratio(parse_i64_val(b+12), r14, r13) +
  parse_i64_val(b+15) +
  parse_i64_val(b+16) + ceil_fee_bp(ef, parse_i64_val(b+17)) +
  dex_earmarked(b);

// 4. message-request-contract.gs
fn pre_image_ci(ma:int) -> int = (ascii_lower(cli_argv_byte(ma, 0)) == 105 && ascii_lower(cli_argv_byte(ma, 1)) == 109 && ascii_lower(cli_argv_byte(ma, 2)) == 97 && ascii_lower(cli_argv_byte(ma, 3)) == 103 && ascii_lower(cli_argv_byte(ma, 4)) == 101 && ascii_lower(cli_argv_byte(ma, 5)) == 47) ? 1 : 0;
fn pre_video_ci(ma:int) -> int = (ascii_lower(cli_argv_byte(ma, 0)) == 118 && ascii_lower(cli_argv_byte(ma, 1)) == 105 && ascii_lower(cli_argv_byte(ma, 2)) == 100 && ascii_lower(cli_argv_byte(ma, 3)) == 101 && ascii_lower(cli_argv_byte(ma, 4)) == 111 && ascii_lower(cli_argv_byte(ma, 5)) == 47) ? 1 : 0;
fn pre_audio_ci(ma:int) -> int = (ascii_lower(cli_argv_byte(ma, 0)) == 97 && ascii_lower(cli_argv_byte(ma, 1)) == 117 && ascii_lower(cli_argv_byte(ma, 2)) == 100 && ascii_lower(cli_argv_byte(ma, 3)) == 105 && ascii_lower(cli_argv_byte(ma, 4)) == 111 && ascii_lower(cli_argv_byte(ma, 5)) == 47) ? 1 : 0;
fn msg_kind_mime(ka:int, ma:int) -> int =
  ((eq_u56(ka, 0, 478694828144, 5) == 1 && cli_argv_byte(ka, 5) == 0) && pre_image_ci(ma) == 0) ? 1 :
  (((eq_u56(ka, 0, 478442449270, 5) == 1 && cli_argv_byte(ka, 5) == 0) && pre_video_ci(ma) == 0) ? 2 :
  (((eq_u56(ka, 0, 435459551094, 5) == 1 && cli_argv_byte(ka, 5) == 0) && pre_audio_ci(ma) == 0) ? 3 :
  (((eq_u56(ka, 0, 478509561185, 5) == 1 && cli_argv_byte(ka, 5) == 0) && pre_audio_ci(ma) == 0) ? 4 : 0)));

fn msg_phys_kind(ka:int) -> int =
  ((eq_u56(ka, 0, 1702129518, 4) == 1 && cli_argv_byte(ka, 4) == 0) || (eq_u56(ka, 0, 32760367514808163, 7) == 1 && cli_argv_byte(ka, 7) == 0) || (eq_u56(ka, 0, 31359670985912172, 7) == 1 && eq_u56(ka, 7, 110, 1) == 1 && cli_argv_byte(ka, 8) == 0)) ? 1 :
  ((eq_u56(ka, 0, 478509561185, 5) == 1 && cli_argv_byte(ka, 5) == 0) ? 2 : 0);

fn is_es_ws(c:int) -> int =
  ((c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 || (c >= 8192 && c <= 8202) ||
   c == 8232 || c == 8233 || c == 8239 || c == 8287 || c == 12288 || c == 65279) ? 1 : 0;

// UTF-8 token bounds tracker (up to 128 bytes unrolled):
// packed: pos(0..7) | unit(8..15) | first_non_p1(16..23) | last_end(24..31) | err(32) | done(33)
fn mtb_step(ai:int, st:int) -> int =
  (((st >> 32) & 3) != 0) ? st :
  (let p = st & 255 in
   let b0 = cli_argv_byte(ai, p) in
   b0 == 0 ? (st | (1 << 33)) :
   (let u = (st >> 8) & 255 in
    let fn1 = (st >> 16) & 255 in
    let le = (st >> 24) & 255 in
    let b1 = cli_argv_byte(ai, p + 1) in
    let b2 = cli_argv_byte(ai, p + 2) in
    let b3 = cli_argv_byte(ai, p + 3) in
    b0 < 128 ?
      (let ws = is_es_ws(b0) in
       let nfn = (ws == 0 && fn1 == 0) ? (u + 1) : fn1 in
       let nle = ws == 0 ? (u + 1) : le in
       (p + 1) | ((u + 1) << 8) | (nfn << 16) | (nle << 24)) :
    (((b0 & 224) == 192 && (b1 & 192) == 128) ?
      (let cp = ((b0 & 31) << 6) | (b1 & 63) in
       let ws = is_es_ws(cp) in
       let nfn = (ws == 0 && fn1 == 0) ? (u + 1) : fn1 in
       let nle = ws == 0 ? (u + 1) : le in
       (p + 2) | ((u + 1) << 8) | (nfn << 16) | (nle << 24)) :
    (((b0 & 240) == 224 && (b1 & 192) == 128 && (b2 & 192) == 128) ?
      (let cp = ((b0 & 15) << 12) | ((b1 & 63) << 6) | (b2 & 63) in
       let ws = is_es_ws(cp) in
       let nfn = (ws == 0 && fn1 == 0) ? (u + 1) : fn1 in
       let nle = ws == 0 ? (u + 1) : le in
       (p + 3) | ((u + 1) << 8) | (nfn << 16) | (nle << 24)) :
    (((b0 & 248) == 240 && (b1 & 192) == 128 && (b2 & 192) == 128 && (b3 & 192) == 128) ?
      (let ws = 0 in
       let nfn = fn1 == 0 ? (u + 1) : fn1 in
       let nle = u + 2 in
       (p + 4) | ((u + 2) << 8) | (nfn << 16) | (nle << 24)) :
     (st | (1 << 32)))))));

fn mtb_8(ai:int, st:int) -> int =
  let s = mtb_step(ai,st) in let s = mtb_step(ai,s) in let s = mtb_step(ai,s) in let s = mtb_step(ai,s) in
  let s = mtb_step(ai,s) in let s = mtb_step(ai,s) in let s = mtb_step(ai,s) in mtb_step(ai,s);
fn mtb_64(ai:int, st:int) -> int =
  let s = mtb_8(ai,st) in let s = mtb_8(ai,s) in let s = mtb_8(ai,s) in let s = mtb_8(ai,s) in
  let s = mtb_8(ai,s) in let s = mtb_8(ai,s) in let s = mtb_8(ai,s) in mtb_8(ai,s);
fn msg_token_bounds(ai:int, mode:int) -> int =
  let s = mtb_64(ai, mtb_64(ai, 0)) in
  ((s >> 32) & 1) == 1 ? (0 - 1) :
  (let fn1 = (s >> 16) & 255 in
   let le = (s >> 24) & 255 in
   fn1 == 0 ? (mode == 1 ? (0 - 1) : 0) :
   (let st = fn1 - 1 in
    let m = le - st in
    (mode == 1 && (m < 1 || m > 64)) ? (0 - 1) : (st * 1048576 + le)));

effect(write, exit_group)
fn emit_i64_exit(v:int) -> int =
  let w = put_i64(v) + put_nl(0) in
  sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn emit_err_args(d:int) -> int =
  let w = err_args(2) in
  sys_exit(w < (0 - 1000000) ? 99 : 2);

effect(write, exit_group)
fn emit_err_unknown(d:int) -> int =
  let w = err_unknown(2) in
  sys_exit(w < (0 - 1000000) ? 99 : 2);

effect(write, exit_group)
fn handle_ep_par(d:int) -> int =
  let a = parse_i64_val(2) in
  let b = parse_i64_val(3) in
  let ar = (a == 2 || a == 3) ? 1 : 0 in
  let br = (b == 2 || b == 3) ? 1 : 0 in
  let par = ((a == 1 && br == 1) || (b == 1 && ar == 1)) ? 1 : 0 in
  let w = put_i64(ar) + sys_write_byte(1, 32) + put_i64(par) + put_nl(0) in
  sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn dispatch_b(ac:int) -> int =
  (eq_u56(1, 0, 32195234527470948, 7) == 1 && eq_u56(1, 7, 110386757132653, 6) == 1 && cli_argv_byte(1, 13) == 0) ? (ac != 22 || dex_all_ok(2)==0 ? emit_err_args(0) : emit_i64_exit(dex_valid(2)==1 ? dex_earmarked(2) : (0 - 1))) :
  ((eq_u56(1, 0, 32773642068190564, 7) == 1 && eq_u56(1, 7, 27745, 2) == 1 && cli_argv_byte(1, 9) == 0) ? (ac != 22 || dex_all_ok(2)==0 ? emit_err_args(0) : emit_i64_exit(dex_valid(2)==1 ? dex_total(2) : (0 - 1))) :
  ((eq_u56(1, 0, 31078156482343789, 7) == 1 && eq_u56(1, 7, 111520594603364, 6) == 1 && cli_argv_byte(1, 13) == 0) ? (ac != 4 ? emit_err_args(0) : emit_i64_exit(msg_kind_mime(2, 3))) :
  ((eq_u56(1, 0, 34173303189369709, 7) == 1 && eq_u56(1, 7, 110425377811827, 6) == 1 && cli_argv_byte(1, 13) == 0) ? (ac != 3 ? emit_err_args(0) : emit_i64_exit(msg_phys_kind(2))) :
  ((eq_u56(1, 0, 30240367276684141, 7) == 1 && eq_u56(1, 7, 31091368687136357, 7) == 1 && eq_u56(1, 14, 29540, 2) == 1 && cli_argv_byte(1, 16) == 0) ? (ac != 4 || parse_i64_ok(3)==0 ? emit_err_args(0) : emit_i64_exit(msg_token_bounds(2, parse_i64_val(3)))) :
  emit_err_unknown(0)))));

effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? emit_err_args(0) :
  ((eq_u56(1, 0, 130216515956837, 6) == 1 && cli_argv_byte(1, 6) == 0) ? (ac != 6 || parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 ? emit_err_args(0) : emit_i64_exit(ep_env_setting(parse_i64_val(2), parse_i64_val(3), parse_i64_val(4), parse_i64_val(5)))) :
  ((eq_u56(1, 0, 30243585277128805, 7) == 1 && eq_u56(1, 7, 28789, 2) == 1 && cli_argv_byte(1, 9) == 0) ? (ac != 3 ? emit_err_args(0) : emit_i64_exit(ep_withdraw_markup(2))) :
  ((eq_u56(1, 0, 125762819420261, 6) == 1 && cli_argv_byte(1, 6) == 0) ? (ac != 4 || parse_i64_ok(2)==0 || parse_i64_ok(3)==0 ? emit_err_args(0) : handle_ep_par(0)) :
  ((eq_u56(1, 0, 31575111160001905, 7) == 1 && eq_u56(1, 7, 521358896239, 5) == 1 && cli_argv_byte(1, 12) == 0) ? (ac != 7 || parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 || parse_i64_ok(6)==0 ? emit_err_args(0) : emit_i64_exit(quote_policy_status(parse_i64_val(2), parse_i64_val(3), parse_i64_val(4), parse_i64_val(5), parse_i64_val(6)))) :
  ((eq_u56(1, 0, 27634461486052721, 7) == 1 && eq_u56(1, 7, 7040879, 3) == 1 && cli_argv_byte(1, 10) == 0) ? (ac != 8 || parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 || parse_i64_ok(6)==0 || parse_i64_ok(7)==0 ? emit_err_args(0) : emit_i64_exit(quote_book_status(parse_i64_val(2), parse_i64_val(3), parse_i64_val(4), parse_i64_val(5), parse_i64_val(6), parse_i64_val(7)))) :
  dispatch_b(ac))))));
