import "std/slice.gs"

// Pure-GS zero-libc unified test-runner orchestrator (replaces scripts/gs-test-all.sh).
// Directly runs:
//   - Embedded 154 B zero-libc Landlock ABI probe (syscall 444, fail-closed)
//   - File-existence & integrity checks for CI/evolution catalogs and bootstrap seed
//   - Pure-GS suites via fork/execve/wait4:
//       --std-dedup           (scripts/pure-gs/gs_std_dedup_check.elf)
//       --effect-seccomp-bpf  (scripts/pure-gs/gs_effect_bpf_cli.elf)
//       --arena-evolution     (tools/gs-arena/gs_arena.elf --check-regression)
//       --dry-run             (prints planned checks, exit 0)
//       --self-test / --selftest
//       --landlock-min <N>    (fail-closed ABI >= N check)
//       default               (preflight + catalog + core checks)

/// Helper function `wr_u16` used by the pure-GS test-all runner.
effect(mmap) fn wr_u16(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  w0 + w1;


/// Writes a 64-bit little-endian integer `v` into buffer `b` at offset `o`.
effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = bslice_put_u32_le(b, off, v & 4294967295) in
  let w1 = bslice_put_u32_le(b, off + 4, (v >> 32) & 4294967295) in
  w0 + w1;

/// Parse unsigned digit step.
fn w23_gs_test_all_d785eb_parse_uint_step(acc:int, i:int, p:int) -> int =
  let c = buf_byte(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : -1000000000;

/// Parse unsigned decimal int.
fn w23_gs_test_all_d785eb_parse_uint(p:int) -> int =
  let n = bslice_cstr_len(p, 256) in
  n <= 0 ? -1 :
  let v = iterate(w23_gs_test_all_d785eb_parse_uint_step, n, 0, p) in
  v < 0 ? -1 : v;

/// Iteration step for `fmt_u_dig_step`.
effect(mmap) fn fmt_u_dig_step(acc:int, i:int, b:int) -> int =
  let v = acc / 65536 in
  let pos = acc % 65536 in
  v == 0 ? acc :
  let _w = buf_set_byte(b, pos, 48 + (v % 10)) in
  ((v / 10) * 65536) + (pos - 1) + _w * 0;

/// Iteration step copying formatted decimal digits into the output slice.
effect(mmap) fn copy_dig_step(a:int, i:int, b2:int) -> int =
  let out = bslice_get_u32_le(b2, 8184) in
  let start = bslice_get_u32_le(b2, 8188) in
  buf_set_byte(b2, out + i, buf_byte(b2, start + i)) + a * 0;

/// Formats unsigned integer `val` as ASCII decimal digits at `b[out..]`.
effect(mmap) fn fmt_uint(b:int, out:int, val:int) -> int =
  val == 0 ? (let _z = buf_set_byte(b, out, 48) in 1 + _z * 0) :
  let r = iterate(fmt_u_dig_step, 12, val * 65536 + (out + 11), b) in
  let start = (r % 65536) + 1 in
  let len = (out + 12) - start in
  let _p = bslice_put_u32_le(b, 8184, out) + bslice_put_u32_le(b, 8188, start) in
  let _c = iterate(copy_dig_step, len, 0, b) in
  len + (_p + _c) * 0;

/// Writes chunk 1 of test suite label/argument fixture #23 into scratch buffer `b`.
effect(mmap) fn wr_h_0_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1498563675) + bslice_put_u32_le(b, 4100, 1314214445) + bslice_put_u32_le(b, 4104, 1919950941) + bslice_put_u32_le(b, 4108, 1768711781) + bslice_put_u32_le(b, 4112, 762603623) + bslice_put_u32_le(b, 4116, 1684955500);
/// Write test-case 0 literal chunk 1 into buffer.
effect(mmap) fn wr_h_0_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1801678700) + bslice_put_u32_le(b, 4124, 1768055085) + bslice_put_u32_le(b, 4128, 1663052576) + bslice_put_u32_le(b, 4132, 1818326113) + bslice_put_u32_le(b, 4136, 544434031) + bslice_put_u32_le(b, 4140, 1970479147);
/// Write test-case 0 literal chunk 2 into buffer.
effect(mmap) fn wr_h_0_2(b:int) -> int = bslice_put_u32_le(b, 4144, 1936028777) + buf_set_byte(b, 4148, 10);
/// Write test-case 1 literal chunk 0 into buffer.
effect(mmap) fn wr_h_1_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1279869254) + bslice_put_u32_le(b, 4100, 1919950906) + bslice_put_u32_le(b, 4104, 1768711781) + bslice_put_u32_le(b, 4108, 762603623) + bslice_put_u32_le(b, 4112, 1684955500) + bslice_put_u32_le(b, 4116, 1801678700);
/// Write test-case 1 literal chunk 1 into buffer.
effect(mmap) fn wr_h_1_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1768055085) + bslice_put_u32_le(b, 4124, 1312902176) + bslice_put_u32_le(b, 4128, 1129270340) + bslice_put_u32_le(b, 4132, 1111580491) + buf_set_byte(b, 4136, 73) + buf_set_byte(b, 4137, 61);
/// Write test-case 2 literal chunk 0 into buffer.
effect(mmap) fn wr_h_2_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1397965136) + bslice_put_u32_le(b, 4100, 1919950906) + bslice_put_u32_le(b, 4104, 1768711781) + bslice_put_u32_le(b, 4108, 762603623) + bslice_put_u32_le(b, 4112, 1684955500) + bslice_put_u32_le(b, 4116, 1801678700);
/// Write test-case 2 literal chunk 1 into buffer.
effect(mmap) fn wr_h_2_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1768055085) + bslice_put_u32_le(b, 4124, 1095510048) + bslice_put_u32_le(b, 4128, 1330398286) + bslice_put_u32_le(b, 4132, 1096764227) + buf_set_byte(b, 4136, 66) + buf_set_byte(b, 4137, 73);
/// Write test-case 2 literal chunk 2 into buffer.
effect(mmap) fn wr_h_2_2(b:int) -> int = buf_set_byte(b, 4138, 61);
/// Write test-case 3 literal chunk 0 into buffer.
effect(mmap) fn wr_h_3_0(b:int) -> int = bslice_put_u32_le(b, 5120, 1953460066) + bslice_put_u32_le(b, 5124, 1634890867) + bslice_put_u32_le(b, 5128, 1936142192) + bslice_put_u32_le(b, 5132, 1701147437) + bslice_put_u32_le(b, 5136, 947400292) + bslice_put_u32_le(b, 5140, 875978550);
/// Write test-case 3 literal chunk 1 into buffer.
effect(mmap) fn wr_h_3_1(b:int) -> int = bslice_put_u32_le(b, 5144, 1718379822) + buf_set_byte(b, 5148, 0);
/// Write test-case 4 literal chunk 0 into buffer.
effect(mmap) fn wr_h_4_0(b:int) -> int = bslice_put_u32_le(b, 5200, 1831823715) + bslice_put_u32_le(b, 5204, 1633971809) + bslice_put_u32_le(b, 5208, 2037542772) + bslice_put_u32_le(b, 5212, 1701339949) + bslice_put_u32_le(b, 5216, 779316067) + bslice_put_u32_le(b, 5220, 1852797802);
/// Write test-case 4 literal chunk 1 into buffer.
effect(mmap) fn wr_h_4_1(b:int) -> int = buf_set_byte(b, 5224, 0);
/// Write test-case 5 literal chunk 0 into buffer.
effect(mmap) fn wr_h_5_0(b:int) -> int = bslice_put_u32_le(b, 5280, 1819244133) + bslice_put_u32_le(b, 5284, 1869182069) + bslice_put_u32_le(b, 5288, 1768107886) + bslice_put_u32_le(b, 5292, 1851878701) + bslice_put_u32_le(b, 5296, 1869898084) + bslice_put_u32_le(b, 5300, 1663924594);
/// Write test-case 5 literal chunk 1 into buffer.
effect(mmap) fn wr_h_5_1(b:int) -> int = bslice_put_u32_le(b, 5304, 1818326113) + bslice_put_u32_le(b, 5308, 1781426031) + buf_set_byte(b, 5312, 115) + buf_set_byte(b, 5313, 111) + buf_set_byte(b, 5314, 110) + buf_set_byte(b, 5315, 0);
/// Write test-case 6 literal chunk 0 into buffer.
effect(mmap) fn wr_h_6_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1415533383) + bslice_put_u32_le(b, 4100, 1599361861) + bslice_put_u32_le(b, 4104, 1598835777) + bslice_put_u32_le(b, 4108, 1179403603) + bslice_put_u32_le(b, 4112, 1414743380) + bslice_put_u32_le(b, 4116, 1396789309);
/// Write test-case 6 literal chunk 1 into buffer.
effect(mmap) fn wr_h_6_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1095508051) + bslice_put_u32_le(b, 4124, 1330398286) + bslice_put_u32_le(b, 4128, 1096764227) + buf_set_byte(b, 4132, 66) + buf_set_byte(b, 4133, 73) + buf_set_byte(b, 4134, 61);
/// Write test-case 7 literal chunk 0 into buffer.
effect(mmap) fn wr_h_7_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1415533383) + bslice_put_u32_le(b, 4100, 1599361861) + bslice_put_u32_le(b, 4104, 1598835777) + bslice_put_u32_le(b, 4108, 1179403603) + bslice_put_u32_le(b, 4112, 1414743380) + bslice_put_u32_le(b, 4116, 1229014589);
/// Write test-case 7 literal chunk 1 into buffer.
effect(mmap) fn wr_h_7_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1768759372) + bslice_put_u32_le(b, 4124, 1852404595) + bslice_put_u32_le(b, 4128, 1852399463) + bslice_put_u32_le(b, 4132, 1937012080) + buf_set_byte(b, 4136, 10);
/// Write test-case 8 literal chunk 0 into buffer.
effect(mmap) fn wr_h_8_0(b:int) -> int = bslice_put_u32_le(b, 5120, 1769104243) + bslice_put_u32_le(b, 5124, 796095600) + bslice_put_u32_le(b, 5128, 1701999984) + bslice_put_u32_le(b, 5132, 796092205) + bslice_put_u32_le(b, 5136, 1935635303) + bslice_put_u32_le(b, 5140, 1683973236);
/// Write test-case 8 literal chunk 1 into buffer.
effect(mmap) fn wr_h_8_1(b:int) -> int = bslice_put_u32_le(b, 5144, 1886741605) + bslice_put_u32_le(b, 5148, 1701339999) + bslice_put_u32_le(b, 5152, 1697540963) + buf_set_byte(b, 5156, 108) + buf_set_byte(b, 5157, 102) + buf_set_byte(b, 5158, 0);
/// Write test-case 9 literal chunk 0 into buffer.
effect(mmap) fn wr_h_9_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1398756167) + bslice_put_u32_le(b, 4100, 1147094100) + bslice_put_u32_le(b, 4104, 1347765317) + bslice_put_u32_le(b, 4108, 1413564255) + bslice_put_u32_le(b, 4112, 1095777605) + bslice_put_u32_le(b, 4116, 1914721107);
/// Write test-case 9 literal chunk 1 into buffer.
effect(mmap) fn wr_h_9_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1701736053) + bslice_put_u32_le(b, 4124, 1970290034) + bslice_put_u32_le(b, 4128, 1731028338) + buf_set_byte(b, 4132, 115) + buf_set_byte(b, 4133, 10);
/// Write test-case 10 literal chunk 0 into buffer.
effect(mmap) fn wr_h_10_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1398756167) + bslice_put_u32_le(b, 4100, 1147094100) + bslice_put_u32_le(b, 4104, 1347765317) + bslice_put_u32_le(b, 4108, 1413564255) + bslice_put_u32_le(b, 4112, 1095122245) + bslice_put_u32_le(b, 4116, 1914719305);
/// Write test-case 10 literal chunk 1 into buffer.
effect(mmap) fn wr_h_10_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1701736053) + bslice_put_u32_le(b, 4124, 1970290034) + bslice_put_u32_le(b, 4128, 1731028338) + buf_set_byte(b, 4132, 115) + buf_set_byte(b, 4133, 10);
/// Write test-case 11 literal chunk 0 into buffer.
effect(mmap) fn wr_h_11_0(b:int) -> int = bslice_put_u32_le(b, 5120, 1769104243) + bslice_put_u32_le(b, 5124, 796095600) + bslice_put_u32_le(b, 5128, 1701999984) + bslice_put_u32_le(b, 5132, 796092205) + bslice_put_u32_le(b, 5136, 1700754279) + bslice_put_u32_le(b, 5140, 1667589734);
/// Write test-case 11 literal chunk 1 into buffer.
effect(mmap) fn wr_h_11_1(b:int) -> int = bslice_put_u32_le(b, 5144, 1885495156) + bslice_put_u32_le(b, 5148, 1818451814) + bslice_put_u32_le(b, 5152, 1818570345) + buf_set_byte(b, 5156, 102) + buf_set_byte(b, 5157, 0);
/// Write test-case 12 literal chunk 0 into buffer.
effect(mmap) fn wr_h_12_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1163875143) + bslice_put_u32_le(b, 4100, 1128613446) + bslice_put_u32_le(b, 4104, 1163091796) + bslice_put_u32_le(b, 4108, 1297040195) + bslice_put_u32_le(b, 4112, 1346527056) + bslice_put_u32_le(b, 4116, 1095777606);
/// Write test-case 12 literal chunk 1 into buffer.
effect(mmap) fn wr_h_12_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1914721107) + bslice_put_u32_le(b, 4124, 1701736053) + bslice_put_u32_le(b, 4128, 1970290034) + bslice_put_u32_le(b, 4132, 1731028338) + buf_set_byte(b, 4136, 115) + buf_set_byte(b, 4137, 10);
/// Write test-case 13 literal chunk 0 into buffer.
effect(mmap) fn wr_h_13_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1163875143) + bslice_put_u32_le(b, 4100, 1128613446) + bslice_put_u32_le(b, 4104, 1163091796) + bslice_put_u32_le(b, 4108, 1297040195) + bslice_put_u32_le(b, 4112, 1346527056) + bslice_put_u32_le(b, 4116, 1095122246);
/// Write test-case 13 literal chunk 1 into buffer.
effect(mmap) fn wr_h_13_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1914719305) + bslice_put_u32_le(b, 4124, 1701736053) + bslice_put_u32_le(b, 4128, 1970290034) + bslice_put_u32_le(b, 4132, 1731028338) + buf_set_byte(b, 4136, 115) + buf_set_byte(b, 4137, 10);
/// Write test-case 14 literal chunk 0 into buffer.
effect(mmap) fn wr_h_14_0(b:int) -> int = bslice_put_u32_le(b, 5120, 1819242356) + bslice_put_u32_le(b, 5124, 1936142195) + bslice_put_u32_le(b, 5128, 1701994797) + bslice_put_u32_le(b, 5132, 1731158382) + bslice_put_u32_le(b, 5136, 1918984051) + bslice_put_u32_le(b, 5140, 778137189);
/// Write test-case 14 literal chunk 1 into buffer.
effect(mmap) fn wr_h_14_1(b:int) -> int = buf_set_byte(b, 5144, 101) + buf_set_byte(b, 5145, 108) + buf_set_byte(b, 5146, 102) + buf_set_byte(b, 5147, 0);
/// Write test-case 15 literal chunk 0 into buffer.
effect(mmap) fn wr_h_15_0(b:int) -> int = bslice_put_u32_le(b, 5200, 1751330093) + bslice_put_u32_le(b, 5204, 762012517) + bslice_put_u32_le(b, 5208, 1919378802) + bslice_put_u32_le(b, 5212, 1769173861) + buf_set_byte(b, 5216, 111) + buf_set_byte(b, 5217, 110);
/// Write test-case 15 literal chunk 1 into buffer.
effect(mmap) fn wr_h_15_1(b:int) -> int = buf_set_byte(b, 5218, 0);
/// Write test-case 16 literal chunk 0 into buffer.
effect(mmap) fn wr_h_16_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1096766279) + bslice_put_u32_le(b, 4100, 1095648594) + bslice_put_u32_le(b, 4104, 1331053919) + bslice_put_u32_le(b, 4108, 1230263628) + bslice_put_u32_le(b, 4112, 1346195023) + bslice_put_u32_le(b, 4116, 542331713);
/// Write test-case 16 literal chunk 1 into buffer.
effect(mmap) fn wr_h_16_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1852732786) + bslice_put_u32_le(b, 4124, 1883075173) + bslice_put_u32_le(b, 4128, 761623157) + buf_set_byte(b, 4132, 103) + buf_set_byte(b, 4133, 115) + buf_set_byte(b, 4134, 10);
/// Write test-case 17 literal chunk 0 into buffer.
effect(mmap) fn wr_h_17_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1096766279) + bslice_put_u32_le(b, 4100, 1095648594) + bslice_put_u32_le(b, 4104, 1331053919) + bslice_put_u32_le(b, 4108, 1230263628) + bslice_put_u32_le(b, 4112, 1178422863) + bslice_put_u32_le(b, 4116, 541870401);
/// Write test-case 17 literal chunk 1 into buffer.
effect(mmap) fn wr_h_17_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1852732786) + bslice_put_u32_le(b, 4124, 1883075173) + bslice_put_u32_le(b, 4128, 761623157) + buf_set_byte(b, 4132, 103) + buf_set_byte(b, 4133, 115) + buf_set_byte(b, 4134, 10);
/// Write test-case 18 literal chunk 0 into buffer.
effect(mmap) fn wr_h_18_0(b:int) -> int = bslice_put_u32_le(b, 5120, 1953460066) + bslice_put_u32_le(b, 5124, 1634890867) + bslice_put_u32_le(b, 5128, 1936142192) + bslice_put_u32_le(b, 5132, 1701147437) + bslice_put_u32_le(b, 5136, 947400292) + bslice_put_u32_le(b, 5140, 875978550);
/// Write test-case 18 literal chunk 1 into buffer.
effect(mmap) fn wr_h_18_1(b:int) -> int = bslice_put_u32_le(b, 5144, 1718379822) + buf_set_byte(b, 5148, 0);
/// Write test-case 19 literal chunk 0 into buffer.
effect(mmap) fn wr_h_19_0(b:int) -> int = bslice_put_u32_le(b, 5200, 1831823715) + bslice_put_u32_le(b, 5204, 1633971809) + bslice_put_u32_le(b, 5208, 2037542772) + bslice_put_u32_le(b, 5212, 1701339949) + bslice_put_u32_le(b, 5216, 779316067) + bslice_put_u32_le(b, 5220, 1852797802);
/// Write test-case 19 literal chunk 1 into buffer.
effect(mmap) fn wr_h_19_1(b:int) -> int = buf_set_byte(b, 5224, 0);
/// Write test-case 20 literal chunk 0 into buffer.
effect(mmap) fn wr_h_20_0(b:int) -> int = bslice_put_u32_le(b, 5280, 1819244133) + bslice_put_u32_le(b, 5284, 1869182069) + bslice_put_u32_le(b, 5288, 1768107886) + bslice_put_u32_le(b, 5292, 1851878701) + bslice_put_u32_le(b, 5296, 1869898084) + bslice_put_u32_le(b, 5300, 1663924594);
/// Write test-case 20 literal chunk 1 into buffer.
effect(mmap) fn wr_h_20_1(b:int) -> int = bslice_put_u32_le(b, 5304, 1818326113) + bslice_put_u32_le(b, 5308, 1781426031) + buf_set_byte(b, 5312, 115) + buf_set_byte(b, 5313, 111) + buf_set_byte(b, 5314, 110) + buf_set_byte(b, 5315, 0);
/// Write test-case 21 literal chunk 0 into buffer.
effect(mmap) fn wr_h_21_0(b:int) -> int = bslice_put_u32_le(b, 5360, 1886418291) + bslice_put_u32_le(b, 5364, 1663924588) + bslice_put_u32_le(b, 5368, 1852399976) + bslice_put_u32_le(b, 5372, 1919252013) + buf_set_byte(b, 5376, 105) + buf_set_byte(b, 5377, 102);
/// Write test-case 21 literal chunk 1 into buffer.
effect(mmap) fn wr_h_21_1(b:int) -> int = buf_set_byte(b, 5378, 121) + buf_set_byte(b, 5379, 0);
/// Write test-case 22 literal chunk 0 into buffer.
effect(mmap) fn wr_h_22_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1296913747) + bslice_put_u32_le(b, 4100, 978932289) + bslice_put_u32_le(b, 4104, 1396789280) + bslice_put_u32_le(b, 4108, 540360019) + bslice_put_u32_le(b, 4112, 1279869254) + bslice_put_u32_le(b, 4116, 1914712125);
/// Write test-case 22 literal chunk 1 into buffer.
effect(mmap) fn wr_h_22_1(b:int) -> int = bslice_put_u32_le(b, 4120, 1701736053) + bslice_put_u32_le(b, 4124, 1970290034) + bslice_put_u32_le(b, 4128, 1731028338) + buf_set_byte(b, 4132, 115) + buf_set_byte(b, 4133, 10);
/// Write test-case 23 literal chunk 0 into buffer.
effect(mmap) fn wr_h_23_0(b:int) -> int = bslice_put_u32_le(b, 4096, 1296913747) + bslice_put_u32_le(b, 4100, 978932289) + bslice_put_u32_le(b, 4104, 1229014560) + bslice_put_u32_le(b, 4108, 540097868) + bslice_put_u32_le(b, 4112, 1852732786) + bslice_put_u32_le(b, 4116, 1883075173);
/// Write test-case 23 literal chunk 1 into buffer.
effect(mmap) fn wr_h_23_1(b:int) -> int = bslice_put_u32_le(b, 4120, 761623157) + buf_set_byte(b, 4124, 103) + buf_set_byte(b, 4125, 115) + buf_set_byte(b, 4126, 10);

