// Nintendo Virtual Boy (.vb) 544-byte ROM Tail Header & V810 Reset Vector Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Tail header layout (544 bytes, 0x000..0x21F, mapped from buf_len - 544):
//   0x000..0x013  20-byte printable ASCII/space title (32..126)
//   0x014..0x018  5 reserved zero bytes (all 0x00)
//   0x019..0x01A  2-byte printable ASCII maker_code (32..126)
//   0x01B..0x01E  4-byte printable ASCII game_code (32..126), starting with 'V' (86)
//   0x01F         rom_version (0..255)
//   0x210..0x21F  V810 interrupt/reset vector jump table (4 x 4-byte slots: 528, 532, 536, 540)
//                   Reset slot (0x210): must be valid V810 JR (hi6=40), JAL (hi6=41), or JMP [reg] (hi11=0x03C..0x03D? b1=3, b0/32=6)
//                   Secondary slots (0x214, 0x218, 0x21C): valid V810 jump opcode or unused 0x0000
//
// Memory layout in s:ints (8192 ints):
//   [0..543]     working 544-byte tail header buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn ascii_ok(b:int) -> int = in_range(b, 32, 126);

fn title_a(s:ints) -> int =
  ((ascii_ok(b_at(s, 0)) == 1) && (ascii_ok(b_at(s, 1)) == 1) &&
   (ascii_ok(b_at(s, 2)) == 1) && (ascii_ok(b_at(s, 3)) == 1) &&
   (ascii_ok(b_at(s, 4)) == 1) && (ascii_ok(b_at(s, 5)) == 1) &&
   (ascii_ok(b_at(s, 6)) == 1) && (ascii_ok(b_at(s, 7)) == 1) &&
   (ascii_ok(b_at(s, 8)) == 1) && (ascii_ok(b_at(s, 9)) == 1)) ? 1 : 0;

fn title_b(s:ints) -> int =
  ((ascii_ok(b_at(s, 10)) == 1) && (ascii_ok(b_at(s, 11)) == 1) &&
   (ascii_ok(b_at(s, 12)) == 1) && (ascii_ok(b_at(s, 13)) == 1) &&
   (ascii_ok(b_at(s, 14)) == 1) && (ascii_ok(b_at(s, 15)) == 1) &&
   (ascii_ok(b_at(s, 16)) == 1) && (ascii_ok(b_at(s, 17)) == 1) &&
   (ascii_ok(b_at(s, 18)) == 1) && (ascii_ok(b_at(s, 19)) == 1)) ? 1 : 0;

fn rsv_ok(s:ints) -> int =
  ((b_at(s, 20) == 0) && (b_at(s, 21) == 0) &&
   (b_at(s, 22) == 0) && (b_at(s, 23) == 0) &&
   (b_at(s, 24) == 0)) ? 1 : 0;

fn maker_game_ok(s:ints) -> int =
  ((ascii_ok(b_at(s, 25)) == 1) && (ascii_ok(b_at(s, 26)) == 1) &&
   (b_at(s, 27) == 86) &&
   (ascii_ok(b_at(s, 28)) == 1) && (ascii_ok(b_at(s, 29)) == 1) &&
   (ascii_ok(b_at(s, 30)) == 1)) ? 1 : 0;

// V810 JR (hi6=40 -> b1/4==40), JAL (hi6=41 -> b1/4==41), or JMP [reg] (b1==3 && b0/32==6)
fn v810_jmp_ok(s:ints, off:int) -> int =
  (((b_at(s, off + 1) / 4) == 40) ||
   ((b_at(s, off + 1) / 4) == 41) ||
   ((b_at(s, off + 1) == 3) && ((b_at(s, off) / 32) == 6))) ? 1 : 0;

fn v810_opt_ok(s:ints, off:int) -> int =
  (((b_at(s, off) == 0) && (b_at(s, off + 1) == 0)) ||
   (v810_jmp_ok(s, off) == 1)) ? 1 : 0;

fn vectors_ok(s:ints) -> int =
  ((v810_jmp_ok(s, 528) == 1) &&
   (v810_opt_ok(s, 532) == 1) &&
   (v810_opt_ok(s, 536) == 1) &&
   (v810_opt_ok(s, 540) == 1)) ? 1 : 0;

