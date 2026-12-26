// dali2_frame_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc strict parser & security verifier:
//   IEC 62386 DALI-2 forward (16-bit/24-bit) & backward (8-bit) frames:
//   short (0..63), group (0..15), broadcast (0xFE/0xFF), selector bit S,
//   special command prefix allowlist, strict opcode allowlist,
//   and ro_mode=1 anti-DAPC/Reset/Config/Scene write guard.
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_res(s:ints, err:int, fkind:int, akind:int, aval:int, ocls:int) -> ints =
  w(w(w(w(w(s, 69, err), 70, fkind), 71, akind), 72, aval), 73, ocls);

fn byte_ok(b:int) -> int = (b >= 0 && b <= 255) ? 1 : 0;

// IEC 62386-102 special command prefix classifier (b0 in 160..253):
// Returns 0=invalid, 7=read-only special, 8=config/write special
fn special16_cls(b0:int) -> int =
  (b0 == 169 || b0 == 173 || b0 == 185 || b0 == 187) ? 7 :
  (b0 == 161 || b0 == 163 || b0 == 165 || b0 == 167 || b0 == 171 ||
   b0 == 177 || b0 == 179 || b0 == 181 || b0 == 183 ||
   b0 == 193 || b0 == 195 || b0 == 197 || b0 == 199 || b0 == 201) ? 8 : 0;

// IEC 62386-102 standard command opcode classifier (b1 when S==1, non-special):
// Returns: 0=reserved/invalid, 1=query/read, 3=indirect_arc/go_scene, 4=config, 5=scene_write, 6=reset
fn op16_cls(b1:int) -> int =
  (b1 >= 0 && b1 <= 10) ? 3 :
  b1 == 15 ? 3 :
  (b1 >= 16 && b1 <= 31) ? 3 :
  b1 == 32 ? 6 :
  (b1 >= 33 && b1 <= 35) ? 4 :
  (b1 >= 42 && b1 <= 47) ? 4 :
  (b1 >= 64 && b1 <= 95) ? 5 :
  (b1 >= 96 && b1 <= 129) ? 4 :
  (b1 >= 144 && b1 <= 165) ? 1 :
  (b1 >= 176 && b1 <= 191) ? 1 :
  (b1 >= 192 && b1 <= 197) ? 1 : 0;

// IEC 62386-103 forward-24 special prefix classifier
fn special24_cls(b0:int) -> int =
  (b0 == 193 || b0 == 195 || b0 == 197 || b0 == 199 || b0 == 201) ? 8 : 0;

// IEC 62386-103 forward-24 opcode classifier:
// Returns: 0=reserved/invalid, 1=query/read, 4=config/reset
fn op24_cls(b2:int) -> int =
  (b2 == 16 || b2 == 17 || b2 == 20 || b2 == 21) ? 4 :
  (b2 >= 48 && b2 <= 79) ? 1 : 0;

fn __l_check_ro(s:ints, fkind:int, akind:int, aval:int, ocls:int, ro:int) -> ints =
  ro == 1 && ocls == 2 ? set_res(s, 11, fkind, akind, aval, ocls) :
  ro == 1 && ocls == 3 ? set_res(s, 11, fkind, akind, aval, ocls) :
  ro == 1 && ocls == 4 ? set_res(s, 12, fkind, akind, aval, ocls) :
  ro == 1 && ocls == 5 ? set_res(s, 13, fkind, akind, aval, ocls) :
  ro == 1 && ocls == 6 ? set_res(s, 12, fkind, akind, aval, ocls) :
  ro == 1 && ocls == 8 ? set_res(s, 10, fkind, akind, aval, ocls) :
  set_res(s, 0, fkind, akind, aval, ocls);

fn __l_f16_cmd(s:ints, akind:int, aval:int, b1:int, ro:int) -> ints =
  op16_cls(b1) == 0 ? set_res(s, 4, 2, akind, aval, 0) :
  __l_check_ro(s, 2, akind, aval, op16_cls(b1), ro);

fn __l_f16_addr(s:ints, b0:int, b1:int, ro:int) -> ints =
  (b0 >= 160 && b0 <= 253) ?
    (special16_cls(b0) == 0 ? set_res(s, 3, 2, 4, b0, 0) :
     __l_check_ro(s, 2, 4, b0, special16_cls(b0), ro)) :
  (b0 & 1) == 0 ?
    __l_check_ro(s, 2,
      (b0 == 254 ? 3 : ((b0 & 128) == 0 ? 1 : 2)),
      (b0 == 254 ? 0 : ((b0 & 128) == 0 ? b0 / 2 : (b0 & 30) / 2)),
      2, ro) :
  __l_f16_cmd(s,
    (b0 == 255 ? 3 : ((b0 & 128) == 0 ? 1 : 2)),
    (b0 == 255 ? 0 : ((b0 & 128) == 0 ? b0 / 2 : (b0 & 30) / 2)),
    b1, ro);

