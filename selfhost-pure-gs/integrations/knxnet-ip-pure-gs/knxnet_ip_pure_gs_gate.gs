// Standalone Pure-GS Zero-Libc KNXnet/IP Protocol & cEMI Security Guard
// Subsystem: selfhost-pure-gs/integrations/knxnet-ip-pure-gs/knxnet_ip_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed, does not touch std/.
// Strict single-use linear s:ints discipline via __l_* CPS helpers, NO recursion,
// NO nested iterate(...), and NO signed i32 shifts involving bit 31.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rd_u16be(s:ints, p:int) -> int = ((r(s, p) & 255) << 8) | (r(s, p + 1) & 255);
fn wr_u16be(s:ints, p:int, v:int) -> ints = w(w(s, p, (v >> 8) & 255), p + 1, v & 255);

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..2047     packet bytes (one byte per i32 slot; max total_len = 1024 B)
//   7000..7008  parser state:
//     7000 = err (0=OK)
//     7001 = buf_len
//     7002 = ro_mode (1=block Connect/Disconnect & GroupValueWrite 0x80..0xBF)
//     7003 = service_type
//     7004 = total_len
//     7005 = msg_code (cEMI)
//     7006 = add_info_len
//     7007 = apci_lo
//     7008 = channel_id
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = hdr_hpai_ok (1)
//     7941 = cemi_sec_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x4B4E5849 ("KNXI" = 1263425609)
//     7944..7985 = checks 1..42
//
// Error codes:
//   1  = truncated / buf_len < 6 or total_len != buf_len
//   2  = invalid header (header_len != 0x06 or proto_ver != 0x10)
//   3  = invalid total_len (< 6 or > 1024)
//   4  = disallowed service_type
//   5  = invalid HPAI (struct_len != 0x08 or host_proto not in {1,2})
//   6  = invalid service payload length
//   7  = ro_mode=1 blocked ConnectReq/DisconnectReq
//   8  = invalid Tunneling connection header
//   9  = cEMI additional_info_len overflow / truncated cEMI
//  10  = disallowed cEMI msg_code (allowlist 0x11, 0x29, 0x2E)
//  11  = ro_mode=1 blocked cEMI GroupValueWrite (0x80..0xBF)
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
// HPAI & cEMI validators
// ---------------------------------------------------------------------------
fn check_hpai(s:ints, p:int, tlen:int) -> ints =
  (p + 8 > tlen) ? w(s, 7000, 6) :
  let sl = r(s, p) & 255 in
  let hp = r(s, p + 1) & 255 in
  (sl != 8 || (hp != 1 && hp != 2)) ? w(s, 7000, 5) : s;

fn __l_check_cemi_apci(s:ints, aoff:int, ro:int) -> ints =
  let hi = r(s, aoff) & 3 in
  let lo = r(s, aoff + 1) & 255 in
  let s1 = w(s, 7007, lo) in
  // GroupValueWrite: APCI 0b00_10_xxxx_xx => hi==0 && 0x80 <= lo <= 0xBF
  (ro != 0 && hi == 0 && lo >= 128 && lo <= 191) ? w(s1, 7000, 11) : s1;

fn __l_check_cemi(s:ints, tlen:int) -> ints =
  (tlen < 12) ? w(s, 7000, 9) :
  let mc = r(s, 10) & 255 in
  let al = r(s, 11) & 255 in
  let s1 = w(w(s, 7005, mc), 7006, al) in
  (mc != 17 && mc != 41 && mc != 46) ? w(s1, 7000, 10) :       // 0x11, 0x29, 0x2E
  // Need ctrl(2) + src(2) + dst(2) + npdu_len(1) + tpci/apci(2) = 9 bytes after add_info
  ((12 + al + 9 > tlen) ? w(s1, 7000, 9) :
  __l_check_cemi_apci(s1, 12 + al + 7, r(s1, 7002)));

// ---------------------------------------------------------------------------
// Service body dispatchers
// ---------------------------------------------------------------------------
fn __l_srv_search_desc(s:ints, tlen:int) -> ints =
  (tlen != 14) ? w(s, 7000, 6) : check_hpai(s, 6, tlen);

fn __l_srv_search_resp(s:ints, tlen:int) -> ints =
  (tlen < 14) ? w(s, 7000, 6) : check_hpai(s, 6, tlen);

fn __l_srv_connect_req(s:ints, tlen:int) -> ints =
  (r(s, 7002) != 0) ? w(s, 7000, 7) :
  ((tlen < 24) ? w(s, 7000, 6) :
  let s1 = check_hpai(s, 6, tlen) in
  (r(s1, 7000) != 0) ? s1 : check_hpai(s1, 14, tlen));

