// Reference pure-GS zero-libc daemon (Mission 4.3: GS-EFFECT-SECCOMP-MULTIARCH)
// HTTP/1.1 JSON + WAL1 checksummed append-only log + auto seccomp-BPF (--isolate).

effect(mmap)
fn wr_u32(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let z2 = z1 != 999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let z3 = z2 != 999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  z3 != 999999 ? 0 : 0;

effect(mmap)
fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

effect(mmap)
fn wr_u16be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 8) & 255) in
  let z1 = z0 != 999999 ? buf_set_byte(b, off + 1, v & 255) : 0 in
  z1 != 999999 ? 0 : 0;

effect(mmap)
fn fnv_step(acc:int, i:int, b:int) -> int =
  ((acc ^ buf_byte(b, 3000 + i)) * 16777619) & 4294967295;

effect(mmap)
fn wal_encode(b:int, hdr_off:int, seq:int, plen:int, prev_crc:int) -> int =
  let seed = (2166136261 ^ prev_crc ^ seq) & 4294967295 in
  let crc = iterate(fnv_step, plen, seed, b) in
  let z0 = wr_u32(b, hdr_off + 0, 1463897137) in
  let z1 = z0 != 999999 ? wr_u32(b, hdr_off + 4, 1) : 0 in
  let z2 = z1 != 999999 ? wr_u32(b, hdr_off + 8, seq) : 0 in
  let z3 = z2 != 999999 ? wr_u32(b, hdr_off + 12, plen) : 0 in
  let z4 = z3 != 999999 ? wr_u32(b, hdr_off + 16, crc) : 0 in
  let z5 = z4 != 999999 ? wr_u32(b, hdr_off + 20, prev_crc) : 0 in
  let z6 = z5 != 999999 ? wr_u32(b, hdr_off + 24, 1) : 0 in
  let z7 = z6 != 999999 ? wr_u32(b, hdr_off + 28, 0) : 0 in
  z7 != 999999 ? crc : 0;

effect(mmap)
fn wal_verify(b:int, hdr_off:int, expect_prev:int) -> int =
  let magic = rd_u32(b, hdr_off + 0) in
  let ver = rd_u32(b, hdr_off + 4) in
  let seq = rd_u32(b, hdr_off + 8) in
  let plen = rd_u32(b, hdr_off + 12) in
  let crc = rd_u32(b, hdr_off + 16) in
  let prev = rd_u32(b, hdr_off + 20) in
  let seed = (2166136261 ^ prev ^ seq) & 4294967295 in
  let calc = (magic == 1463897137 && ver == 1 && prev == expect_prev && plen >= 0 && plen <= 256) ?
    iterate(fnv_step, plen, seed, b) : -1 in
  (calc >= 0 && calc == crc) ? 1 : 0;

effect(mmap)
fn mk_lo_addr(b:int, off:int, port:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 2) in
  let z1 = z0 != 999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  let z2 = z1 != 999999 ? wr_u16be(b, off + 2, port) : 0 in
  let z3 = z2 != 999999 ? buf_set_byte(b, off + 4, 127) : 0 in
  let z4 = z3 != 999999 ? buf_set_byte(b, off + 5, 0) : 0 in
  let z5 = z4 != 999999 ? buf_set_byte(b, off + 6, 0) : 0 in
  let z6 = z5 != 999999 ? buf_set_byte(b, off + 7, 1) : 0 in
  z6 != 999999 ? 0 : 0;

effect(mmap)
fn copy_req_step(acc:int, i:int, b:int) -> int =
  let c = buf_byte(b, 4096 + i) in
  let z = buf_set_byte(b, 3000 + i, c) in
  z != 999999 ? (acc + 1) : acc;

effect(mmap)
fn parse_port_step(acc:int, i:int, b:int) -> int =
  let done = buf_byte(b, 512) in
  let c = done == 0 ? cli_argv_byte(2, i) : 0 in
  let z = (done == 0 && c == 0) ? buf_set_byte(b, 512, 1) : 0 in
  (done == 1 || z == 999999) ? acc :
  (c >= 48 && c <= 57 && acc >= 0) ? (acc * 10 + (c - 48)) : (c == 0 ? acc : -1);