/// Emits the minimal embedded x86_64 Landlock probe ELF binary into buffer `e`.
effect(mmap) fn emit_probe_elf(e:int) -> int =
  let _0 = buf_set_byte(e, 0, 127) + buf_set_byte(e, 1, 69) + buf_set_byte(e, 2, 76) + buf_set_byte(e, 3, 70) in
  let _1 = buf_set_byte(e, 4, 2) + buf_set_byte(e, 5, 1) + buf_set_byte(e, 6, 1) in
  let _2 = wr_u16(e, 16, 2) + wr_u16(e, 18, 62) + bslice_put_u32_le(e, 20, 1) in
  let _3 = wr_u64(e, 24, 4194424) + wr_u64(e, 32, 64) in
  let _4 = wr_u16(e, 52, 64) + wr_u16(e, 54, 56) + wr_u16(e, 56, 1) in
  let _5 = bslice_put_u32_le(e, 64, 1) + bslice_put_u32_le(e, 68, 5) + wr_u64(e, 72, 0) in
  let _6 = wr_u64(e, 80, 4194304) + wr_u64(e, 88, 4194304) in
  let _7 = wr_u64(e, 96, 154) + wr_u64(e, 104, 154) + wr_u64(e, 112, 4096) in
  let _c = bslice_put_u32_le(e, 120, 113848) + bslice_put_u32_le(e, 124, 838807808) + bslice_put_u32_le(e, 128, 113398) + bslice_put_u32_le(e, 132, 84869120) + bslice_put_u32_le(e, 136, 4286957449) + bslice_put_u32_le(e, 140, 4290708857) + bslice_put_u32_le(e, 144, 3087007744) + bslice_put_u32_le(e, 148, 231) + buf_set_byte(e, 152, 15) + buf_set_byte(e, 153, 5) in
  154 + (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _c) * 0;

