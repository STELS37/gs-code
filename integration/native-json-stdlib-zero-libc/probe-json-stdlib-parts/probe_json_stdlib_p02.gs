fn on_v5(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 110) in
  let b2 = out_ch_fd(b1, 1, 101) in
  let b3 = out_ch_fd(b2, 1, 115) in
  let b4 = out_ch_fd(b3, 1, 116) in
  let b5 = out_ch_fd(b4, 1, 101) in
  let b6 = out_ch_fd(b5, 1, 100) in
  let b7 = out_ch_fd(b6, 1, 95) in
  let b8 = out_ch_fd(b7, 1, 111) in
  let b9 = out_ch_fd(b8, 1, 98) in
  let b10 = out_ch_fd(b9, 1, 106) in
  let b11 = out_ch_fd(b10, 1, 95) in
  let b12 = out_ch_fd(b11, 1, 97) in
  let b13 = out_ch_fd(b12, 1, 114) in
  out_ch_fd(b13, 1, 114);
effect(mmap, write)
fn en_v5(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 110) in
  let b2 = out_ch_fd(b1, 2, 101) in
  let b3 = out_ch_fd(b2, 2, 115) in
  let b4 = out_ch_fd(b3, 2, 116) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 100) in
  let b7 = out_ch_fd(b6, 2, 95) in
  let b8 = out_ch_fd(b7, 2, 111) in
  let b9 = out_ch_fd(b8, 2, 98) in
  let b10 = out_ch_fd(b9, 2, 106) in
  let b11 = out_ch_fd(b10, 2, 95) in
  let b12 = out_ch_fd(b11, 2, 97) in
  let b13 = out_ch_fd(b12, 2, 114) in
  out_ch_fd(b13, 2, 114);
effect(mmap)
fn ws_v5(b:int) -> int =
  let z0 = wr32(b, 10264, 123) + wr32(b, 10268, 10) + wr32(b, 10272, 32) + wr32(b, 10276, 32) + wr32(b, 10280, 34) + wr32(b, 10284, 97) + wr32(b, 10288, 103) + wr32(b, 10292, 101) + wr32(b, 10296, 110) + wr32(b, 10300, 116) + wr32(b, 10304, 34) + wr32(b, 10308, 58) + wr32(b, 10312, 32) + wr32(b, 10316, 34) + wr32(b, 10320, 103) + wr32(b, 10324, 115) + wr32(b, 10328, 34) + wr32(b, 10332, 44) + wr32(b, 10336, 10) + wr32(b, 10340, 32) + wr32(b, 10344, 32) + wr32(b, 10348, 34) + wr32(b, 10352, 110) + wr32(b, 10356, 117) in
  let z1 = wr32(b, 10360, 109) + wr32(b, 10364, 115) + wr32(b, 10368, 34) + wr32(b, 10372, 58) + wr32(b, 10376, 32) + wr32(b, 10380, 91) + wr32(b, 10384, 49) + wr32(b, 10388, 44) + wr32(b, 10392, 32) + wr32(b, 10396, 50) + wr32(b, 10400, 44) + wr32(b, 10404, 32) + wr32(b, 10408, 51) + wr32(b, 10412, 93) + wr32(b, 10416, 44) + wr32(b, 10420, 10) + wr32(b, 10424, 32) + wr32(b, 10428, 32) + wr32(b, 10432, 34) + wr32(b, 10436, 111) + wr32(b, 10440, 107) + wr32(b, 10444, 34) + wr32(b, 10448, 58) + wr32(b, 10452, 32) in
  let z2 = wr32(b, 10456, 116) + wr32(b, 10460, 114) + wr32(b, 10464, 117) + wr32(b, 10468, 101) + wr32(b, 10472, 44) + wr32(b, 10476, 10) + wr32(b, 10480, 32) + wr32(b, 10484, 32) + wr32(b, 10488, 34) + wr32(b, 10492, 101) + wr32(b, 10496, 109) + wr32(b, 10500, 112) + wr32(b, 10504, 116) + wr32(b, 10508, 121) + wr32(b, 10512, 34) + wr32(b, 10516, 58) + wr32(b, 10520, 32) + wr32(b, 10524, 123) + wr32(b, 10528, 125) + wr32(b, 10532, 44) + wr32(b, 10536, 10) + wr32(b, 10540, 32) + wr32(b, 10544, 32) + wr32(b, 10548, 34) in
  let z3 = wr32(b, 10552, 100) + wr32(b, 10556, 117) + wr32(b, 10560, 112) + wr32(b, 10564, 34) + wr32(b, 10568, 58) + wr32(b, 10572, 32) + wr32(b, 10576, 49) + wr32(b, 10580, 44) + wr32(b, 10584, 10) + wr32(b, 10588, 32) + wr32(b, 10592, 32) + wr32(b, 10596, 34) + wr32(b, 10600, 100) + wr32(b, 10604, 117) + wr32(b, 10608, 112) + wr32(b, 10612, 34) + wr32(b, 10616, 58) + wr32(b, 10620, 32) + wr32(b, 10624, 50) + wr32(b, 10628, 10) + wr32(b, 10632, 125) in
  (z0 + z1 + z2 + z3) != 999999999 ? b : b;