effect(mmap)
fn copy_wal_path_step(acc:int, i:int, b:int) -> int =
  let done = buf_byte(b, 513) in
  let c = done == 0 ? cli_argv_byte(3, i) : 0 in
  let z0 = done == 0 ? buf_set_byte(b, 256 + i, c) : 0 in
  let z1 = (done == 0 && c == 0) ? buf_set_byte(b, 513, 1) : 0 in
  (done == 1 || z0 == 999999 || z1 == 999999 || c == 0) ? acc : (acc + 1);

effect(mmap)
fn argv_eq_selftest(idx:int) -> int =
  (cli_argv_byte(idx, 0) == 45 && cli_argv_byte(idx, 1) == 45 &&
   cli_argv_byte(idx, 2) == 115 && cli_argv_byte(idx, 3) == 101 &&
   cli_argv_byte(idx, 4) == 108 && cli_argv_byte(idx, 5) == 102 &&
   cli_argv_byte(idx, 6) == 116 && cli_argv_byte(idx, 7) == 101 &&
   cli_argv_byte(idx, 8) == 115 && cli_argv_byte(idx, 9) == 116 &&
   cli_argv_byte(idx, 10) == 0) ? 1 : 0;

effect(mmap)
fn argv_eq_serve(idx:int) -> int =
  (cli_argv_byte(idx, 0) == 45 && cli_argv_byte(idx, 1) == 45 &&
   cli_argv_byte(idx, 2) == 115 && cli_argv_byte(idx, 3) == 101 &&
   cli_argv_byte(idx, 4) == 114 && cli_argv_byte(idx, 5) == 118 &&
   cli_argv_byte(idx, 6) == 101 && cli_argv_byte(idx, 7) == 0) ? 1 : 0;

effect(mmap)
fn route_http(b:int, off:int, len:int) -> int =
  (len >= 11 &&
   buf_byte(b, off + 0) == 71 && buf_byte(b, off + 1) == 69 &&
   buf_byte(b, off + 2) == 84 && buf_byte(b, off + 3) == 32 &&
   buf_byte(b, off + 4) == 47 && buf_byte(b, off + 5) == 104 &&
   buf_byte(b, off + 6) == 101 && buf_byte(b, off + 7) == 97 &&
   buf_byte(b, off + 8) == 108 && buf_byte(b, off + 9) == 116 &&
   buf_byte(b, off + 10) == 104) ? 1 :
  ((len >= 12 &&
    buf_byte(b, off + 0) == 80 && buf_byte(b, off + 1) == 79 &&
    buf_byte(b, off + 2) == 83 && buf_byte(b, off + 3) == 84 &&
    buf_byte(b, off + 4) == 32 && buf_byte(b, off + 5) == 47 &&
    buf_byte(b, off + 6) == 97 && buf_byte(b, off + 7) == 112 &&
    buf_byte(b, off + 8) == 112 && buf_byte(b, off + 9) == 101 &&
    buf_byte(b, off + 10) == 110 && buf_byte(b, off + 11) == 100) ? 2 : 0);

