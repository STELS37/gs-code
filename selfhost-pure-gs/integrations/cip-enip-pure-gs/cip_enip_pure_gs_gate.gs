// Standalone Pure-GS Zero-Libc ODVA EtherNet/IP Encapsulation & CPF/CIP Security Verifier.
// Subsystem: selfhost-pure-gs/integrations/cip-enip-pure-gs/cip_enip_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion, zero nested iterate),
// strict single-use linear s:ints parameter passing, zero signed bit-31 shifts.

// ---------------------------------------------------------------------------
// Region layout (8192 i32 words / 32768 B LE)
// s[0..511]     : EtherNet/IP packet bytes (1 byte per word, & 255)
// s[1024]       : error code (0=OK, 1=buf_len/framing mismatch, 2=len>4096 DoS cap,
//                 3=bad command, 4=non-zero options, 5=nonzero session on RegisterSession,
//                 6=bad RegisterSession payload, 7=bad CPF header/item_count,
//                 8=bad CPF type_id/sum/bounds, 9=CIP write/control blocked by ro_mode=1)
// s[1025]       : buf_len
// s[1026]       : ro_mode (0=RW, 1=RO anti-write guard)
// s[1027]       : command (LE16)
// s[1028]       : length (LE16)
// s[1029]       : cpf_cursor
// s[1030]       : cpf_item_count
// s[1031]       : cpf_end
// s[1032]       : cpf_done
// s[1033]       : cip_service
// s[1044]       : fixture write cursor
// s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1162758480)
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

fn le16(s:ints, p:int) -> int = r(s, p) + r(s, p + 1) * 256;

fn is_zero4(s:ints, p:int) -> int =
  (r(s, p) == 0 && r(s, p + 1) == 0 && r(s, p + 2) == 0 && r(s, p + 3) == 0) ? 1 : 0;

// Encapsulation command allowlist
fn is_valid_cmd(cmd:int) -> int =
  (cmd == 1 || cmd == 4 || cmd == 99 || cmd == 100 ||
   cmd == 101 || cmd == 102 || cmd == 111 || cmd == 112) ? 1 : 0;

// CPF item type_id allowlist: NullAddr(0x0000), ConnectedAddr(0x00A1), ConnectedData(0x00B1), UnconnectedData(0x00B2)
fn is_valid_cpf_type(tid:int) -> int =
  (tid == 0 || tid == 161 || tid == 177 || tid == 178) ? 1 : 0;

// CIP mutating service codes: WriteTag(0x4D=77), ReadModifyWrite(0x4E=78), SetAttrAll(0x02=2), SetAttrSingle(0x10=16)
fn is_cip_mutating(svc:int) -> int =
  (svc == 77 || svc == 78 || svc == 2 || svc == 16) ? 1 : 0;

// ---------------------------------------------------------------------------
// CPF item TLV walker (flat iterate, max 8 items, zero nested iterate)
// ---------------------------------------------------------------------------
fn check_cip_svc(s:ints, p:int, ilen:int, tid:int, ro:int) -> ints =
  ((tid != 177 && tid != 178) || ilen == 0) ? s :
  let svc = r(s, p + 4) in
  let sub = (ilen >= 2) ? r(s, p + 5) : 0 in
  let s2 = w(s, 1033, svc) in
  (ro == 1 && is_cip_mutating(svc) == 1) ? w(s2, 1024, 9) :
  ((ro == 1 && svc == 82 && (is_cip_mutating(sub) == 1 || sub == 1)) ? w(s2, 1024, 9) : s2);

fn cpf_item_step(s:ints, i:int, ro:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1032) == 1) ? s :
  let cnt = r(s, 1030) in
  let p = r(s, 1029) in
  let endp = r(s, 1031) in
  (i >= cnt) ? w(s, 1032, 1) :
  ((p + 4 > endp) ? w(s, 1024, 8) :
   let tid = le16(s, p) in
   let ilen = le16(s, p + 2) in
   ((is_valid_cpf_type(tid) == 0 || p + 4 + ilen > endp) ? w(s, 1024, 8) :
    w(check_cip_svc(s, p, ilen, tid, ro), 1029, p + 4 + ilen)));