fn validate_vb(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 544, 16777216) == 1) &&
   (title_a(s) == 1) &&
   (title_b(s) == 1) &&
   (rsv_ok(s) == 1) &&
   (maker_game_ok(s) == 1) &&
   (vectors_ok(s) == 1)) ? 1 : 0;

// Clear [0..31] and [528..543]
fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_clr_hdr(s:ints) -> ints = __l_z16(__l_z16(__l_z16(s, 0), 16), 528);

// Seed 20-byte title "VIRTUAL BOY TEST    "
fn __l_seed_title_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 0, 86), 1, 73), 2, 82), 3, 84), 4, 85),
    5, 65), 6, 76), 7, 32), 8, 66), 9, 79);

fn __l_seed_title_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 10, 89), 11, 32), 12, 84), 13, 69), 14, 83),
    15, 84), 16, 32), 17, 32), 18, 32), 19, 32);

// Seed maker="01", game="VMAJ", ver=0, reset=JR (0xA000 -> b528=0, b529=160)
fn seed_vb(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    __l_seed_title_b(__l_seed_title_a(__l_clr_hdr(s))),
    25, 48), 26, 49), 27, 86), 28, 77), 29, 65), 30, 74), 529, 160);

// Full 4-slot vector table (JR, JAL, JMP [r3], JR)
fn seed_full_vec(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    seed_vb(s),
    533, 164), 536, 195), 537, 3), 541, 160);

// Record test result in summary tuple & slot [8000+id]
fn __l_rec(s:ints, id:int, ok:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 7937, ints_get(s, 7937, 0) + 1),
            7938, ints_get(s, 7938, 0) + ok),
          7939, ints_get(s, 7939, 0) + (1 - ok)),
        7940, id),
      7941, ok),
    8000 + id, ok);

fn __l_run_one(s:ints, id:int, buf_len:int, expect:int) -> ints =
  __l_rec(s, id, (validate_vb(s, buf_len) == expect) ? 1 : 0);

// Batch 1: Valid headers (tests 0..9) + length guards (tests 10..11)
fn t00(s:ints) -> ints = __l_run_one(seed_vb(s), 0, 544, 1);
fn t01(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 529, 164), 1, 544, 1);
fn t02(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_vb(s), 528, 195), 529, 3), 2, 544, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_full_vec(s), 3, 544, 1);
fn t04(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 529, 163), 4, 544, 1);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 529, 167), 5, 544, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 31, 1), 6, 544, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 31, 255), 7, 544, 1);
fn t08(s:ints) -> ints = __l_run_one(seed_vb(s), 8, 1048576, 1);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 30, 57), 9, 544, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_vb(s), 10, 0, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_vb(s), 11, 511, 0);

// Batch 2: length, title bytes, reserved bytes (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_vb(s), 12, 543, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_vb(s), 13, 16777217, 0);
fn t14(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 0, 0), 14, 544, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 1, 31), 15, 544, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 5, 127), 16, 544, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 10, 128), 17, 544, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 12, 7), 18, 544, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 15, 10), 19, 544, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 18, 27), 20, 544, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 19, 255), 21, 544, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 20, 1), 22, 544, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 21, 1), 23, 544, 0);

// Batch 3: reserved bytes, maker_code, game_code (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 22, 1), 24, 544, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 23, 128), 25, 544, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 24, 255), 26, 544, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 25, 0), 27, 544, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 25, 31), 28, 544, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 26, 127), 29, 544, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 26, 128), 30, 544, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 27, 118), 31, 544, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 27, 65), 32, 544, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 27, 48), 33, 544, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 28, 0), 34, 544, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 29, 31), 35, 544, 0);

// Batch 4: game_code & V810 reset/interrupt vector guards (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 30, 127), 36, 544, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 30, 255), 37, 544, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 529, 0), 38, 544, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_vb(s), 528, 255), 529, 255), 39, 544, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 529, 1), 40, 544, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 529, 168), 41, 544, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_vb(s), 528, 191), 529, 3), 42, 544, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_vb(s), 532, 52), 533, 18), 43, 544, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_vb(s), 536, 255), 537, 255), 44, 544, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 541, 2), 45, 544, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_vb(s), 528, 224), 529, 3), 46, 544, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_vb(s), 529, 159), 47, 544, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x56424821 ("VBH!" = 1447184417), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1447184417), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