/// Writes and executes the minimal Landlock probe ELF to test sandbox availability.
effect(fork, execve, wait4, openat, write, mmap, close, exit_group) fn run_landlock_probe(b:int) -> int =
  let _em = emit_probe_elf(b) in
  let _p0 = bslice_put_u32_le(b, 1024, 1886221359) + bslice_put_u32_le(b, 1028, 1601398575) + bslice_put_u32_le(b, 1032, 1818190196) + buf_set_byte(b, 1036, 108) + buf_set_byte(b, 1037, 95) in
  let pid = sys_getpid() in
  let plen = fmt_uint(b, 1038, pid) in
  let _pz = buf_set_byte(b, 1038 + plen, 0) in
  let _k0 = (_em + _p0 + plen + _pz) * 0 in
  let path = b + 1024 + _k0 in
  let fd = sys_openat(-100, path, 131649, 448) in
  fd < 0 ? -1 :
  let _wr = sys_write(fd, b, 154) in
  let _ch = sys_fchmod(fd, 448) in
  let _cl = sys_close(fd) in
  let _av = wr_u64(b, 2048, path) + wr_u64(b, 2056, 0) in
  let _ev = wr_u64(b, 2064, 0) in
  let _st = bslice_put_u32_le(b, 2080, 0) in
  let _k1 = (_wr + _ch + _cl + _av + _ev + _st) * 0 in
  let cpid = sys_fork() + _k1 in
  cpid < 0 ? (let _u = sys_unlinkat(-100, path, 0) in -1 + _u * 0) :
  cpid == 0 ? (let _x = sys_execve(path, b + 2048, b + 2064) in sys_exit(255 + _x * 0)) :
  let _w = sys_wait4(cpid, b + 2080, 0, 0) in
  let _u = sys_unlinkat(-100, path, 0) in
  let status = bslice_get_u32_le(b, 2080 + (_w + _u) * 0) in
  (status & 127) != 0 ? -1 : ((status >> 8) & 255);