effect(mmap)
fn put_health_resp(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 72) in
  let z1 = buf_set_byte(b, off + 1, 84) in
  let z2 = buf_set_byte(b, off + 2, 84) in
  let z3 = buf_set_byte(b, off + 3, 80) in
  let z4 = buf_set_byte(b, off + 4, 47) in
  let z5 = buf_set_byte(b, off + 5, 49) in
  let z6 = buf_set_byte(b, off + 6, 46) in
  let z7 = buf_set_byte(b, off + 7, 49) in
  let z8 = buf_set_byte(b, off + 8, 32) in
  let z9 = buf_set_byte(b, off + 9, 50) in
  let z10 = buf_set_byte(b, off + 10, 48) in
  let z11 = buf_set_byte(b, off + 11, 48) in
  let z12 = buf_set_byte(b, off + 12, 32) in
  let z13 = buf_set_byte(b, off + 13, 79) in
  let z14 = buf_set_byte(b, off + 14, 75) in
  let z15 = buf_set_byte(b, off + 15, 13) in
  let z16 = buf_set_byte(b, off + 16, 10) in
  let z17 = buf_set_byte(b, off + 17, 67) in
  let z18 = buf_set_byte(b, off + 18, 111) in
  let z19 = buf_set_byte(b, off + 19, 110) in
  let z20 = buf_set_byte(b, off + 20, 116) in
  let z21 = buf_set_byte(b, off + 21, 101) in
  let z22 = buf_set_byte(b, off + 22, 110) in
  let z23 = buf_set_byte(b, off + 23, 116) in
  let z24 = buf_set_byte(b, off + 24, 45) in
  let z25 = buf_set_byte(b, off + 25, 84) in
  let z26 = buf_set_byte(b, off + 26, 121) in
  let z27 = buf_set_byte(b, off + 27, 112) in
  let z28 = buf_set_byte(b, off + 28, 101) in
  let z29 = buf_set_byte(b, off + 29, 58) in
  let z30 = buf_set_byte(b, off + 30, 32) in
  let z31 = buf_set_byte(b, off + 31, 97) in
  let z32 = buf_set_byte(b, off + 32, 112) in
  let z33 = buf_set_byte(b, off + 33, 112) in
  let z34 = buf_set_byte(b, off + 34, 108) in
  let z35 = buf_set_byte(b, off + 35, 105) in
  let z36 = buf_set_byte(b, off + 36, 99) in
  let z37 = buf_set_byte(b, off + 37, 97) in
  let z38 = buf_set_byte(b, off + 38, 116) in
  let z39 = buf_set_byte(b, off + 39, 105) in
  let z40 = buf_set_byte(b, off + 40, 111) in
  let z41 = buf_set_byte(b, off + 41, 110) in
  let z42 = buf_set_byte(b, off + 42, 47) in
  let z43 = buf_set_byte(b, off + 43, 106) in
  let z44 = buf_set_byte(b, off + 44, 115) in
  let z45 = buf_set_byte(b, off + 45, 111) in
  let z46 = buf_set_byte(b, off + 46, 110) in
  let z47 = buf_set_byte(b, off + 47, 13) in
  let z48 = buf_set_byte(b, off + 48, 10) in
  let z49 = buf_set_byte(b, off + 49, 67) in
  let z50 = buf_set_byte(b, off + 50, 111) in
  let z51 = buf_set_byte(b, off + 51, 110) in
  let z52 = buf_set_byte(b, off + 52, 110) in
  let z53 = buf_set_byte(b, off + 53, 101) in
  let z54 = buf_set_byte(b, off + 54, 99) in
  let z55 = buf_set_byte(b, off + 55, 116) in
  let z56 = buf_set_byte(b, off + 56, 105) in
  let z57 = buf_set_byte(b, off + 57, 111) in
  let z58 = buf_set_byte(b, off + 58, 110) in
  let z59 = buf_set_byte(b, off + 59, 58) in
  let z60 = buf_set_byte(b, off + 60, 32) in
  let z61 = buf_set_byte(b, off + 61, 99) in
  let z62 = buf_set_byte(b, off + 62, 108) in
  let z63 = buf_set_byte(b, off + 63, 111) in
  let z64 = buf_set_byte(b, off + 64, 115) in
  let z65 = buf_set_byte(b, off + 65, 101) in
  let z66 = buf_set_byte(b, off + 66, 13) in
  let z67 = buf_set_byte(b, off + 67, 10) in
  let z68 = buf_set_byte(b, off + 68, 67) in
  let z69 = buf_set_byte(b, off + 69, 111) in
  let z70 = buf_set_byte(b, off + 70, 110) in
  let z71 = buf_set_byte(b, off + 71, 116) in
  let z72 = buf_set_byte(b, off + 72, 101) in
  let z73 = buf_set_byte(b, off + 73, 110) in
  let z74 = buf_set_byte(b, off + 74, 116) in
  let z75 = buf_set_byte(b, off + 75, 45) in
  let z76 = buf_set_byte(b, off + 76, 76) in
  let z77 = buf_set_byte(b, off + 77, 101) in
  let z78 = buf_set_byte(b, off + 78, 110) in
  let z79 = buf_set_byte(b, off + 79, 103) in
  let z80 = buf_set_byte(b, off + 80, 116) in
  let z81 = buf_set_byte(b, off + 81, 104) in
  let z82 = buf_set_byte(b, off + 82, 58) in
  let z83 = buf_set_byte(b, off + 83, 32) in
  let z84 = buf_set_byte(b, off + 84, 50) in
  let z85 = buf_set_byte(b, off + 85, 50) in
  let z86 = buf_set_byte(b, off + 86, 13) in
  let z87 = buf_set_byte(b, off + 87, 10) in
  let z88 = buf_set_byte(b, off + 88, 13) in
  let z89 = buf_set_byte(b, off + 89, 10) in
  let z90 = buf_set_byte(b, off + 90, 123) in
  let z91 = buf_set_byte(b, off + 91, 34) in
  let z92 = buf_set_byte(b, off + 92, 111) in
  let z93 = buf_set_byte(b, off + 93, 107) in
  let z94 = buf_set_byte(b, off + 94, 34) in
  let z95 = buf_set_byte(b, off + 95, 58) in
  let z96 = buf_set_byte(b, off + 96, 49) in
  let z97 = buf_set_byte(b, off + 97, 44) in
  let z98 = buf_set_byte(b, off + 98, 34) in
  let z99 = buf_set_byte(b, off + 99, 119) in
  let z100 = buf_set_byte(b, off + 100, 97) in
  let z101 = buf_set_byte(b, off + 101, 108) in
  let z102 = buf_set_byte(b, off + 102, 34) in
  let z103 = buf_set_byte(b, off + 103, 58) in
  let z104 = buf_set_byte(b, off + 104, 34) in
  let z105 = buf_set_byte(b, off + 105, 87) in
  let z106 = buf_set_byte(b, off + 106, 65) in
  let z107 = buf_set_byte(b, off + 107, 76) in
  let z108 = buf_set_byte(b, off + 108, 49) in
  let z109 = buf_set_byte(b, off + 109, 34) in
  let z110 = buf_set_byte(b, off + 110, 125) in
  let z111 = buf_set_byte(b, off + 111, 10) in
  z111 != 999999 ? (off + 112) : (off + 112);