fn __l_srv_connect_resp(s:ints, tlen:int) -> ints =
  (tlen < 8) ? w(s, 7000, 6) :
  let status = r(s, 7) & 255 in
  let s1 = w(s, 7008, r(s, 6) & 255) in
  (status != 0) ?
    ((tlen != 8) ? w(s1, 7000, 6) : s1) :
    ((tlen < 16) ? w(s1, 7000, 6) : check_hpai(s1, 8, tlen));

fn __l_srv_connstate_req(s:ints, tlen:int) -> ints =
  (tlen != 16) ? w(s, 7000, 6) :
  check_hpai(w(s, 7008, r(s, 6) & 255), 8, tlen);

fn __l_srv_disconnect_req(s:ints, tlen:int) -> ints =
  (r(s, 7002) != 0) ? w(s, 7000, 7) :
  ((tlen != 16) ? w(s, 7000, 6) :
  check_hpai(w(s, 7008, r(s, 6) & 255), 8, tlen));

fn __l_srv_tunnel_req(s:ints, tlen:int) -> ints =
  (tlen < 10) ? w(s, 7000, 6) :
  let ch_len = r(s, 6) & 255 in
  let rsv = r(s, 9) & 255 in
  (ch_len != 4 || rsv != 0) ? w(s, 7000, 8) :
  __l_check_cemi(w(s, 7008, r(s, 7) & 255), tlen);

fn __l_srv_tunnel_ack(s:ints, tlen:int) -> ints =
  (tlen != 10) ? w(s, 7000, 6) :
  ((r(s, 6) & 255) != 4) ? w(s, 7000, 8) :
  w(s, 7008, r(s, 7) & 255);

fn __l_dispatch_srv(s:ints, st:int, tlen:int) -> ints =
  (st == 513 || st == 515) ? __l_srv_search_desc(s, tlen) :       // 0x0201, 0x0203
  ((st == 514) ? __l_srv_search_resp(s, tlen) :                   // 0x0202
  ((st == 517) ? __l_srv_connect_req(s, tlen) :                   // 0x0205
  ((st == 518) ? __l_srv_connect_resp(s, tlen) :                  // 0x0206
  ((st == 519) ? __l_srv_connstate_req(s, tlen) :                 // 0x0207
  ((st == 521) ? __l_srv_disconnect_req(s, tlen) :                // 0x0209
  ((st == 1056) ? __l_srv_tunnel_req(s, tlen) :                   // 0x0420
  ((st == 1057) ? __l_srv_tunnel_ack(s, tlen) :                   // 0x0421
  w(s, 7000, 4))))))));

fn parse_knxnet(s:ints, buf_len:int, ro_mode:int) -> ints =
  let s0 = w(w(w(s, 7000, 0), 7001, buf_len), 7002, ro_mode) in
  (buf_len < 6) ? w(s0, 7000, 1) :
  let hl = r(s0, 0) & 255 in
  let pv = r(s0, 1) & 255 in
  let st = rd_u16be(s0, 2) in
  let tl = rd_u16be(s0, 4) in
  let s1 = w(w(s0, 7003, st), 7004, tl) in
  (hl != 6 || pv != 16) ? w(s1, 7000, 2) :                        // 0x06, 0x10
  ((tl < 6 || tl > 1024) ? w(s1, 7000, 3) :
  ((tl != buf_len) ? w(s1, 7000, 1) :
  __l_dispatch_srv(s1, st, tl)));

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn mk_hdr(s:ints, st:int, tlen:int) -> ints =
  wr_u16be(wr_u16be(w(w(zero_range(s, 0, 48), 0, 6), 1, 16), 2, st), 4, tlen);

fn wr_hpai(s:ints, p:int, proto:int) -> ints =
  w(w(s, p, 8), p + 1, proto);

fn mk_search_req(s:ints, proto:int) -> ints =
  wr_hpai(mk_hdr(s, 513, 14), 6, proto);

fn mk_conn_req(s:ints, tlen:int, p1:int, p2:int) -> ints =
  wr_hpai(wr_hpai(mk_hdr(s, 517, tlen), 6, p1), 14, p2);

fn mk_tunnel_req(s:ints, mc:int, al:int, apci_hi:int, apci_lo:int) -> ints =
  let tlen = 12 + al + 9 in
  let s1 = w(w(w(w(mk_hdr(s, 1056, tlen), 6, 4), 7, 1), 8, 0), 9, 0) in
  let s2 = w(w(s1, 10, mc), 11, al) in
  w(w(s2, 12 + al + 7, apci_hi), 12 + al + 8, apci_lo);