/// Returns 1 if `path` can be opened read-only without following symlinks.
effect(openat, read, close) fn file_exists(path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? 0 :
  let _cl = sys_close(fd) in
  1 + _cl * 0;

/// Forks and executes a child test binary, returning its wait exit status.
effect(fork, execve, wait4, mmap, exit_group) fn exec_child(b:int, bin:int, arg1:int, has_arg1:int, arg2:int, has_arg2:int) -> int =
  let _a0 = wr_u64(b, 3072, bin) in
  let _a1 = wr_u64(b, 3080, has_arg1 == 1 ? arg1 : 0) in
  let _a2 = wr_u64(b, 3088, has_arg2 == 1 ? arg2 : 0) in
  let _a3 = wr_u64(b, 3096, 0) in
  let _ev = wr_u64(b, 3104, 0) in
  let _st = bslice_put_u32_le(b, 3112, 0) in
  let _k = (_a0 + _a1 + _a2 + _a3 + _ev + _st) * 0 in
  let cpid = sys_fork() + _k in
  cpid < 0 ? 127 :
  cpid == 0 ? (let _x = sys_execve(bin, b + 3072, b + 3104) in sys_exit(127 + _x * 0)) :
  let _w = sys_wait4(cpid, b + 3112, 0, 0) in
  let st = bslice_get_u32_le(b, 3112 + _w * 0) in
  (st & 127) != 0 ? 128 : ((st >> 8) & 255);

/// Match CLI flag exactly.
fn match_flag(p:int, c0:int, c1:int, c2:int, len:int) -> int =
  (bslice_cstr_len(p, 256) == len && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == c0 && buf_byte(p, 3) == c1 && buf_byte(p, 4) == c2) ? 1 : 0;

/// Parses CLI flags and orchestrates execution of all configured pure-GS test suites.
effect(fork, execve, wait4, openat, read, write, mmap, close, exit_group) fn run_main(b:int) -> int =
  let argc = cli_argc() in
  let a1 = argc >= 2 ? cli_argv_ptr(1) : 0 in
  let is_dry = argc >= 2 ? match_flag(a1, 100, 114, 121, 9) : 0 in        // --dry-run
  let is_self = argc >= 2 ? (match_flag(a1, 115, 101, 108, 10) == 1 ? 1 : match_flag(a1, 115, 101, 108, 11)) : 0 in // --selftest / --self-test
  let is_llmin = argc >= 3 ? match_flag(a1, 108, 97, 110, 14) : 0 in     // --landlock-min <N>
  let is_dedup = argc >= 2 ? match_flag(a1, 115, 116, 100, 11) : 0 in    // --std-dedup
  let is_eff = argc >= 2 ? match_flag(a1, 101, 102, 102, 20) : 0 in      // --effect-seccomp-bpf
  let is_arena = argc >= 2 ? match_flag(a1, 97, 114, 101, 17) : 0 in     // --arena-evolution
  let min_abi = is_llmin == 1 ? (let m = w23_gs_test_all_d785eb_parse_uint(cli_argv_ptr(2)) in m > 0 ? m : 6) : 6 in

  is_dry == 1 ? (
    let _m = wr_h_0_0(b) + wr_h_0_1(b) + wr_h_0_2(b) in
    let _w = sys_write(1, b + 4096 + _m * 0, 53) in
    sys_exit(0 + _w * 0)
  ) :

  let abi = run_landlock_probe(b) in
  (abi < min_abi || abi >= 255) ? (
    let _e = wr_h_1_0(b) + wr_h_1_1(b) in
    let nlen = fmt_uint(b, 4138, abi > 0 ? abi : 0) in
    let _nl = buf_set_byte(b, 4138 + nlen, 10) in
    let _w = sys_write(2, b + 4096 + (_e + _nl) * 0, 42 + nlen + 1) in
    sys_exit(1 + _w * 0)
  ) :

  is_llmin == 1 ? (
    let _m = wr_h_2_0(b) + wr_h_2_1(b) + wr_h_2_2(b) in
    let nlen = fmt_uint(b, 4139, abi) in
    let _nl = buf_set_byte(b, 4139 + nlen, 41) + buf_set_byte(b, 4140 + nlen, 10) in
    let _w = sys_write(1, b + 4096 + (_m + _nl) * 0, 43 + nlen + 2) in
    sys_exit(0 + _w * 0)
  ) :

  is_self == 1 ? (
    let _p1 = wr_h_3_0(b) + wr_h_3_1(b) in
    let _p2 = wr_h_4_0(b) + wr_h_4_1(b) in
    let _p3 = wr_h_5_0(b) + wr_h_5_1(b) in
    let ok1 = file_exists(b + 5120 + _p1 * 0) in
    let ok2 = file_exists(b + 5200 + _p2 * 0) in
    let ok3 = file_exists(b + 5280 + _p3 * 0) in
    let all_ok = (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0 in
    all_ok == 1 ? (
      let _m = wr_h_6_0(b) + wr_h_6_1(b) in
      let nlen = fmt_uint(b, 4135, abi) in
      let _nl = buf_set_byte(b, 4135 + nlen, 10) in
      let _w = sys_write(1, b + 4096 + (_m + _nl) * 0, 39 + nlen + 1) in
      sys_exit(0 + _w * 0)
    ) : (
      let _m = wr_h_7_0(b) + wr_h_7_1(b) in
      let _w = sys_write(2, b + 4096 + _m * 0, 41) in
      sys_exit(1 + _w * 0)
    )
  ) :

  is_dedup == 1 ? (
    let _p = wr_h_8_0(b) + wr_h_8_1(b) in
    let _g = bslice_put_u32_le(b, 5200, 1702047021) + bslice_put_u32_le(b, 5204, 1949132396) + buf_set_byte(b, 5208, 101) + buf_set_byte(b, 5209, 115) + buf_set_byte(b, 5210, 116) + buf_set_byte(b, 5211, 0) in
    let rc = exec_child(b, b + 5120 + _p * 0, b + 5200 + _g * 0, 1, 0, 0) in
    rc == 0 ? (
      let _m = wr_h_9_0(b) + wr_h_9_1(b) in
      let _w = sys_write(1, b + 4096 + _m * 0, 38) in
      sys_exit(0 + _w * 0)
    ) : (
      let _m = wr_h_10_0(b) + wr_h_10_1(b) in
      let _w = sys_write(2, b + 4096 + _m * 0, 38) in
      sys_exit(rc + _w * 0)
    )
  ) :

  is_eff == 1 ? (
    let _p = wr_h_11_0(b) + wr_h_11_1(b) in
    let _g = bslice_put_u32_le(b, 5200, 1702047021) + bslice_put_u32_le(b, 5204, 1949132396) + buf_set_byte(b, 5208, 101) + buf_set_byte(b, 5209, 115) + buf_set_byte(b, 5210, 116) + buf_set_byte(b, 5211, 0) in
    let rc = exec_child(b, b + 5120 + _p * 0, b + 5200 + _g * 0, 1, 0, 0) in
    rc == 0 ? (
      let _m = wr_h_12_0(b) + wr_h_12_1(b) in
      let _w = sys_write(1, b + 4096 + _m * 0, 42) in
      sys_exit(0 + _w * 0)
    ) : (
      let _m = wr_h_13_0(b) + wr_h_13_1(b) in
      let _w = sys_write(2, b + 4096 + _m * 0, 42) in
      sys_exit(rc + _w * 0)
    )
  ) :

  is_arena == 1 ? (
    let _p = wr_h_14_0(b) + wr_h_14_1(b) in
    let _g = wr_h_15_0(b) + wr_h_15_1(b) in
    let rc = exec_child(b, b + 5120 + _p * 0, b + 5200 + _g * 0, 1, 0, 0) in
    rc == 0 ? (
      let _m = wr_h_16_0(b) + wr_h_16_1(b) in
      let _w = sys_write(1, b + 4096 + _m * 0, 39) in
      sys_exit(0 + _w * 0)
    ) : (
      let _m = wr_h_17_0(b) + wr_h_17_1(b) in
      let _w = sys_write(2, b + 4096 + _m * 0, 39) in
      sys_exit(rc + _w * 0)
    )
  ) :

  (
    let _p1 = wr_h_18_0(b) + wr_h_18_1(b) in
    let _p2 = wr_h_19_0(b) + wr_h_19_1(b) in
    let _p3 = wr_h_20_0(b) + wr_h_20_1(b) in
    let _g1 = wr_h_21_0(b) + wr_h_21_1(b) in
    let _g2 = bslice_put_u32_le(b, 5400, 1936338221) + buf_set_byte(b, 5404, 111) + buf_set_byte(b, 5405, 110) + buf_set_byte(b, 5406, 0) in
    let ok1 = file_exists(b + 5120 + _p1 * 0) in
    let ok2 = file_exists(b + 5200 + _p2 * 0) in
    let ok3 = file_exists(b + 5280 + _p3 * 0) in
    let rsc = (ok1 == 1 && ok2 == 1 && ok3 == 1) ? exec_child(b, b + 5120 + _p1 * 0, b + 5360 + _g1 * 0, 1, b + 5400 + _g2 * 0, 1) : 1 in
    rsc == 0 ? (
      let _m = wr_h_22_0(b) + wr_h_22_1(b) in
      let _w = sys_write(1, b + 4096 + _m * 0, 38) in
      sys_exit(0 + _w * 0)
    ) : (
      let _m = wr_h_23_0(b) + wr_h_23_1(b) in
      let _w = sys_write(2, b + 4096 + _m * 0, 31) in
      sys_exit(1 + _w * 0)
    )
  );

/// Allocates 16 KiB scratch buffer and invokes `run_main(b)`.
effect(fork, execve, wait4, openat, read, write, mmap, close, exit_group) fn main() -> int =
  let b = sys_mmap_rw(16384) in
  run_main(b);