fn cpf_finish(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1029) != r(s, 1031)) ? w(s, 1024, 8) : s);

fn parse_cpf(s:ints, length:int, ro:int) -> ints =
  (length < 8) ? w(s, 1024, 7) :
  let cnt = le16(s, 30) in
  (cnt > 8) ? w(s, 1024, 7) :
  let endp = 24 + length in
  cpf_finish(iterate(cpf_item_step, 8, w(w(w(w(s, 1029, 32), 1030, cnt), 1031, endp), 1032, 0), ro));

// ---------------------------------------------------------------------------
// Encapsulation header & command dispatch
// ---------------------------------------------------------------------------
fn parse_register_session(s:ints, length:int) -> ints =
  (is_zero4(s, 4) == 0) ? w(s, 1024, 5) :
  ((length != 4) ? w(s, 1024, 6) :
   ((le16(s, 24) != 1 || le16(s, 26) != 0) ? w(s, 1024, 6) : s));

fn dispatch_cmd(s:ints, cmd:int, length:int, ro:int) -> ints =
  (cmd == 101) ? parse_register_session(s, length) :
  ((cmd == 111 || cmd == 112) ? parse_cpf(s, length, ro) : s);

fn verify_hdr(s:ints, blen:int, ro:int) -> ints =
  (blen < 24 || blen > 512) ? w(s, 1024, 1) :
  let cmd = le16(s, 0) in
  let length = le16(s, 2) in
  (length > 4096) ? w(s, 1024, 2) :
  ((24 + length != blen) ? w(s, 1024, 1) :
   ((is_valid_cmd(cmd) == 0) ? w(s, 1024, 3) :
    ((is_zero4(s, 20) == 0) ? w(s, 1024, 4) :
     dispatch_cmd(w(w(s, 1027, cmd), 1028, length), cmd, length, ro))));

fn verify_enip(s:ints, ro:int) -> ints =
  let blen = r(s, 1044) in
  verify_hdr(w(w(w(w(s, 1024, 0), 1025, blen), 1026, ro), 1033, 0), blen, ro);

// ---------------------------------------------------------------------------
// Fixture builder helpers (append cursor at s[1044])
// ---------------------------------------------------------------------------
fn reset_buf(s:ints) -> ints = w(w(zero_range(s, 0, 128), 1044, 0), 1024, 0);

fn wb(s:ints, b:int) -> ints =
  let p = r(s, 1044) in
  w(w(s, p, b & 255), 1044, p + 1);

fn wb2(s:ints, a:int, b:int) -> ints = wb(wb(s, a), b);
fn wb4(s:ints, a:int, b:int, c:int, d:int) -> ints = wb(wb(wb(wb(s, a), b), c), d);
fn wle16(s:ints, v:int) -> ints = wb2(s, v & 255, (v / 256) & 255);

fn mk_hdr(s:ints, cmd:int, length:int, sess0:int, opt0:int) -> ints =
  wb4(wb4(wb4(wb4(wb4(wle16(wle16(reset_buf(s), cmd), length), sess0, 0, 0, 0), 0, 0, 0, 0), 0, 0, 0, 0), 0, 0, 0, 0), opt0, 0, 0, 0);

fn mk_reg(s:ints, sess0:int, proto:int, flags:int) -> ints =
  wle16(wle16(mk_hdr(s, 101, 4, sess0, 0), proto), flags);

fn mk_send_hdr(s:ints, cmd:int, length:int, cnt:int) -> ints =
  wle16(wb2(wb4(mk_hdr(s, cmd, length, 1, 0), 0, 0, 0, 0), 0, 0), cnt);

fn add_item_hdr(s:ints, tid:int, ilen:int) -> ints = wle16(wle16(s, tid), ilen);

// SendRRData with NullAddr(0x0000, len=0) + UnconnectedData(0x00B2, len=2, svc, sub)
// payload length = 6 (iface+timeout) + 2 (cnt) + 4 (null item) + 6 (data item) = 18
fn mk_rr_cip(s:ints, svc:int, sub:int) -> ints =
  wb2(add_item_hdr(add_item_hdr(mk_send_hdr(s, 111, 18, 2), 0, 0), 178, 2), svc, sub);