// ---------------------------------------------------------------------------
// Tests 1..12: Header & service_type framing
// ---------------------------------------------------------------------------
fn tests_1_12(s:ints) -> ints =
  let s1  = chk_err(parse_knxnet(mk_search_req(s, 1), 14, 1), 1, 0) in                  // SearchReq UDP
  let s2  = chk_err(parse_knxnet(mk_search_req(s1, 2), 14, 1), 2, 0) in                 // SearchReq TCP
  let s3  = chk_err(parse_knxnet(wr_hpai(mk_hdr(s2, 515, 14), 6, 1), 14, 1), 3, 0) in   // DescReq
  let s4  = chk_err(parse_knxnet(mk_hdr(s3, 513, 14), 5, 1), 4, 1) in                   // buf_len < 6
  let s5  = chk_err(parse_knxnet(w(mk_search_req(s4, 1), 0, 5), 14, 1), 5, 2) in        // hdr_len=5
  let s6  = chk_err(parse_knxnet(w(mk_search_req(s5, 1), 1, 15), 14, 1), 6, 2) in       // ver=0x0F
  let s7  = chk_err(parse_knxnet(mk_hdr(s6, 513, 5), 6, 1), 7, 3) in                    // tlen < 6
  let s8  = chk_err(parse_knxnet(mk_hdr(s7, 513, 1025), 1025, 1), 8, 3) in              // tlen > 1024
  let s9  = chk_err(parse_knxnet(mk_search_req(s8, 1), 13, 1), 9, 1) in                 // truncated
  let s10 = chk_err(parse_knxnet(mk_search_req(s9, 1), 15, 1), 10, 1) in                // trailing
  let s11 = chk_err(parse_knxnet(mk_hdr(s10, 0, 14), 14, 1), 11, 4) in                  // st=0
  chk_err(parse_knxnet(mk_hdr(s11, 2559, 14), 14, 1), 12, 4);                           // st=0x09FF

// ---------------------------------------------------------------------------
// Tests 13..22: HPAI & core services
// ---------------------------------------------------------------------------
fn tests_13_22(s:ints) -> ints =
  let s13 = chk_err(parse_knxnet(w(mk_search_req(s, 1), 6, 7), 14, 1), 13, 5) in        // HPAI len=7
  let s14 = chk_err(parse_knxnet(w(mk_search_req(s13, 1), 7, 3), 14, 1), 14, 5) in      // HPAI proto=3
  let s15 = chk_err(parse_knxnet(mk_hdr(s14, 513, 12), 12, 1), 15, 6) in                // SearchReq len=12
  let s16 = chk_err(parse_knxnet(wr_hpai(mk_hdr(s15, 514, 24), 6, 1), 24, 1), 16, 0) in // SearchResp OK
  let s17 = chk_err(parse_knxnet(mk_hdr(s16, 514, 12), 12, 1), 17, 6) in                // SearchResp short
  let s18 = chk_err(parse_knxnet(mk_conn_req(s17, 26, 1, 1), 26, 0), 18, 0) in          // ConnectReq RW OK
  let s19 = chk_err(parse_knxnet(mk_conn_req(s18, 26, 1, 1), 26, 1), 19, 7) in          // ConnectReq RO block
  let s20 = chk_err(parse_knxnet(mk_conn_req(s19, 23, 1, 1), 23, 0), 20, 6) in          // ConnectReq short
  let s21 = chk_err(parse_knxnet(mk_conn_req(s20, 26, 1, 9), 26, 0), 21, 5) in          // ConnectReq bad HPAI2
  // 22: ConnectResp status=0 OK (tlen=18 >= 16, HPAI at 8)
  chk_err(parse_knxnet(wr_hpai(w(w(mk_hdr(s21, 518, 18), 6, 1), 7, 0), 8, 1), 18, 1), 22, 0);