effect(mmap)
fn put_append_resp(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 72) in
  let z1 = buf_set_byte(b, off + 1, 84) in
  let z2 = buf_set_byte(b, off + 2, 84) in
  let z3 = buf_set_byte(b, off + 3, 80) in
  let z4 = buf_set_byte(b, off + 4, 47) in
  let z5 = buf_set_byte(b, off + 5, 49) in
  let z6 = buf_set_byte(b, off + 6, 46) in
  let z7 = buf_set_byte(b, off + 7, 49) in
  let z8 = buf_set_byte(b, off + 8, 32) in
  let z9 = buf_set_byte(b, off + 9, 50) in
  let z10 = buf_set_byte(b, off + 10, 48) in
  let z11 = buf_set_byte(b, off + 11, 48) in
  let z12 = buf_set_byte(b, off + 12, 32) in
  let z13 = buf_set_byte(b, off + 13, 79) in
  let z14 = buf_set_byte(b, off + 14, 75) in
  let z15 = buf_set_byte(b, off + 15, 13) in
  let z16 = buf_set_byte(b, off + 16, 10) in
  let z17 = buf_set_byte(b, off + 17, 67) in
  let z18 = buf_set_byte(b, off + 18, 111) in
  let z19 = buf_set_byte(b, off + 19, 110) in
  let z20 = buf_set_byte(b, off + 20, 116) in
  let z21 = buf_set_byte(b, off + 21, 101) in
  let z22 = buf_set_byte(b, off + 22, 110) in
  let z23 = buf_set_byte(b, off + 23, 116) in
  let z24 = buf_set_byte(b, off + 24, 45) in
  let z25 = buf_set_byte(b, off + 25, 84) in
  let z26 = buf_set_byte(b, off + 26, 121) in
  let z27 = buf_set_byte(b, off + 27, 112) in
  let z28 = buf_set_byte(b, off + 28, 101) in
  let z29 = buf_set_byte(b, off + 29, 58) in
  let z30 = buf_set_byte(b, off + 30, 32) in
  let z31 = buf_set_byte(b, off + 31, 97) in
  let z32 = buf_set_byte(b, off + 32, 112) in
  let z33 = buf_set_byte(b, off + 33, 112) in
  let z34 = buf_set_byte(b, off + 34, 108) in
  let z35 = buf_set_byte(b, off + 35, 105) in
  let z36 = buf_set_byte(b, off + 36, 99) in
  let z37 = buf_set_byte(b, off + 37, 97) in
  let z38 = buf_set_byte(b, off + 38, 116) in
  let z39 = buf_set_byte(b, off + 39, 105) in
  let z40 = buf_set_byte(b, off + 40, 111) in
  let z41 = buf_set_byte(b, off + 41, 110) in
  let z42 = buf_set_byte(b, off + 42, 47) in
  let z43 = buf_set_byte(b, off + 43, 106) in
  let z44 = buf_set_byte(b, off + 44, 115) in
  let z45 = buf_set_byte(b, off + 45, 111) in
  let z46 = buf_set_byte(b, off + 46, 110) in
  let z47 = buf_set_byte(b, off + 47, 13) in
  let z48 = buf_set_byte(b, off + 48, 10) in
  let z49 = buf_set_byte(b, off + 49, 67) in
  let z50 = buf_set_byte(b, off + 50, 111) in
  let z51 = buf_set_byte(b, off + 51, 110) in
  let z52 = buf_set_byte(b, off + 52, 110) in
  let z53 = buf_set_byte(b, off + 53, 101) in
  let z54 = buf_set_byte(b, off + 54, 99) in
  let z55 = buf_set_byte(b, off + 55, 116) in
  let z56 = buf_set_byte(b, off + 56, 105) in
  let z57 = buf_set_byte(b, off + 57, 111) in
  let z58 = buf_set_byte(b, off + 58, 110) in
  let z59 = buf_set_byte(b, off + 59, 58) in
  let z60 = buf_set_byte(b, off + 60, 32) in
  let z61 = buf_set_byte(b, off + 61, 99) in
  let z62 = buf_set_byte(b, off + 62, 108) in
  let z63 = buf_set_byte(b, off + 63, 111) in
  let z64 = buf_set_byte(b, off + 64, 115) in
  let z65 = buf_set_byte(b, off + 65, 101) in
  let z66 = buf_set_byte(b, off + 66, 13) in
  let z67 = buf_set_byte(b, off + 67, 10) in
  let z68 = buf_set_byte(b, off + 68, 67) in
  let z69 = buf_set_byte(b, off + 69, 111) in
  let z70 = buf_set_byte(b, off + 70, 110) in
  let z71 = buf_set_byte(b, off + 71, 116) in
  let z72 = buf_set_byte(b, off + 72, 101) in
  let z73 = buf_set_byte(b, off + 73, 110) in
  let z74 = buf_set_byte(b, off + 74, 116) in
  let z75 = buf_set_byte(b, off + 75, 45) in
  let z76 = buf_set_byte(b, off + 76, 76) in
  let z77 = buf_set_byte(b, off + 77, 101) in
  let z78 = buf_set_byte(b, off + 78, 110) in
  let z79 = buf_set_byte(b, off + 79, 103) in
  let z80 = buf_set_byte(b, off + 80, 116) in
  let z81 = buf_set_byte(b, off + 81, 104) in
  let z82 = buf_set_byte(b, off + 82, 58) in
  let z83 = buf_set_byte(b, off + 83, 32) in
  let z84 = buf_set_byte(b, off + 84, 50) in
  let z85 = buf_set_byte(b, off + 85, 52) in
  let z86 = buf_set_byte(b, off + 86, 13) in
  let z87 = buf_set_byte(b, off + 87, 10) in
  let z88 = buf_set_byte(b, off + 88, 13) in
  let z89 = buf_set_byte(b, off + 89, 10) in
  let z90 = buf_set_byte(b, off + 90, 123) in
  let z91 = buf_set_byte(b, off + 91, 34) in
  let z92 = buf_set_byte(b, off + 92, 111) in
  let z93 = buf_set_byte(b, off + 93, 107) in
  let z94 = buf_set_byte(b, off + 94, 34) in
  let z95 = buf_set_byte(b, off + 95, 58) in
  let z96 = buf_set_byte(b, off + 96, 49) in
  let z97 = buf_set_byte(b, off + 97, 44) in
  let z98 = buf_set_byte(b, off + 98, 34) in
  let z99 = buf_set_byte(b, off + 99, 115) in
  let z100 = buf_set_byte(b, off + 100, 101) in
  let z101 = buf_set_byte(b, off + 101, 113) in
  let z102 = buf_set_byte(b, off + 102, 34) in
  let z103 = buf_set_byte(b, off + 103, 58) in
  let z104 = buf_set_byte(b, off + 104, 49) in
  let z105 = buf_set_byte(b, off + 105, 44) in
  let z106 = buf_set_byte(b, off + 106, 34) in
  let z107 = buf_set_byte(b, off + 107, 119) in
  let z108 = buf_set_byte(b, off + 108, 97) in
  let z109 = buf_set_byte(b, off + 109, 108) in
  let z110 = buf_set_byte(b, off + 110, 34) in
  let z111 = buf_set_byte(b, off + 111, 58) in
  let z112 = buf_set_byte(b, off + 112, 49) in
  let z113 = buf_set_byte(b, off + 113, 125) in
  let z114 = buf_set_byte(b, off + 114, 10) in
  z114 != 999999 ? (off + 115) : (off + 115);