// SendUnitData with ConnectedAddr(0x00A1, len=4) + ConnectedData(0x00B1, len=2, svc, sub)
// payload length = 6 + 2 + 8 + 6 = 22
fn mk_unit_cip(s:ints, svc:int, sub:int) -> ints =
  wb2(add_item_hdr(wb4(add_item_hdr(mk_send_hdr(s, 112, 22, 2), 161, 4), 1, 2, 3, 4), 177, 2), svc, sub);

fn add_null_step(s:ints, i:int, unused:int) -> ints = add_item_hdr(s, 0, 0);
fn mk_rr_8null(s:ints) -> ints = iterate(add_null_step, 8, mk_send_hdr(s, 111, 40, 8), 0);

// ---------------------------------------------------------------------------
// 42 Checks (1..18 valid, 19..42 framing/security rejects)
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = rec_zero(verify_enip(mk_hdr(s, 1, 0, 0, 0), 1), 1);          // NOP
fn t02(s:ints) -> ints = rec_zero(verify_enip(mk_hdr(s, 4, 0, 0, 0), 1), 2);          // ListServices
fn t03(s:ints) -> ints = rec_zero(verify_enip(mk_hdr(s, 99, 0, 0, 0), 1), 3);         // ListIdentity
fn t04(s:ints) -> ints = rec_zero(verify_enip(mk_hdr(s, 100, 0, 0, 0), 1), 4);        // ListInterfaces
fn t05(s:ints) -> ints = rec_zero(verify_enip(mk_reg(s, 0, 1, 0), 1), 5);             // RegisterSession
fn t06(s:ints) -> ints = rec_zero(verify_enip(mk_hdr(s, 102, 0, 7, 0), 1), 6);        // UnRegisterSession
fn t07(s:ints) -> ints = rec_zero(verify_enip(mk_rr_cip(s, 76, 0), 1), 7);            // SendRRData ReadTag RO
fn t08(s:ints) -> ints = rec_zero(verify_enip(mk_unit_cip(s, 1, 0), 1), 8);           // SendUnitData GetAttrAll RO

fn t09(s:ints) -> ints = rec_zero(verify_enip(mk_rr_cip(s, 77, 0), 0), 9);            // WriteTag RW
fn t10(s:ints) -> ints = rec_zero(verify_enip(mk_rr_cip(s, 78, 0), 0), 10);           // ReadModifyWrite RW
fn t11(s:ints) -> ints = rec_zero(verify_enip(mk_rr_cip(s, 2, 0), 0), 11);            // SetAttrAll RW
fn t12(s:ints) -> ints = rec_zero(verify_enip(mk_rr_cip(s, 16, 0), 0), 12);           // SetAttrSingle RW

fn t13(s:ints) -> ints = rec_zero(verify_enip(mk_rr_cip(s, 82, 76), 1), 13);          // MultipleService RO sub=0x4C
fn t14(s:ints) -> ints = rec_zero(verify_enip(mk_send_hdr(s, 111, 8, 0), 1), 14);     // CPF item_count=0 len=8
fn t15(s:ints) -> ints = rec_zero(verify_enip(mk_rr_8null(s), 1), 15);                // CPF item_count=8 len=40
fn t16(s:ints) -> ints = rec_zero(verify_enip(mk_rr_cip(s, 14, 0), 1), 16);           // GetAttrSingle RO
fn t17(s:ints) -> ints = rec_zero(verify_enip(mk_reg(s, 0, 1, 0), 0), 17);            // RegisterSession RW
fn t18(s:ints) -> ints = rec_zero(verify_enip(mk_hdr(s, 102, 0, 255, 0), 1), 18);     // UnRegisterSession sess=255