// ---------------------------------------------------------------------------
// Tests 23..32: ConnectResp, ConnState, Disconnect, TunnelAck & TunnelReq hdr
// ---------------------------------------------------------------------------
fn tests_23_32(s:ints) -> ints =
  // 23: ConnectResp error status!=0 (tlen=8 OK)
  let s23 = chk_err(parse_knxnet(w(w(mk_hdr(s, 518, 8), 6, 0), 7, 36), 8, 1), 23, 0) in
  // 24: ConnectResp error status!=0 with wrong tlen=9
  let s24 = chk_err(parse_knxnet(w(w(mk_hdr(s23, 518, 9), 6, 0), 7, 36), 9, 1), 24, 6) in
  // 25: ConnStateReq OK (tlen=16, HPAI at 8)
  let s25 = chk_err(parse_knxnet(wr_hpai(mk_hdr(s24, 519, 16), 8, 1), 16, 1), 25, 0) in
  // 26: ConnStateReq wrong tlen=15
  let s26 = chk_err(parse_knxnet(wr_hpai(mk_hdr(s25, 519, 15), 8, 1), 15, 1), 26, 6) in
  // 27: DisconnectReq RW OK
  let s27 = chk_err(parse_knxnet(wr_hpai(mk_hdr(s26, 521, 16), 8, 1), 16, 0), 27, 0) in
  // 28: DisconnectReq RO block
  let s28 = chk_err(parse_knxnet(wr_hpai(mk_hdr(s27, 521, 16), 8, 1), 16, 1), 28, 7) in
  // 29: TunnelAck OK (tlen=10, ch_len=4)
  let s29 = chk_err(parse_knxnet(w(mk_hdr(s28, 1057, 10), 6, 4), 10, 1), 29, 0) in
  // 30: TunnelAck bad tlen=9
  let s30 = chk_err(parse_knxnet(w(mk_hdr(s29, 1057, 9), 6, 4), 9, 1), 30, 6) in
  // 31: TunnelAck bad ch_len=5
  let s31 = chk_err(parse_knxnet(w(mk_hdr(s30, 1057, 10), 6, 5), 10, 1), 31, 8) in
  // 32: TunnelReq bad ch_len=3
  chk_err(parse_knxnet(w(mk_hdr(s31, 1056, 21), 6, 3), 21, 1), 32, 8);

// ---------------------------------------------------------------------------
// Tests 33..42: cEMI bounds, msg_code allowlist, RO APCI write guard, E2E
// ---------------------------------------------------------------------------
fn tests_33_42(s:ints) -> ints =
  // 33: TunnelReq reserved!=0
  let s33 = chk_err(parse_knxnet(w(mk_tunnel_req(s, 17, 0, 0, 0), 9, 1), 21, 1), 33, 8) in
  // 34: cEMI valid L_Data.req GroupValueRead (0x00) in RO mode
  let s34 = chk_err(parse_knxnet(mk_tunnel_req(s33, 17, 0, 0, 0), 21, 1), 34, 0) in
  // 35: cEMI valid L_Data.ind GroupValueResponse (0x40) in RO mode
  let s35 = chk_err(parse_knxnet(mk_tunnel_req(s34, 41, 0, 0, 64), 21, 1), 35, 0) in
  // 36: cEMI valid L_Data.con GroupValueRead in RO mode with add_info_len=4
  let s36 = chk_err(parse_knxnet(mk_tunnel_req(s35, 46, 4, 0, 0), 25, 1), 36, 0) in
  // 37: cEMI disallowed msg_code=0x99
  let s37 = chk_err(parse_knxnet(mk_tunnel_req(s36, 153, 0, 0, 0), 21, 1), 37, 10) in
  // 38: cEMI add_info_len overflow (al=10, total=21 => 12+10+9=31 > 21)
  let s38 = chk_err(parse_knxnet(w(mk_tunnel_req(s37, 17, 0, 0, 0), 11, 10), 21, 1), 38, 9) in
  // 39: cEMI GroupValueWrite (0x80) allowed in RW mode
  let s39 = chk_err(parse_knxnet(mk_tunnel_req(s38, 17, 0, 0, 128), 21, 0), 39, 0) in
  // 40: cEMI GroupValueWrite (0x80) blocked in RO mode
  let s40 = chk_err(parse_knxnet(mk_tunnel_req(s39, 17, 0, 0, 128), 21, 1), 40, 11) in
  // 41: cEMI GroupValueWrite (0xBF) blocked in RO mode
  let s41 = chk_err(parse_knxnet(mk_tunnel_req(s40, 17, 0, 0, 191), 21, 1), 41, 11) in
  // 42: E2E TunnelReq L_Data.ind GroupValueResponse (add_info=2, total=23, ro_mode=1)
  chk_err(parse_knxnet(mk_tunnel_req(s41, 41, 2, 0, 65), 23, 1), 42, 0);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x4B4E5849 = "KNXI" = 1263425609
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1263425609);

fn main(s:ints) -> ints =
  finalize(tests_33_42(tests_23_32(tests_13_22(tests_1_12(zero_range(s, 7936, 64))))));
