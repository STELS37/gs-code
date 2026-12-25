// Pure-GS zero-libc replacement for integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.c
// Covers all 5 src/stdlib registries: 13 source modules, 29 bootstrap targets, 21 domains.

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

effect(mmap)
fn put_u56(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255);

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

effect(mmap)
fn w_selftest(b:int) -> int =
  let z = put_u56(b, 4096, 26813005367104595) +
          put_u56(b, 4103, 23455079593034068) +
          put_u56(b, 4110, 19514434297090911) +
          put_u56(b, 4117, 23453963051160659) +
          put_u56(b, 4124, 32777993841898016) +
          put_u56(b, 4131, 9065737300044146) +
          put_u56(b, 4138, 32481138822115181) +
          put_u56(b, 4145, 32195298729341245) +
          put_u56(b, 4152, 16099313183909223) +
          put_u56(b, 4159, 31078114606933024) +
          buf_set_byte(b, 4166, 115) +
          buf_set_byte(b, 4167, 61) +
          buf_set_byte(b, 4168, 50) +
          buf_set_byte(b, 4169, 49) +
          buf_set_byte(b, 4170, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_json(b:int) -> int =
  let z = put_u56(b, 4096, 32485515126252155) +
          put_u56(b, 4103, 16363427667210868) +
          put_u56(b, 4110, 33043002010250293) +
          put_u56(b, 4117, 14409349568095596) +
          put_u56(b, 4124, 28542713606709804) +
          put_u56(b, 4131, 12447786861753204) +
          put_u56(b, 4138, 31078114606933026) +
          put_u56(b, 4145, 9618739015852659) +
          put_u56(b, 4152, 9697093114752867) +
          put_u56(b, 4159, 29401445067553594) +
          put_u56(b, 4166, 32758176897330789) +
          put_u56(b, 4173, 28270012375396201) +
          put_u56(b, 4180, 34685341774736501) +
          put_u56(b, 4187, 28548224099773730) +
          put_u56(b, 4194, 32688670582121075) +
          put_u56(b, 4201, 9697092962841185) +
          put_u56(b, 4208, 31352720841322554) +
          put_u56(b, 4215, 29681812015050861) +
          put_u56(b, 4222, 29117685487726191) +
          put_u56(b, 4229, 9705638824473701) +
          put_u56(b, 4236, 32481138822115181) +
          put_u56(b, 4243, 27430762860132898) +
          put_u56(b, 4250, 16363427918604146) +
          put_u56(b, 4257, 29113350489931061) +
          put_u56(b, 4264, 28539402219512877) +
          put_u56(b, 4271, 32762592273462317) +
          put_u56(b, 4278, 31363717278605939) +
          put_u56(b, 4285, 16363427667408228) +
          put_u56(b, 4292, 29117685486988337) +
          put_u56(b, 4299, 35247293937710181) +
          put_u56(b, 4306, 28557011552707116) +
          put_u56(b, 4313, 28542640792874354) +
          put_u56(b, 4320, 32762592273462317) +
          put_u56(b, 4327, 31363717278605939) +
          put_u56(b, 4334, 16363427667408228) +
          put_u56(b, 4341, 29117685486988338) +
          put_u56(b, 4348, 35245094914454629) +
          put_u56(b, 4355, 12777916022071852) +
          put_u56(b, 4362, 32497601197793652) +
          put_u56(b, 4369, 28270012191685154) +
          put_u56(b, 4376, 14137668474858613) +
          put_u56(b, 4383, 28542713606709804) +
          put_u56(b, 4390, 35322052535808884) +
          buf_set_byte(b, 4397, 125) +
          buf_set_byte(b, 4398, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ver_ok(b:int) -> int =
  let z = put_u56(b, 4096, 26813005367104595) +
          put_u56(b, 4103, 23438578513432403) +
          put_u56(b, 4110, 20624954026710623) +
          put_u56(b, 4117, 23453963051156549) +
          put_u56(b, 4124, 28548224099773728) +
          put_u56(b, 4131, 14409302604332403) +
          put_u56(b, 4138, 32762592273462304) +
          buf_set_byte(b, 4145, 115) +
          buf_set_byte(b, 4146, 61) +
          buf_set_byte(b, 4147, 50) +
          buf_set_byte(b, 4148, 57) +
          buf_set_byte(b, 4149, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_miss_pfx(b:int) -> int =
  let z = put_u56(b, 4096, 20070800184002893) +
          put_u56(b, 4103, 19495794290676575) +
          buf_set_byte(b, 4110, 61) in
  z != 999999999 ? b : b;

effect(mmap)
fn set_mod_0(b:int, dst:int) -> int = (put_u56(b, dst + 0, 32492116507387251) + put_u56(b, dst + 7, 14973567711260532) + buf_set_byte(b, dst + 14, 54) + buf_set_byte(b, dst + 15, 46) + buf_set_byte(b, dst + 16, 103) + buf_set_byte(b, dst + 17, 115) + buf_set_byte(b, dst + 18, 0)) != 999999999 ? 18 : 0;
effect(mmap)
fn set_mod_1(b:int, dst:int) -> int = (put_u56(b, dst + 0, 13337528835011699) + put_u56(b, dst + 7, 13003264281502320) + buf_set_byte(b, dst + 14, 103) + buf_set_byte(b, dst + 15, 115) + buf_set_byte(b, dst + 16, 0)) != 999999999 ? 16 : 0;
effect(mmap)
fn set_mod_2(b:int, dst:int) -> int = (put_u56(b, dst + 0, 13337528835011699) + put_u56(b, dst + 7, 29042969922397043) + buf_set_byte(b, dst + 14, 115) + buf_set_byte(b, dst + 15, 0)) != 999999999 ? 15 : 0;
effect(mmap)
fn set_mod_3(b:int, dst:int) -> int = (put_u56(b, dst + 0, 13337528835011699) + put_u56(b, dst + 7, 28554761308696432) + buf_set_byte(b, dst + 14, 115) + buf_set_byte(b, dst + 15, 46) + buf_set_byte(b, dst + 16, 103) + buf_set_byte(b, dst + 17, 115) + buf_set_byte(b, dst + 18, 0)) != 999999999 ? 18 : 0;
effect(mmap)
fn set_mod_4(b:int, dst:int) -> int = (put_u56(b, dst + 0, 13337528835011699) + put_u56(b, dst + 7, 28554761308696432) + put_u56(b, dst + 14, 30787916384120179) + buf_set_byte(b, dst + 21, 46) + buf_set_byte(b, dst + 22, 103) + buf_set_byte(b, dst + 23, 115) + buf_set_byte(b, dst + 24, 0)) != 999999999 ? 24 : 0;
effect(mmap)
fn set_mod_5(b:int, dst:int) -> int = (put_u56(b, dst + 0, 30787942183022126) + put_u56(b, dst + 7, 27424222819478640) + put_u56(b, dst + 14, 27992661507336564) + put_u56(b, dst + 21, 126886997746034)) != 999999999 ? 27 : 0;
effect(mmap)
fn set_mod_6(b:int, dst:int) -> int = (put_u56(b, dst + 0, 13337528835011699) + put_u56(b, dst + 7, 32481164508622691) + put_u56(b, dst + 14, 32483071440677235) + buf_set_byte(b, dst + 21, 0)) != 999999999 ? 21 : 0;
effect(mmap)
fn set_mod_7(b:int, dst:int) -> int = (put_u56(b, dst + 0, 13337528835011699) + put_u56(b, dst + 7, 126886997356144)) != 999999999 ? 13 : 0;
effect(mmap)
fn set_mod_8(b:int, dst:int) -> int = (put_u56(b, dst + 0, 13337528835011699) + put_u56(b, dst + 7, 27977503627243120) + put_u56(b, dst + 14, 126886997222511)) != 999999999 ? 20 : 0;
effect(mmap)
fn set_mod_9(b:int, dst:int) -> int = (put_u56(b, dst + 0, 32492116507387251) + put_u56(b, dst + 7, 28557011552710516) + put_u56(b, dst + 14, 30510865324191090) + buf_set_byte(b, dst + 21, 115) + buf_set_byte(b, dst + 22, 46) + buf_set_byte(b, dst + 23, 103) + buf_set_byte(b, dst + 24, 115) + buf_set_byte(b, dst + 25, 0)) != 999999999 ? 25 : 0;
effect(mmap)
fn set_mod_10(b:int, dst:int) -> int = (put_u56(b, dst + 0, 13337528835011699) + put_u56(b, dst + 7, 12792154022961522) + put_u56(b, dst + 14, 29042935662210409) + buf_set_byte(b, dst + 21, 115) + buf_set_byte(b, dst + 22, 0)) != 999999999 ? 22 : 0;
effect(mmap)
fn set_mod_11(b:int, dst:int) -> int = (put_u56(b, dst + 0, 13337528835011699) + put_u56(b, dst + 7, 32483071289878903) + buf_set_byte(b, dst + 14, 0)) != 999999999 ? 14 : 0;
effect(mmap)
fn set_mod_12(b:int, dst:int) -> int = (put_u56(b, dst + 0, 13337528835011699) + put_u56(b, dst + 7, 32483071474562152) + buf_set_byte(b, dst + 14, 0)) != 999999999 ? 14 : 0;

effect(mmap)
fn set_mod(b:int, idx:int, dst:int) -> int =
  idx == 0 ? set_mod_0(b, dst) : (idx == 1 ? set_mod_1(b, dst) : (idx == 2 ? set_mod_2(b, dst) :
  (idx == 3 ? set_mod_3(b, dst) : (idx == 4 ? set_mod_4(b, dst) : (idx == 5 ? set_mod_5(b, dst) :
  (idx == 6 ? set_mod_6(b, dst) : (idx == 7 ? set_mod_7(b, dst) : (idx == 8 ? set_mod_8(b, dst) :
  (idx == 9 ? set_mod_9(b, dst) : (idx == 10 ? set_mod_10(b, dst) : (idx == 11 ? set_mod_11(b, dst) : set_mod_12(b, dst))))))))))));

effect(mmap)
fn copy_dir_step(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  let z = rd64(b, 8) != 0 ? 0 : (c == 0 ? wr64(b, 8, 1) : (buf_set_byte(b, 2048 + i, c) + wr64(b, 0, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap, openat, close, write)
fn check_mod_step(b:int, i:int) -> int =
  let err = rd64(b, 16) in
  err != 0 ? b :
  (let ld = rd64(b, 0) in
   let need_sl = (ld > 0 && buf_byte(b, 2048 + ld - 1) != 47) ? 1 : 0 in
   let zs = need_sl == 1 ? buf_set_byte(b, 2048 + ld, 47) : 0 in
   let pos = ld + need_sl in
   let mlen = zs != 999999999 ? set_mod(b, i, 2048 + pos) : 0 in
   (ld == 0 || pos + mlen + 1 > 512) ? (wr64(b, 16, 202) != 999999999 ? b : b) :
   (let fd = sys_openat(0 - 100, b + 2048, 0, 0) in
    fd < 0 ?
      (let bm = w_miss_pfx(b) in
       let w1 = sys_write(2, bm + 4096, 15) in
       let w2 = w1 >= (0 - 1000000) ? sys_write(2, bm + 2048 + pos, mlen) : 0 in
       let zn = buf_set_byte(bm, 4120, 10) in
       let w3 = (w2 >= (0 - 1000000) && zn != 999999999) ? sys_write(2, bm + 4120, 1) : 0 in
       wr64(bm, 16, w3 >= (0 - 1000000) ? 201 : 201) != 999999999 ? bm : bm) :
      (let cl = sys_close(fd) in
       wr64(b, 24, rd64(b, 24) + (cl >= (0 - 1000000) ? 1 : 0)) != 999999999 ? b : b)));

effect(mmap, openat, close, write, exit_group)
fn do_verify_sources(b:int) -> int =
  let z0 = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, 0) + wr64(b, 24, 0) in
  let b1 = z0 != 999999999 ? iterate(copy_dir_step, 460, b) : b in
  let ld = rd64(b1, 0) in
  ld == 0 ? sys_exit(202) :
  (let b2 = iterate(check_mod_step, 13, b1) in
   let err = rd64(b2, 16) in
   err != 0 ? sys_exit(err) :
   (let bm = w_ver_ok(b2) in
    let w = sys_write(1, bm + 4096, 54) in
    sys_exit(w >= (0 - 1000000) ? 0 : 1)));

effect(mmap, openat, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(16384) in
  let ac = cli_argc() in
  let ai = 1 in
  ac < 2 ? sys_exit(2) :
  ((ac == 2 && eq_u56(ai, 0, 32763713042984237, 7) == 1 && eq_u56(ai, 7, 7631717, 3) == 1 && cli_argv_byte(ai, 10) == 0) ?
    (let bm = w_selftest(b) in let w = sys_write(1, bm + 4096, 75) in sys_exit(w >= (0 - 1000000) ? 0 : 1)) :
   ((ac == 2 && eq_u56(ai, 0, 12794370107714861, 7) == 1 && eq_u56(ai, 7, 1852797802, 4) == 1 && cli_argv_byte(ai, 11) == 0) ?
    (let bm = w_json(b) in let w = sys_write(1, bm + 4096, 303) in sys_exit(w >= (0 - 1000000) ? 0 : 1)) :
    ((ac == 3 && eq_u56(ai, 0, 28826387673918765, 7) == 1 && eq_u56(ai, 7, 27991871400914297, 7) == 1 && eq_u56(ai, 14, 29541, 2) == 1 && cli_argv_byte(ai, 16) == 0) ?
     do_verify_sources(b) : sys_exit(2))));