fn t19(s:ints) -> ints = rec_err(verify_enip(w(mk_hdr(s, 1, 0, 0, 0), 1044, 23), 1), 19, 1);        // trunc hdr
fn t20(s:ints) -> ints = rec_err(verify_enip(mk_hdr(s, 1, 4, 0, 0), 1), 20, 1);                     // trunc payload
fn t21(s:ints) -> ints = rec_err(verify_enip(wb(mk_hdr(s, 1, 0, 0, 0), 99), 1), 21, 1);             // trailing byte
fn t22(s:ints) -> ints = rec_err(verify_enip(mk_hdr(s, 1, 4097, 0, 0), 1), 22, 2);                  // len > 4096
fn t23(s:ints) -> ints = rec_err(verify_enip(mk_hdr(s, 1, 65535, 0, 0), 1), 23, 2);                 // len = 65535
fn t24(s:ints) -> ints = rec_err(verify_enip(mk_hdr(s, 2, 0, 0, 0), 1), 24, 3);                     // bad cmd=2
fn t25(s:ints) -> ints = rec_err(verify_enip(mk_hdr(s, 153, 0, 0, 0), 1), 25, 3);                   // bad cmd=0x99
fn t26(s:ints) -> ints = rec_err(verify_enip(mk_hdr(s, 1, 0, 0, 1), 1), 26, 4);                     // options[20]!=0
fn t27(s:ints) -> ints = rec_err(verify_enip(w(mk_hdr(s, 1, 0, 0, 0), 23, 1), 1), 27, 4);           // options[23]!=0
fn t28(s:ints) -> ints = rec_err(verify_enip(mk_reg(s, 1, 1, 0), 1), 28, 5);                        // nonzero sess on reg
fn t29(s:ints) -> ints = rec_err(verify_enip(wb2(mk_hdr(s, 101, 2, 0, 0), 1, 0), 1), 29, 6);        // reg len!=4
fn t30(s:ints) -> ints = rec_err(verify_enip(mk_reg(s, 0, 2, 0), 1), 30, 6);                        // reg proto!=1
fn t31(s:ints) -> ints = rec_err(verify_enip(mk_reg(s, 0, 1, 1), 1), 31, 6);                        // reg flags!=0
fn t32(s:ints) -> ints = rec_err(verify_enip(wb(wb2(wb4(mk_hdr(s, 111, 7, 1, 0), 0, 0, 0, 0), 0, 0), 0), 1), 32, 7); // CPF len<8
fn t33(s:ints) -> ints = rec_err(verify_enip(mk_send_hdr(s, 111, 8, 9), 1), 33, 7);                 // item_count=9 > 8
fn t34(s:ints) -> ints = rec_err(verify_enip(add_item_hdr(mk_send_hdr(s, 111, 12, 1), 255, 0), 1), 34, 8); // bad type_id
fn t35(s:ints) -> ints = rec_err(verify_enip(add_item_hdr(mk_send_hdr(s, 111, 12, 1), 0, 4), 1), 35, 8);   // item overflow
fn t36(s:ints) -> ints = rec_err(verify_enip(wb(add_item_hdr(mk_send_hdr(s, 111, 13, 1), 0, 0), 0), 1), 36, 8); // trailing CPF
fn t37(s:ints) -> ints = rec_err(verify_enip(wb2(mk_send_hdr(s, 111, 10, 1), 0, 0), 1), 37, 8);     // trunc item hdr
fn t38(s:ints) -> ints = rec_err(verify_enip(mk_rr_cip(s, 77, 0), 1), 38, 9);                       // RO WriteTag 0x4D
fn t39(s:ints) -> ints = rec_err(verify_enip(mk_rr_cip(s, 78, 0), 1), 39, 9);                       // RO ReadModifyWrite 0x4E
fn t40(s:ints) -> ints = rec_err(verify_enip(mk_rr_cip(s, 2, 0), 1), 40, 9);                        // RO SetAttrAll 0x02
fn t41(s:ints) -> ints = rec_err(verify_enip(mk_rr_cip(s, 16, 0), 1), 41, 9);                       // RO SetAttrSingle 0x10
fn t42(s:ints) -> ints = rec_err(verify_enip(mk_rr_cip(s, 82, 77), 1), 42, 9);                      // RO MultipleService 0x52+0x4D

fn run_p1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_p2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_p3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))));
fn run_p4(s:ints) -> ints = t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1162758480);

fn main(s:ints) -> ints =
  finalize(run_p4(run_p3(run_p2(run_p1(zero_range(s, 7936, 50))))));