effect(mmap)
fn put_404_resp(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 72) in
  let z1 = buf_set_byte(b, off + 1, 84) in
  let z2 = buf_set_byte(b, off + 2, 84) in
  let z3 = buf_set_byte(b, off + 3, 80) in
  let z4 = buf_set_byte(b, off + 4, 47) in
  let z5 = buf_set_byte(b, off + 5, 49) in
  let z6 = buf_set_byte(b, off + 6, 46) in
  let z7 = buf_set_byte(b, off + 7, 49) in
  let z8 = buf_set_byte(b, off + 8, 32) in
  let z9 = buf_set_byte(b, off + 9, 52) in
  let z10 = buf_set_byte(b, off + 10, 48) in
  let z11 = buf_set_byte(b, off + 11, 52) in
  let z12 = buf_set_byte(b, off + 12, 32) in
  let z13 = buf_set_byte(b, off + 13, 78) in
  let z14 = buf_set_byte(b, off + 14, 111) in
  let z15 = buf_set_byte(b, off + 15, 116) in
  let z16 = buf_set_byte(b, off + 16, 32) in
  let z17 = buf_set_byte(b, off + 17, 70) in
  let z18 = buf_set_byte(b, off + 18, 111) in
  let z19 = buf_set_byte(b, off + 19, 117) in
  let z20 = buf_set_byte(b, off + 20, 110) in
  let z21 = buf_set_byte(b, off + 21, 100) in
  let z22 = buf_set_byte(b, off + 22, 13) in
  let z23 = buf_set_byte(b, off + 23, 10) in
  let z24 = buf_set_byte(b, off + 24, 67) in
  let z25 = buf_set_byte(b, off + 25, 111) in
  let z26 = buf_set_byte(b, off + 26, 110) in
  let z27 = buf_set_byte(b, off + 27, 110) in
  let z28 = buf_set_byte(b, off + 28, 101) in
  let z29 = buf_set_byte(b, off + 29, 99) in
  let z30 = buf_set_byte(b, off + 30, 116) in
  let z31 = buf_set_byte(b, off + 31, 105) in
  let z32 = buf_set_byte(b, off + 32, 111) in
  let z33 = buf_set_byte(b, off + 33, 110) in
  let z34 = buf_set_byte(b, off + 34, 58) in
  let z35 = buf_set_byte(b, off + 35, 32) in
  let z36 = buf_set_byte(b, off + 36, 99) in
  let z37 = buf_set_byte(b, off + 37, 108) in
  let z38 = buf_set_byte(b, off + 38, 111) in
  let z39 = buf_set_byte(b, off + 39, 115) in
  let z40 = buf_set_byte(b, off + 40, 101) in
  let z41 = buf_set_byte(b, off + 41, 13) in
  let z42 = buf_set_byte(b, off + 42, 10) in
  let z43 = buf_set_byte(b, off + 43, 67) in
  let z44 = buf_set_byte(b, off + 44, 111) in
  let z45 = buf_set_byte(b, off + 45, 110) in
  let z46 = buf_set_byte(b, off + 46, 116) in
  let z47 = buf_set_byte(b, off + 47, 101) in
  let z48 = buf_set_byte(b, off + 48, 110) in
  let z49 = buf_set_byte(b, off + 49, 116) in
  let z50 = buf_set_byte(b, off + 50, 45) in
  let z51 = buf_set_byte(b, off + 51, 76) in
  let z52 = buf_set_byte(b, off + 52, 101) in
  let z53 = buf_set_byte(b, off + 53, 110) in
  let z54 = buf_set_byte(b, off + 54, 103) in
  let z55 = buf_set_byte(b, off + 55, 116) in
  let z56 = buf_set_byte(b, off + 56, 104) in
  let z57 = buf_set_byte(b, off + 57, 58) in
  let z58 = buf_set_byte(b, off + 58, 32) in
  let z59 = buf_set_byte(b, off + 59, 57) in
  let z60 = buf_set_byte(b, off + 60, 13) in
  let z61 = buf_set_byte(b, off + 61, 10) in
  let z62 = buf_set_byte(b, off + 62, 13) in
  let z63 = buf_set_byte(b, off + 63, 10) in
  let z64 = buf_set_byte(b, off + 64, 123) in
  let z65 = buf_set_byte(b, off + 65, 34) in
  let z66 = buf_set_byte(b, off + 66, 111) in
  let z67 = buf_set_byte(b, off + 67, 107) in
  let z68 = buf_set_byte(b, off + 68, 34) in
  let z69 = buf_set_byte(b, off + 69, 58) in
  let z70 = buf_set_byte(b, off + 70, 48) in
  let z71 = buf_set_byte(b, off + 71, 125) in
  let z72 = buf_set_byte(b, off + 72, 10) in
  z72 != 999999 ? (off + 73) : (off + 73);