fn __l_f24_std(s:ints, b0:int, b2:int, ro:int) -> ints =
  b0 == 254 ? set_res(s, 6, 3, 3, 0, 0) :
  op24_cls(b2) == 0 ? set_res(s, 4, 3, 0, 0, 0) :
  __l_check_ro(s, 3,
    (b0 == 255 ? 3 : ((b0 & 128) == 0 ? 1 : 2)),
    (b0 == 255 ? 0 : ((b0 & 128) == 0 ? b0 / 2 : (b0 & 30) / 2)),
    op24_cls(b2), ro);

fn __l_f24_addr(s:ints, b0:int, b1:int, b2:int, ro:int) -> ints =
  (b0 & 1) == 0 ? set_res(s, 5, 3, 0, 0, 0) :
  (b0 >= 160 && b0 <= 253) ?
    (special24_cls(b0) == 0 ? set_res(s, 3, 3, 4, b0, 0) :
     __l_check_ro(s, 3, 4, b0, special24_cls(b0), ro)) :
  byte_ok(b1) == 0 ? set_res(s, 2, 3, 0, 0, 0) :
  __l_f24_std(s, b0, b2, ro);

fn validate_dali2(s:ints, blen:int, ro:int) -> ints =
  blen == 1 ?
    (byte_ok(r(s, 100)) == 0 ? set_res(s, 2, 1, 5, 0, 0) : set_res(s, 0, 1, 5, r(s, 100), 1)) :
  blen == 2 ?
    ((byte_ok(r(s, 100)) == 0 || byte_ok(r(s, 101)) == 0) ? set_res(s, 2, 2, 0, 0, 0) :
     __l_f16_addr(s, r(s, 100), r(s, 101), ro)) :
  blen == 3 ?
    ((byte_ok(r(s, 100)) == 0 || byte_ok(r(s, 101)) == 0 || byte_ok(r(s, 102)) == 0) ? set_res(s, 2, 3, 0, 0, 0) :
     __l_f24_addr(s, r(s, 100), r(s, 101), r(s, 102), ro)) :
  set_res(s, 1, 0, 0, 0, 0);

// ---------- Test helpers ----------
fn f1(s:ints, b0:int) -> ints = w(s, 100, b0);
fn f2(s:ints, b0:int, b1:int) -> ints = w(w(s, 100, b0), 101, b1);
fn f3(s:ints, b0:int, b1:int, b2:int) -> ints = w(w(w(s, 100, b0), 101, b1), 102, b2);
fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, (want_ok == 1 ? (r(s, 69) == 0 ? 1 : 0) : (r(s, 69) != 0 ? 1 : 0)));

// Valid tests (0..21)
fn __l_t0(s:ints) -> ints = rec(validate_dali2(f1(s, 0), 1, 1), 0, 1);         // back 0x00
fn __l_t1(s:ints) -> ints = rec(validate_dali2(f1(s, 255), 1, 1), 1, 1);       // back 0xFF (YES)
fn __l_t2(s:ints) -> ints = rec(validate_dali2(f2(s, 0, 128), 2, 0), 2, 1);    // short 0 DAPC 128
fn __l_t3(s:ints) -> ints = rec(validate_dali2(f2(s, 126, 254), 2, 0), 3, 1);  // short 63 DAPC 254
fn __l_t4(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 144), 2, 1), 4, 1);    // short 0 QUERY STATUS (RO)
fn __l_t5(s:ints) -> ints = rec(validate_dali2(f2(s, 127, 160), 2, 1), 5, 1);  // short 63 QUERY ACTUAL LEVEL (RO)
fn __l_t6(s:ints) -> ints = rec(validate_dali2(f2(s, 128, 100), 2, 0), 6, 1);  // group 0 DAPC 100
fn __l_t7(s:ints) -> ints = rec(validate_dali2(f2(s, 158, 0), 2, 0), 7, 1);    // group 15 DAPC 0
fn __l_t8(s:ints) -> ints = rec(validate_dali2(f2(s, 159, 176), 2, 1), 8, 1);  // group 15 QUERY SCENE 0 (RO)
fn __l_t9(s:ints) -> ints = rec(validate_dali2(f2(s, 254, 200), 2, 0), 9, 1);  // broadcast DAPC 200
fn __l_t10(s:ints) -> ints = rec(validate_dali2(f2(s, 255, 145), 2, 1), 10, 1);// broadcast QUERY GEAR PRESENT (RO)
fn __l_t11(s:ints) -> ints = rec(validate_dali2(f2(s, 255, 0), 2, 0), 11, 1);  // broadcast OFF
fn __l_t12(s:ints) -> ints = rec(validate_dali2(f2(s, 255, 16), 2, 0), 12, 1); // broadcast GO TO SCENE 0
fn __l_t13(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 32), 2, 0), 13, 1);   // short 0 RESET (RW)
fn __l_t14(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 64), 2, 0), 14, 1);   // short 0 STORE SCENE 0 (RW)
fn __l_t15(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 96), 2, 0), 15, 1);   // short 0 ADD GROUP 0 (RW)
fn __l_t16(s:ints) -> ints = rec(validate_dali2(f2(s, 169, 0), 2, 1), 16, 1); // special COMPARE (RO)
fn __l_t17(s:ints) -> ints = rec(validate_dali2(f2(s, 187, 0), 2, 1), 17, 1); // special QUERY SHORT ADDR (RO)
fn __l_t18(s:ints) -> ints = rec(validate_dali2(f2(s, 163, 42), 2, 0), 18, 1);// special DTR0 (RW)
fn __l_t19(s:ints) -> ints = rec(validate_dali2(f3(s, 1, 0, 48), 3, 1), 19, 1);// fwd24 short 0 QUERY DEV STATUS (RO)
fn __l_t20(s:ints) -> ints = rec(validate_dali2(f3(s, 159, 1, 64), 3, 1), 20, 1);// fwd24 group 15 QUERY (RO)
fn __l_t21(s:ints) -> ints = rec(validate_dali2(f3(s, 255, 0, 16), 3, 0), 21, 1);// fwd24 bcast RESET (RW)