effect(mmap)
fn ws2_v5(b:int) -> int =
  let z0 = wr32(b, 11296, 123) + wr32(b, 11300, 10) + wr32(b, 11304, 32) + wr32(b, 11308, 32) + wr32(b, 11312, 34) + wr32(b, 11316, 97) + wr32(b, 11320, 103) + wr32(b, 11324, 101) + wr32(b, 11328, 110) + wr32(b, 11332, 116) + wr32(b, 11336, 34) + wr32(b, 11340, 58) + wr32(b, 11344, 32) + wr32(b, 11348, 34) + wr32(b, 11352, 103) + wr32(b, 11356, 115) + wr32(b, 11360, 34) + wr32(b, 11364, 44) + wr32(b, 11368, 10) + wr32(b, 11372, 32) + wr32(b, 11376, 32) + wr32(b, 11380, 34) + wr32(b, 11384, 110) + wr32(b, 11388, 117) in
  let z1 = wr32(b, 11392, 109) + wr32(b, 11396, 115) + wr32(b, 11400, 34) + wr32(b, 11404, 58) + wr32(b, 11408, 32) + wr32(b, 11412, 91) + wr32(b, 11416, 49) + wr32(b, 11420, 44) + wr32(b, 11424, 32) + wr32(b, 11428, 50) + wr32(b, 11432, 44) + wr32(b, 11436, 32) + wr32(b, 11440, 51) + wr32(b, 11444, 93) + wr32(b, 11448, 44) + wr32(b, 11452, 10) + wr32(b, 11456, 32) + wr32(b, 11460, 32) + wr32(b, 11464, 34) + wr32(b, 11468, 111) + wr32(b, 11472, 107) + wr32(b, 11476, 34) + wr32(b, 11480, 58) + wr32(b, 11484, 32) in
  let z2 = wr32(b, 11488, 116) + wr32(b, 11492, 114) + wr32(b, 11496, 117) + wr32(b, 11500, 101) + wr32(b, 11504, 44) + wr32(b, 11508, 10) + wr32(b, 11512, 32) + wr32(b, 11516, 32) + wr32(b, 11520, 34) + wr32(b, 11524, 101) + wr32(b, 11528, 109) + wr32(b, 11532, 112) + wr32(b, 11536, 116) + wr32(b, 11540, 121) + wr32(b, 11544, 34) + wr32(b, 11548, 58) + wr32(b, 11552, 32) + wr32(b, 11556, 123) + wr32(b, 11560, 125) + wr32(b, 11564, 44) + wr32(b, 11568, 10) + wr32(b, 11572, 32) + wr32(b, 11576, 32) + wr32(b, 11580, 34) in
  let z3 = wr32(b, 11584, 100) + wr32(b, 11588, 117) + wr32(b, 11592, 112) + wr32(b, 11596, 34) + wr32(b, 11600, 58) + wr32(b, 11604, 32) + wr32(b, 11608, 49) + wr32(b, 11612, 44) + wr32(b, 11616, 10) + wr32(b, 11620, 32) + wr32(b, 11624, 32) + wr32(b, 11628, 34) + wr32(b, 11632, 100) + wr32(b, 11636, 117) + wr32(b, 11640, 112) + wr32(b, 11644, 34) + wr32(b, 11648, 58) + wr32(b, 11652, 32) + wr32(b, 11656, 50) + wr32(b, 11660, 10) + wr32(b, 11664, 125) in
  (z0 + z1 + z2 + z3) != 999999999 ? b : b;