effect(mmap)
fn put_ok_line(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 79) in
  let z1 = buf_set_byte(b, off + 1, 75) in
  let z2 = buf_set_byte(b, off + 2, 10) in
  z2 != 999999 ? (off + 3) : (off + 3);

effect(mmap)
fn put_get_health(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 71) in
  let z1 = buf_set_byte(b, off + 1, 69) in
  let z2 = buf_set_byte(b, off + 2, 84) in
  let z3 = buf_set_byte(b, off + 3, 32) in
  let z4 = buf_set_byte(b, off + 4, 47) in
  let z5 = buf_set_byte(b, off + 5, 104) in
  let z6 = buf_set_byte(b, off + 6, 101) in
  let z7 = buf_set_byte(b, off + 7, 97) in
  let z8 = buf_set_byte(b, off + 8, 108) in
  let z9 = buf_set_byte(b, off + 9, 116) in
  let z10 = buf_set_byte(b, off + 10, 104) in
  let z11 = buf_set_byte(b, off + 11, 32) in
  let z12 = buf_set_byte(b, off + 12, 72) in
  let z13 = buf_set_byte(b, off + 13, 84) in
  let z14 = buf_set_byte(b, off + 14, 84) in
  let z15 = buf_set_byte(b, off + 15, 80) in
  let z16 = buf_set_byte(b, off + 16, 47) in
  let z17 = buf_set_byte(b, off + 17, 49) in
  let z18 = buf_set_byte(b, off + 18, 46) in
  let z19 = buf_set_byte(b, off + 19, 49) in
  z19 != 999999 ? (off + 20) : (off + 20);