// Negative / fail-closed tests (22..43)
fn __l_t22(s:ints) -> ints = rec(validate_dali2(s, 0, 0), 22, 0);              // len 0
fn __l_t23(s:ints) -> ints = rec(validate_dali2(s, 4, 0), 23, 0);              // len 4
fn __l_t24(s:ints) -> ints = rec(validate_dali2(s, 5, 0), 24, 0);              // len 5
fn __l_t25(s:ints) -> ints = rec(validate_dali2(f1(s, 256), 1, 0), 25, 0);     // byte >255 (1B)
fn __l_t26(s:ints) -> ints = rec(validate_dali2(f2(s, 0, 256), 2, 0), 26, 0);  // byte >255 (2B)
fn __l_t27(s:ints) -> ints = rec(validate_dali2(f2(s, 160, 0), 2, 0), 27, 0);  // invalid special prefix 0xA0
fn __l_t28(s:ints) -> ints = rec(validate_dali2(f2(s, 162, 0), 2, 0), 28, 0);  // invalid special prefix 0xA2
fn __l_t29(s:ints) -> ints = rec(validate_dali2(f2(s, 252, 0), 2, 0), 29, 0);  // invalid special prefix 0xFC
fn __l_t30(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 12), 2, 0), 30, 0);   // reserved op 0x0C
fn __l_t31(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 36), 2, 0), 31, 0);   // reserved op 0x24
fn __l_t32(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 170), 2, 0), 32, 0);  // reserved query 0xAA
fn __l_t33(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 250), 2, 0), 33, 0);  // reserved op 0xFA
fn __l_t34(s:ints) -> ints = rec(validate_dali2(f2(s, 0, 128), 2, 1), 34, 0);  // ro_mode rejects DAPC
fn __l_t35(s:ints) -> ints = rec(validate_dali2(f2(s, 254, 100), 2, 1), 35, 0);// ro_mode rejects bcast DAPC
fn __l_t36(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 0), 2, 1), 36, 0);    // ro_mode rejects OFF (indirect arc)
fn __l_t37(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 16), 2, 1), 37, 0);   // ro_mode rejects GO TO SCENE
fn __l_t38(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 32), 2, 1), 38, 0);   // ro_mode rejects RESET
fn __l_t39(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 64), 2, 1), 39, 0);   // ro_mode rejects STORE SCENE
fn __l_t40(s:ints) -> ints = rec(validate_dali2(f2(s, 1, 96), 2, 1), 40, 0);   // ro_mode rejects ADD GROUP
fn __l_t41(s:ints) -> ints = rec(validate_dali2(f2(s, 163, 1), 2, 1), 41, 0);  // ro_mode rejects special DTR0
fn __l_t42(s:ints) -> ints = rec(validate_dali2(f3(s, 0, 0, 48), 3, 1), 42, 0);// fwd24 S==0 rejected
fn __l_t43(s:ints) -> ints = rec(validate_dali2(f3(s, 255, 0, 16), 3, 1), 43, 0);// fwd24 ro_mode rejects RESET

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