effect(mmap)
fn we_v5(b:int) -> int =
  let z0 = buf_set_byte(b, 32768, 123) + buf_set_byte(b, 32769, 34) + buf_set_byte(b, 32770, 97) + buf_set_byte(b, 32771, 103) + buf_set_byte(b, 32772, 101) + buf_set_byte(b, 32773, 110) + buf_set_byte(b, 32774, 116) + buf_set_byte(b, 32775, 34) + buf_set_byte(b, 32776, 58) + buf_set_byte(b, 32777, 34) + buf_set_byte(b, 32778, 103) + buf_set_byte(b, 32779, 115) + buf_set_byte(b, 32780, 34) + buf_set_byte(b, 32781, 44) + buf_set_byte(b, 32782, 34) + buf_set_byte(b, 32783, 110) + buf_set_byte(b, 32784, 117) + buf_set_byte(b, 32785, 109) + buf_set_byte(b, 32786, 115) + buf_set_byte(b, 32787, 34) + buf_set_byte(b, 32788, 58) + buf_set_byte(b, 32789, 91) + buf_set_byte(b, 32790, 49) + buf_set_byte(b, 32791, 44) in
  let z1 = buf_set_byte(b, 32792, 50) + buf_set_byte(b, 32793, 44) + buf_set_byte(b, 32794, 51) + buf_set_byte(b, 32795, 93) + buf_set_byte(b, 32796, 44) + buf_set_byte(b, 32797, 34) + buf_set_byte(b, 32798, 111) + buf_set_byte(b, 32799, 107) + buf_set_byte(b, 32800, 34) + buf_set_byte(b, 32801, 58) + buf_set_byte(b, 32802, 116) + buf_set_byte(b, 32803, 114) + buf_set_byte(b, 32804, 117) + buf_set_byte(b, 32805, 101) + buf_set_byte(b, 32806, 44) + buf_set_byte(b, 32807, 34) + buf_set_byte(b, 32808, 101) + buf_set_byte(b, 32809, 109) + buf_set_byte(b, 32810, 112) + buf_set_byte(b, 32811, 116) + buf_set_byte(b, 32812, 121) + buf_set_byte(b, 32813, 34) + buf_set_byte(b, 32814, 58) + buf_set_byte(b, 32815, 123) in
  let z2 = buf_set_byte(b, 32816, 125) + buf_set_byte(b, 32817, 44) + buf_set_byte(b, 32818, 34) + buf_set_byte(b, 32819, 100) + buf_set_byte(b, 32820, 117) + buf_set_byte(b, 32821, 112) + buf_set_byte(b, 32822, 34) + buf_set_byte(b, 32823, 58) + buf_set_byte(b, 32824, 49) + buf_set_byte(b, 32825, 44) + buf_set_byte(b, 32826, 34) + buf_set_byte(b, 32827, 100) + buf_set_byte(b, 32828, 117) + buf_set_byte(b, 32829, 112) + buf_set_byte(b, 32830, 34) + buf_set_byte(b, 32831, 58) + buf_set_byte(b, 32832, 50) + buf_set_byte(b, 32833, 125) in
  (z0 + z1 + z2) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn tv_5(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 93) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_v5(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v5(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let cnt = rd_i32_le(b2, 16392) in
   let root = rd_i32_le(b2, 16400) in
   st != 1 ? (let _ = e_nl(en_v5(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v5(e_fail(b2))) in 0) :
    (let vst = rd_i32_le(b2, 20480) in
     let vcnt = rd_i32_le(b2, 20488) in
     (vst != 1 || vcnt > cnt) ? (let _ = e_nl(en_v5(e_fail(b2))) in 0) :
     (let z1 = wr64(b2, 8192, 256) + wr64(b2, 8200, 512) + wr64(b2, 8208, 256) + wr64(b2, 8216, root) in
      let b3 = z1 != 999999999 ? zero_w(b2, 8224, 256) : b2 in
      let b4 = iterate(copy_tape_ser_step, 512, b3) in
      let b5 = zero_w(b4, 11296, 256) in
      let b6 = ws2_v5(b5) in
      let rc3 = run_elf_to(b6, 3072, 4128, 24576) in
      (rc3 != 0 || sg(b6, 48) < 16) ? (let _ = e_nl(en_v5(e_fail(b6))) in 0) :
      (let ost = rd_i32_le(b6, 24576) in
       let obytes = rd_i32_le(b6, 24580) in
       (ost != 1 || obytes != 66) ? (let _ = e_nl(en_v5(e_fail(b6))) in 0) :
       (let b7 = we_v5(b6) in
        let b8 = ss(b7, 144, 1) in
        let b9 = ss(b8, 160, 24592) in
        let b10 = iterate(cmp_out_step, 66, b9) in
        sg(b10, 144) != 1 ? (let _ = e_nl(en_v5(e_fail(b10))) in 0) :
        (let b11 = o_nl(out_i64_fd(o_vnodes(out_i64_fd(o_nodes(on_v5(o_pass_pfx(b10))), 1, cnt)), 1, vcnt)) in
         b11 != 999999999 ? 1 : 1)))))));

effect(mmap, write)
fn on_i0(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 108) in
  let b2 = out_ch_fd(b1, 1, 101) in
  let b3 = out_ch_fd(b2, 1, 97) in
  let b4 = out_ch_fd(b3, 1, 100) in
  let b5 = out_ch_fd(b4, 1, 105) in
  let b6 = out_ch_fd(b5, 1, 110) in
  let b7 = out_ch_fd(b6, 1, 103) in
  let b8 = out_ch_fd(b7, 1, 95) in
  let b9 = out_ch_fd(b8, 1, 122) in
  let b10 = out_ch_fd(b9, 1, 101) in
  let b11 = out_ch_fd(b10, 1, 114) in
  out_ch_fd(b11, 1, 111);
effect(mmap, write)
fn en_i0(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 108) in
  let b2 = out_ch_fd(b1, 2, 101) in
  let b3 = out_ch_fd(b2, 2, 97) in
  let b4 = out_ch_fd(b3, 2, 100) in
  let b5 = out_ch_fd(b4, 2, 105) in
  let b6 = out_ch_fd(b5, 2, 110) in
  let b7 = out_ch_fd(b6, 2, 103) in
  let b8 = out_ch_fd(b7, 2, 95) in
  let b9 = out_ch_fd(b8, 2, 122) in
  let b10 = out_ch_fd(b9, 2, 101) in
  let b11 = out_ch_fd(b10, 2, 114) in
  out_ch_fd(b11, 2, 111);
effect(mmap)
fn ws_i0(b:int) -> int =
  let z = wr32(b, 10264, 91) + wr32(b, 10268, 48) + wr32(b, 10272, 49) + wr32(b, 10276, 93) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_0(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 4) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i0(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i0(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 4 || lno != 1 || col != 3) ? (let _ = e_nl(en_i0(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 4) ?
      (let _ = e_nl(en_i0(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i0(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i1(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 98) in
  let b2 = out_ch_fd(b1, 1, 97) in
  let b3 = out_ch_fd(b2, 1, 100) in
  let b4 = out_ch_fd(b3, 1, 95) in
  let b5 = out_ch_fd(b4, 1, 101) in
  let b6 = out_ch_fd(b5, 1, 115) in
  let b7 = out_ch_fd(b6, 1, 99) in
  let b8 = out_ch_fd(b7, 1, 97) in
  let b9 = out_ch_fd(b8, 1, 112) in
  out_ch_fd(b9, 1, 101);
effect(mmap, write)
fn en_i1(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 98) in
  let b2 = out_ch_fd(b1, 2, 97) in
  let b3 = out_ch_fd(b2, 2, 100) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 115) in
  let b7 = out_ch_fd(b6, 2, 99) in
  let b8 = out_ch_fd(b7, 2, 97) in
  let b9 = out_ch_fd(b8, 2, 112) in
  out_ch_fd(b9, 2, 101);
effect(mmap)
fn ws_i1(b:int) -> int =
  let z = wr32(b, 10264, 34) + wr32(b, 10268, 97) + wr32(b, 10272, 92) + wr32(b, 10276, 113) + wr32(b, 10280, 34) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_1(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 5) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i1(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i1(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 3 || lno != 1 || col != 4) ? (let _ = e_nl(en_i1(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 3) ?
      (let _ = e_nl(en_i1(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i1(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i2(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 99) in
  let b2 = out_ch_fd(b1, 1, 116) in
  let b3 = out_ch_fd(b2, 1, 114) in
  let b4 = out_ch_fd(b3, 1, 108) in
  let b5 = out_ch_fd(b4, 1, 95) in
  let b6 = out_ch_fd(b5, 1, 105) in
  let b7 = out_ch_fd(b6, 1, 110) in
  let b8 = out_ch_fd(b7, 1, 95) in
  let b9 = out_ch_fd(b8, 1, 115) in
  let b10 = out_ch_fd(b9, 1, 116) in
  out_ch_fd(b10, 1, 114);
effect(mmap, write)
fn en_i2(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 99) in
  let b2 = out_ch_fd(b1, 2, 116) in
  let b3 = out_ch_fd(b2, 2, 114) in
  let b4 = out_ch_fd(b3, 2, 108) in
  let b5 = out_ch_fd(b4, 2, 95) in
  let b6 = out_ch_fd(b5, 2, 105) in
  let b7 = out_ch_fd(b6, 2, 110) in
  let b8 = out_ch_fd(b7, 2, 95) in
  let b9 = out_ch_fd(b8, 2, 115) in
  let b10 = out_ch_fd(b9, 2, 116) in
  out_ch_fd(b10, 2, 114);
effect(mmap)
fn ws_i2(b:int) -> int =
  let z = wr32(b, 10264, 34) + wr32(b, 10268, 97) + wr32(b, 10272, 10) + wr32(b, 10276, 98) + wr32(b, 10280, 34) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_2(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 5) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i2(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i2(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 2 || lno != 1 || col != 3) ? (let _ = e_nl(en_i2(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 2) ?
      (let _ = e_nl(en_i2(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i2(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i3(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 98) in
  let b2 = out_ch_fd(b1, 1, 97) in
  let b3 = out_ch_fd(b2, 1, 100) in
  let b4 = out_ch_fd(b3, 1, 95) in
  let b5 = out_ch_fd(b4, 1, 108) in
  let b6 = out_ch_fd(b5, 1, 105) in
  let b7 = out_ch_fd(b6, 1, 116) in
  let b8 = out_ch_fd(b7, 1, 101) in
  let b9 = out_ch_fd(b8, 1, 114) in
  let b10 = out_ch_fd(b9, 1, 97) in
  out_ch_fd(b10, 1, 108);
effect(mmap, write)
fn en_i3(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 98) in
  let b2 = out_ch_fd(b1, 2, 97) in
  let b3 = out_ch_fd(b2, 2, 100) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 108) in
  let b6 = out_ch_fd(b5, 2, 105) in
  let b7 = out_ch_fd(b6, 2, 116) in
  let b8 = out_ch_fd(b7, 2, 101) in
  let b9 = out_ch_fd(b8, 2, 114) in
  let b10 = out_ch_fd(b9, 2, 97) in
  out_ch_fd(b10, 2, 108);
effect(mmap)
fn ws_i3(b:int) -> int =
  let z = wr32(b, 10264, 116) + wr32(b, 10268, 114) + wr32(b, 10272, 117) + wr32(b, 10276, 88) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_3(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 4) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i3(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i3(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 5 || lno != 1 || col != 4) ? (let _ = e_nl(en_i3(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 5) ?
      (let _ = e_nl(en_i3(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i3(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i4(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 116) in
  let b2 = out_ch_fd(b1, 1, 114) in
  let b3 = out_ch_fd(b2, 1, 97) in
  let b4 = out_ch_fd(b3, 1, 105) in
  let b5 = out_ch_fd(b4, 1, 108) in
  let b6 = out_ch_fd(b5, 1, 105) in
  let b7 = out_ch_fd(b6, 1, 110) in
  let b8 = out_ch_fd(b7, 1, 103) in
  let b9 = out_ch_fd(b8, 1, 95) in
  let b10 = out_ch_fd(b9, 1, 103) in
  let b11 = out_ch_fd(b10, 1, 97) in
  let b12 = out_ch_fd(b11, 1, 114) in
  let b13 = out_ch_fd(b12, 1, 98) in
  let b14 = out_ch_fd(b13, 1, 97) in
  let b15 = out_ch_fd(b14, 1, 103) in
  out_ch_fd(b15, 1, 101);
effect(mmap, write)
fn en_i4(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 116) in
  let b2 = out_ch_fd(b1, 2, 114) in
  let b3 = out_ch_fd(b2, 2, 97) in
  let b4 = out_ch_fd(b3, 2, 105) in
  let b5 = out_ch_fd(b4, 2, 108) in
  let b6 = out_ch_fd(b5, 2, 105) in
  let b7 = out_ch_fd(b6, 2, 110) in
  let b8 = out_ch_fd(b7, 2, 103) in
  let b9 = out_ch_fd(b8, 2, 95) in
  let b10 = out_ch_fd(b9, 2, 103) in
  let b11 = out_ch_fd(b10, 2, 97) in
  let b12 = out_ch_fd(b11, 2, 114) in
  let b13 = out_ch_fd(b12, 2, 98) in
  let b14 = out_ch_fd(b13, 2, 97) in
  let b15 = out_ch_fd(b14, 2, 103) in
  out_ch_fd(b15, 2, 101);
effect(mmap)
fn ws_i4(b:int) -> int =
  let z = wr32(b, 10264, 49) + wr32(b, 10268, 50) + wr32(b, 10272, 51) + wr32(b, 10276, 32) + wr32(b, 10280, 97) + wr32(b, 10284, 98) + wr32(b, 10288, 99) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_4(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 7) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i4(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i4(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 8 || lno != 1 || col != 5) ? (let _ = e_nl(en_i4(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 8) ?
      (let _ = e_nl(en_i4(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i4(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i5(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 109) in
  let b2 = out_ch_fd(b1, 1, 117) in
  let b3 = out_ch_fd(b2, 1, 108) in
  let b4 = out_ch_fd(b3, 1, 116) in
  let b5 = out_ch_fd(b4, 1, 105) in
  let b6 = out_ch_fd(b5, 1, 108) in
  let b7 = out_ch_fd(b6, 1, 105) in
  let b8 = out_ch_fd(b7, 1, 110) in
  let b9 = out_ch_fd(b8, 1, 101) in
  let b10 = out_ch_fd(b9, 1, 95) in
  let b11 = out_ch_fd(b10, 1, 109) in
  let b12 = out_ch_fd(b11, 1, 105) in
  let b13 = out_ch_fd(b12, 1, 115) in
  let b14 = out_ch_fd(b13, 1, 115) in
  let b15 = out_ch_fd(b14, 1, 105) in
  let b16 = out_ch_fd(b15, 1, 110) in
  let b17 = out_ch_fd(b16, 1, 103) in
  let b18 = out_ch_fd(b17, 1, 95) in
  let b19 = out_ch_fd(b18, 1, 99) in
  let b20 = out_ch_fd(b19, 1, 111) in
  let b21 = out_ch_fd(b20, 1, 108) in
  let b22 = out_ch_fd(b21, 1, 111) in
  out_ch_fd(b22, 1, 110);
effect(mmap, write)
fn en_i5(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 109) in
  let b2 = out_ch_fd(b1, 2, 117) in
  let b3 = out_ch_fd(b2, 2, 108) in
  let b4 = out_ch_fd(b3, 2, 116) in
  let b5 = out_ch_fd(b4, 2, 105) in
  let b6 = out_ch_fd(b5, 2, 108) in
  let b7 = out_ch_fd(b6, 2, 105) in
  let b8 = out_ch_fd(b7, 2, 110) in
  let b9 = out_ch_fd(b8, 2, 101) in
  let b10 = out_ch_fd(b9, 2, 95) in
  let b11 = out_ch_fd(b10, 2, 109) in
  let b12 = out_ch_fd(b11, 2, 105) in
  let b13 = out_ch_fd(b12, 2, 115) in
  let b14 = out_ch_fd(b13, 2, 115) in
  let b15 = out_ch_fd(b14, 2, 105) in
  let b16 = out_ch_fd(b15, 2, 110) in
  let b17 = out_ch_fd(b16, 2, 103) in
  let b18 = out_ch_fd(b17, 2, 95) in
  let b19 = out_ch_fd(b18, 2, 99) in
  let b20 = out_ch_fd(b19, 2, 111) in
  let b21 = out_ch_fd(b20, 2, 108) in
  let b22 = out_ch_fd(b21, 2, 111) in
  out_ch_fd(b22, 2, 110);
effect(mmap)
fn ws_i5(b:int) -> int =
  let z = wr32(b, 10264, 123) + wr32(b, 10268, 10) + wr32(b, 10272, 32) + wr32(b, 10276, 32) + wr32(b, 10280, 34) + wr32(b, 10284, 97) + wr32(b, 10288, 34) + wr32(b, 10292, 10) + wr32(b, 10296, 32) + wr32(b, 10300, 32) + wr32(b, 10304, 49) + wr32(b, 10308, 10) + wr32(b, 10312, 125) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_5(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 13) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i5(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i5(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 6 || lno != 3 || col != 3) ? (let _ = e_nl(en_i5(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 6) ?
      (let _ = e_nl(en_i5(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i5(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i6(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 117) in
  let b2 = out_ch_fd(b1, 1, 110) in
  let b3 = out_ch_fd(b2, 1, 101) in
  let b4 = out_ch_fd(b3, 1, 120) in
  let b5 = out_ch_fd(b4, 1, 112) in
  let b6 = out_ch_fd(b5, 1, 101) in
  let b7 = out_ch_fd(b6, 1, 99) in
  let b8 = out_ch_fd(b7, 1, 116) in
  let b9 = out_ch_fd(b8, 1, 101) in
  let b10 = out_ch_fd(b9, 1, 100) in
  let b11 = out_ch_fd(b10, 1, 95) in
  let b12 = out_ch_fd(b11, 1, 101) in
  let b13 = out_ch_fd(b12, 1, 111) in
  out_ch_fd(b13, 1, 102);
effect(mmap, write)
fn en_i6(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 117) in
  let b2 = out_ch_fd(b1, 2, 110) in
  let b3 = out_ch_fd(b2, 2, 101) in
  let b4 = out_ch_fd(b3, 2, 120) in
  let b5 = out_ch_fd(b4, 2, 112) in
  let b6 = out_ch_fd(b5, 2, 101) in
  let b7 = out_ch_fd(b6, 2, 99) in
  let b8 = out_ch_fd(b7, 2, 116) in
  let b9 = out_ch_fd(b8, 2, 101) in
  let b10 = out_ch_fd(b9, 2, 100) in
  let b11 = out_ch_fd(b10, 2, 95) in
  let b12 = out_ch_fd(b11, 2, 101) in
  let b13 = out_ch_fd(b12, 2, 111) in
  out_ch_fd(b13, 2, 102);
effect(mmap)
fn ws_i6(b:int) -> int =
  let z = wr32(b, 10264, 123) + wr32(b, 10268, 34) + wr32(b, 10272, 97) + wr32(b, 10276, 34) + wr32(b, 10280, 58) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_6(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 5) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i6(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i6(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 9 || lno != 1 || col != 6) ? (let _ = e_nl(en_i6(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 9) ?
      (let _ = e_nl(en_i6(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i6(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i7(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 109) in
  let b2 = out_ch_fd(b1, 1, 105) in
  let b3 = out_ch_fd(b2, 1, 115) in
  let b4 = out_ch_fd(b3, 1, 115) in
  let b5 = out_ch_fd(b4, 1, 105) in
  let b6 = out_ch_fd(b5, 1, 110) in
  let b7 = out_ch_fd(b6, 1, 103) in
  let b8 = out_ch_fd(b7, 1, 95) in
  let b9 = out_ch_fd(b8, 1, 99) in
  let b10 = out_ch_fd(b9, 1, 111) in
  let b11 = out_ch_fd(b10, 1, 109) in
  let b12 = out_ch_fd(b11, 1, 109) in
  out_ch_fd(b12, 1, 97);
effect(mmap, write)
fn en_i7(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 109) in
  let b2 = out_ch_fd(b1, 2, 105) in
  let b3 = out_ch_fd(b2, 2, 115) in
  let b4 = out_ch_fd(b3, 2, 115) in
  let b5 = out_ch_fd(b4, 2, 105) in
  let b6 = out_ch_fd(b5, 2, 110) in
  let b7 = out_ch_fd(b6, 2, 103) in
  let b8 = out_ch_fd(b7, 2, 95) in
  let b9 = out_ch_fd(b8, 2, 99) in
  let b10 = out_ch_fd(b9, 2, 111) in
  let b11 = out_ch_fd(b10, 2, 109) in
  let b12 = out_ch_fd(b11, 2, 109) in
  out_ch_fd(b12, 2, 97);
effect(mmap)
fn ws_i7(b:int) -> int =
  let z = wr32(b, 10264, 123) + wr32(b, 10268, 34) + wr32(b, 10272, 97) + wr32(b, 10276, 34) + wr32(b, 10280, 58) + wr32(b, 10284, 49) + wr32(b, 10288, 32) + wr32(b, 10292, 34) + wr32(b, 10296, 98) + wr32(b, 10300, 34) + wr32(b, 10304, 58) + wr32(b, 10308, 50) + wr32(b, 10312, 125) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_7(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 13) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i7(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i7(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 7 || lno != 1 || col != 8) ? (let _ = e_nl(en_i7(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 7) ?
      (let _ = e_nl(en_i7(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i7(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i8(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 101) in
  let b2 = out_ch_fd(b1, 1, 109) in
  let b3 = out_ch_fd(b2, 1, 112) in
  let b4 = out_ch_fd(b3, 1, 116) in
  let b5 = out_ch_fd(b4, 1, 121) in
  let b6 = out_ch_fd(b5, 1, 95) in
  let b7 = out_ch_fd(b6, 1, 105) in
  let b8 = out_ch_fd(b7, 1, 110) in
  let b9 = out_ch_fd(b8, 1, 112) in
  let b10 = out_ch_fd(b9, 1, 117) in
  out_ch_fd(b10, 1, 116);
effect(mmap, write)
fn en_i8(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 101) in
  let b2 = out_ch_fd(b1, 2, 109) in
  let b3 = out_ch_fd(b2, 2, 112) in
  let b4 = out_ch_fd(b3, 2, 116) in
  let b5 = out_ch_fd(b4, 2, 121) in
  let b6 = out_ch_fd(b5, 2, 95) in
  let b7 = out_ch_fd(b6, 2, 105) in
  let b8 = out_ch_fd(b7, 2, 110) in
  let b9 = out_ch_fd(b8, 2, 112) in
  let b10 = out_ch_fd(b9, 2, 117) in
  out_ch_fd(b10, 2, 116);
effect(mmap)
fn ws_i8(b:int) -> int = b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_8(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 0) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i8(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i8(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 9 || lno != 1 || col != 1) ? (let _ = e_nl(en_i8(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 9) ?
      (let _ = e_nl(en_i8(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i8(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_oom(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 97) in
  let b2 = out_ch_fd(b1, 1, 114) in
  let b3 = out_ch_fd(b2, 1, 101) in
  let b4 = out_ch_fd(b3, 1, 110) in
  let b5 = out_ch_fd(b4, 1, 97) in
  let b6 = out_ch_fd(b5, 1, 95) in
  let b7 = out_ch_fd(b6, 1, 111) in
  let b8 = out_ch_fd(b7, 1, 111) in
  out_ch_fd(b8, 1, 109);
effect(mmap, write)
fn en_oom(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 97) in
  let b2 = out_ch_fd(b1, 2, 114) in
  let b3 = out_ch_fd(b2, 2, 101) in
  let b4 = out_ch_fd(b3, 2, 110) in
  let b5 = out_ch_fd(b4, 2, 97) in
  let b6 = out_ch_fd(b5, 2, 95) in
  let b7 = out_ch_fd(b6, 2, 111) in
  let b8 = out_ch_fd(b7, 2, 111) in
  out_ch_fd(b8, 2, 109);
effect(mmap)
fn ws_oom(b:int) -> int =
  let z = wr32(b, 8296, 91) + wr32(b, 8300, 49) + wr32(b, 8304, 44) + wr32(b, 8308, 50) + wr32(b, 8312, 93) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn t_oom(b:int) -> int =
  let z0 = wr64(b, 8192, 20) + wr64(b, 8200, 256) + wr64(b, 8208, 5) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 276) : b in
  let b2 = ws_oom(b1) in
  let rc1 = run_elf_to(b2, 1024, 1128, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 16384) != 3 || rd_i32_le(b2, 16420) != 10) ?
    (let _ = e_nl(en_oom(e_fail(b2))) in 0) :
    (let b3 = o_oom(on_oom(o_pass_pfx(b2))) in b3 != 999999999 ? 1 : 1);

effect(mmap, write)
fn on_esc(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 114) in
  let b2 = out_ch_fd(b1, 1, 97) in
  let b3 = out_ch_fd(b2, 1, 119) in
  let b4 = out_ch_fd(b3, 1, 95) in
  let b5 = out_ch_fd(b4, 1, 101) in
  let b6 = out_ch_fd(b5, 1, 115) in
  let b7 = out_ch_fd(b6, 1, 99) in
  let b8 = out_ch_fd(b7, 1, 97) in
  let b9 = out_ch_fd(b8, 1, 112) in
  out_ch_fd(b9, 1, 101);
effect(mmap, write)
fn en_esc(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 114) in
  let b2 = out_ch_fd(b1, 2, 97) in
  let b3 = out_ch_fd(b2, 2, 119) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 115) in
  let b7 = out_ch_fd(b6, 2, 99) in
  let b8 = out_ch_fd(b7, 2, 97) in
  let b9 = out_ch_fd(b8, 2, 112) in
  out_ch_fd(b9, 2, 101);
effect(mmap)
fn ws_esc(b:int) -> int =
  let z = wr32(b, 9240, 97) + wr32(b, 9244, 34) + wr32(b, 9248, 98) + wr32(b, 9252, 92) + wr32(b, 9256, 99) + wr32(b, 9260, 10) + wr32(b, 9264, 9) + wr32(b, 9268, 13) + wr32(b, 9272, 1) in
  z != 999999999 ? b : b;
effect(mmap)
fn we_esc(b:int) -> int =
  let z0 = buf_set_byte(b, 32768, 34) + buf_set_byte(b, 32769, 97) + buf_set_byte(b, 32770, 92) + buf_set_byte(b, 32771, 34) + buf_set_byte(b, 32772, 98) + buf_set_byte(b, 32773, 92) + buf_set_byte(b, 32774, 92) + buf_set_byte(b, 32775, 99) + buf_set_byte(b, 32776, 92) + buf_set_byte(b, 32777, 110) + buf_set_byte(b, 32778, 92) + buf_set_byte(b, 32779, 116) + buf_set_byte(b, 32780, 92) + buf_set_byte(b, 32781, 114) + buf_set_byte(b, 32782, 92) + buf_set_byte(b, 32783, 117) + buf_set_byte(b, 32784, 48) + buf_set_byte(b, 32785, 48) + buf_set_byte(b, 32786, 48) + buf_set_byte(b, 32787, 49) + buf_set_byte(b, 32788, 34) in
  (z0) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn t_esc(b:int) -> int =
  let z0 = wr64(b, 8192, 256) + wr64(b, 8200, 128) + wr64(b, 8208, 9) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 384) : b in
  let b2 = ws_esc(b1) in
  let rc1 = run_elf_to(b2, 4096, 1560, 24576) in
  (rc1 != 0 || sg(b2, 48) < 8 || rd_i32_le(b2, 24576) != 1 || rd_i32_le(b2, 24580) != 21) ?
    (let _ = e_nl(en_esc(e_fail(b2))) in 0) :
    (let b3 = we_esc(b2) in
     let b4 = ss(b3, 144, 1) in
     let b5 = ss(b4, 160, 24584) in
     let b6 = iterate(cmp_out_step, 21, b5) in
     sg(b6, 144) != 1 ? (let _ = e_nl(en_esc(e_fail(b6))) in 0) :
     (let b7 = o_nl(on_esc(o_pass_pfx(b6))) in b7 != 999999999 ? 1 : 1));


effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn main() -> int =
  let b = sys_mmap_rw(65536) in
  cli_argc() != 5 ? (let _ = e_usage(b) in 2) :
  (let b1 = copy_arg(b, 1, 1024) in
   let b2 = copy_arg(b1, 2, 2048) in
   let b3 = copy_arg(b2, 3, 3072) in
   let b4 = copy_arg(b3, 4, 4096) in
   let r0 = tv_0(b4) in
   let r1 = tv_1(b4) in
   let r2 = tv_2(b4) in
   let r3 = tv_3(b4) in
   let r4 = tv_4(b4) in
   let r5 = tv_5(b4) in
   let r6 = ti_0(b4) in
   let r7 = ti_1(b4) in
   let r8 = ti_2(b4) in
   let r9 = ti_3(b4) in
   let r10 = ti_4(b4) in
   let r11 = ti_5(b4) in
   let r12 = ti_6(b4) in
   let r13 = ti_7(b4) in
   let r14 = ti_8(b4) in
   let r15 = t_oom(b4) in
   let r16 = t_esc(b4) in
   let pass = r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7 + r8 + r9 + r10 + r11 + r12 + r13 + r14 + r15 + r16 in
   let fail = 17 - pass in
   let b5 = o_nl(out_i64_fd(o_fail(out_i64_fd(o_hdr(b4), 1, pass)), 1, fail)) in
   b5 != 999999999 ? (fail == 0 ? 0 : 1) : 1);