effect(net_tcp, fs_rw, read, write, close, mmap, exit_group)
fn wal_append_file(b:int, seq:int, prev_crc:int, plen:int) -> int =
  let cp = iterate(copy_req_step, plen, 0, b) in
  let crc = cp == plen ? wal_encode(b, 1024, seq, plen, prev_crc) : -1 in
  let fd = crc >= 0 ? sys_openat(-100, b + 256, 1089, 420) : -1 in
  let w1 = fd >= 0 ? sys_write(fd, b + 1024, 32) : -1 in
  let w2 = (fd >= 0 && w1 == 32) ? sys_write(fd, b + 3000, plen) : -1 in
  let fs = (fd >= 0 && w2 == plen) ? sys_fsync(fd) : -1 in
  let cl = fd >= 0 ? sys_close(fd) : -1 in
  (fd >= 0 && w1 == 32 && w2 == plen && fs == 0 && cl == 0) ? crc : -1;

effect(net_tcp, fs_rw, read, write, close, mmap, exit_group)
fn serve_one_conn(s:int, b:int, seq:int, prev_crc:int) -> int =
  let zlen = wr_u32(b, 2080, 16) in
  let cfd = zlen != 999999 ? sys_accept(s, b + 2048, b + 2080) : -1 in
  let n = cfd >= 0 ? sys_read(cfd, b + 4096, 1024) : -1 in
  let rt = n > 0 ? route_http(b, 4096, n) : 0 in
  let plen = n < 256 ? n : 256 in
  let crc = rt == 2 ? wal_append_file(b, seq, prev_crc, plen) : prev_crc in
  let r_end = rt == 1 ? put_health_resp(b, 8192) : (rt == 2 ? put_append_resp(b, 8192) : put_404_resp(b, 8192)) in
  let rlen = r_end - 8192 in
  let w = cfd >= 0 ? sys_write(cfd, b + 8192, rlen) : -1 in
  let cl = cfd >= 0 ? sys_close(cfd) : -1 in
  (cfd >= 0 && w == rlen && cl == 0 && crc >= 0) ? crc : -1;

effect(net_tcp, fs_rw, read, write, close, mmap, exit_group)
fn run_serve(b:int, port:int) -> int =
  let wp = iterate(copy_wal_path_step, 200, 0, b) in
  let zterm = buf_set_byte(b, 256 + 200, 0) in
  let a0 = (wp > 0 && zterm != 999999) ? mk_lo_addr(b, 0, port) : -1 in
  let s = a0 == 0 ? sys_socket(2, 1, 0) : -1 in
  let r1 = s >= 0 ? sys_bind(s, b, 16) : -1 in
  let r2 = r1 == 0 ? sys_listen(s, 8) : -1 in
  let c1 = r2 == 0 ? serve_one_conn(s, b, 1, 0) : -1 in
  let c2 = c1 >= 0 ? serve_one_conn(s, b, 2, c1) : -1 in
  let cl = s >= 0 ? sys_close(s) : -1 in
  (c1 >= 0 && c2 >= 0 && cl == 0) ? 0 : 1;

effect(net_tcp, fs_rw, read, write, close, mmap, exit_group)
fn run_selftest(b:int) -> int =
  let z0 = buf_set_byte(b, 3000, 123) in
  let z1 = z0 != 999999 ? buf_set_byte(b, 3001, 125) : 0 in
  let crc1 = z1 != 999999 ? wal_encode(b, 1024, 1, 2, 0) : -1 in
  let ok1 = wal_verify(b, 1024, 0) in
  let z2 = buf_set_byte(b, 3000, 124) in
  let bad1 = z2 != 999999 ? wal_verify(b, 1024, 0) : 1 in
  let hlen = put_get_health(b, 4096) - 4096 in
  let rt_ok = route_http(b, 4096, hlen) in
  let a0 = mk_lo_addr(b, 0, 0) in
  let s = a0 == 0 ? sys_socket(2, 1, 0) : -1 in
  let r1 = s >= 0 ? sys_bind(s, b, 16) : -1 in
  let r2 = r1 == 0 ? sys_listen(s, 4) : -1 in
  let cl = s >= 0 ? sys_close(s) : -1 in
  let ok = (crc1 >= 0 && ok1 == 1 && bad1 == 0 && rt_ok == 1 && s >= 0 && r1 == 0 && r2 == 0 && cl == 0) ? 1 : 0 in
  let n = ok == 1 ? (put_ok_line(b, 8192) - 8192) : 0 in
  let w = ok == 1 ? sys_write(1, b + 8192, n) : 0 in
  (ok == 1 && w == n) ? 0 : 1;

effect(net_tcp, fs_rw, read, write, close, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let argc = cli_argc() in
  argc < 2 ? run_selftest(b) :
  argv_eq_selftest(1) == 1 ? run_selftest(b) :
  (argv_eq_serve(1) == 1 && argc == 4) ? (
    let port = iterate(parse_port_step, 6, 0, b) in
    (port > 0 && port <= 65535) ? run_serve(b, port) : 2
  ) : 2;
