// Pure-GS zero-libc port of scripts/zero-libc-benchmarks/gs_bench_parity_gate.c
// Memory map (all wr64/rd64 slots strictly 8-byte aligned):
//   0..255     : scratch scalars (0=tmp1, 8=cnt, 16=pos, 24=len, 32=fd, 40=count, 48=rounds, 56=eq, 64=done, 72=src_off, 80=dst_off, 88=dotdot)
//   512..551   : argv[0..4] (8-byte aligned)
//   560..575   : envp[0]=NULL
//   576..591   : wait4 status
//   592..607   : pipe fds (int32[2] at 592, 596)
//   1024..1535 : dir path
//   1536..2047 : decl binary path
//   2048..2559 : merkle binary path
//   3072..3103 : digit rev scratch
//   3104..3135 : digit fwd scratch
//   4096..8191 : got raw output buffer
//   8192..12287: got compact JSON buffer
//   12288..16383: expected JSON buffer
//   24576..    : static strings & test args

effect(openat) fn fx_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_open_wo(p:int) -> int = sys_openat(0 - 100, p, 1, 0);
effect(read)   fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write)  fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close)  fn fx_close(fd:int) -> int = sys_close(fd);
effect(proc)   fn fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
effect(proc)   fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc)   fn fx_fork() -> int = sys_fork();
effect(proc)   fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(proc)   fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

fn rd64(b:int, off:int) -> int =
  let b0 = buf_byte(b, off) in
  let b1 = buf_byte(b, off + 1) in
  let b2 = buf_byte(b, off + 2) in
  let b3 = buf_byte(b, off + 3) in
  let b4 = buf_byte(b, off + 4) in
  let b5 = buf_byte(b, off + 5) in
  let b6 = buf_byte(b, off + 6) in
  let b7 = buf_byte(b, off + 7) in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24) | (b4 << 32) | (b5 << 40) | (b6 << 48) | (b7 << 56);

fn wr64(b:int, off:int, v:int) -> int =
  let s0 = buf_set_byte(b, off, v & 255) in
  let s1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let s2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let s3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let s4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let s5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let s6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let s7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7) != 999999999 ? b : b;

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

fn init_strings(b:int) -> int =
  let _s_pass_msg = buf_set_byte(b, 24576, 80) + buf_set_byte(b, 24577, 65) + buf_set_byte(b, 24578, 82) + buf_set_byte(b, 24579, 73) + buf_set_byte(b, 24580, 84) + buf_set_byte(b, 24581, 89) + buf_set_byte(b, 24582, 95) + buf_set_byte(b, 24583, 65) + buf_set_byte(b, 24584, 78) + buf_set_byte(b, 24585, 68) + buf_set_byte(b, 24586, 95) + buf_set_byte(b, 24587, 78) + buf_set_byte(b, 24588, 69) + buf_set_byte(b, 24589, 71) + buf_set_byte(b, 24590, 95) + buf_set_byte(b, 24591, 84) + buf_set_byte(b, 24592, 69) + buf_set_byte(b, 24593, 83) + buf_set_byte(b, 24594, 84) + buf_set_byte(b, 24595, 83) + buf_set_byte(b, 24596, 61) + buf_set_byte(b, 24597, 50) + buf_set_byte(b, 24598, 52) + buf_set_byte(b, 24599, 47) + buf_set_byte(b, 24600, 50) + buf_set_byte(b, 24601, 52) + buf_set_byte(b, 24602, 32) + buf_set_byte(b, 24603, 80) + buf_set_byte(b, 24604, 65) + buf_set_byte(b, 24605, 83) + buf_set_byte(b, 24606, 83) + buf_set_byte(b, 24607, 10) in
  let _s_fail_msg = buf_set_byte(b, 24608, 80) + buf_set_byte(b, 24609, 65) + buf_set_byte(b, 24610, 82) + buf_set_byte(b, 24611, 73) + buf_set_byte(b, 24612, 84) + buf_set_byte(b, 24613, 89) + buf_set_byte(b, 24614, 95) + buf_set_byte(b, 24615, 65) + buf_set_byte(b, 24616, 78) + buf_set_byte(b, 24617, 68) + buf_set_byte(b, 24618, 95) + buf_set_byte(b, 24619, 78) + buf_set_byte(b, 24620, 69) + buf_set_byte(b, 24621, 71) + buf_set_byte(b, 24622, 95) + buf_set_byte(b, 24623, 84) + buf_set_byte(b, 24624, 69) + buf_set_byte(b, 24625, 83) + buf_set_byte(b, 24626, 84) + buf_set_byte(b, 24627, 83) + buf_set_byte(b, 24628, 61) + buf_set_byte(b, 24629, 70) + buf_set_byte(b, 24630, 65) + buf_set_byte(b, 24631, 73) + buf_set_byte(b, 24632, 76) + buf_set_byte(b, 24633, 10) in
  let _s_err_dotdot = buf_set_byte(b, 24640, 69) + buf_set_byte(b, 24641, 82) + buf_set_byte(b, 24642, 82) + buf_set_byte(b, 24643, 95) + buf_set_byte(b, 24644, 68) + buf_set_byte(b, 24645, 79) + buf_set_byte(b, 24646, 84) + buf_set_byte(b, 24647, 68) + buf_set_byte(b, 24648, 79) + buf_set_byte(b, 24649, 84) + buf_set_byte(b, 24650, 95) + buf_set_byte(b, 24651, 68) + buf_set_byte(b, 24652, 73) + buf_set_byte(b, 24653, 82) + buf_set_byte(b, 24654, 10) in
  let _s_slash_decl = buf_set_byte(b, 24656, 47) + buf_set_byte(b, 24657, 103) + buf_set_byte(b, 24658, 115) + buf_set_byte(b, 24659, 95) + buf_set_byte(b, 24660, 98) + buf_set_byte(b, 24661, 101) + buf_set_byte(b, 24662, 110) + buf_set_byte(b, 24663, 99) + buf_set_byte(b, 24664, 104) + buf_set_byte(b, 24665, 95) + buf_set_byte(b, 24666, 100) + buf_set_byte(b, 24667, 101) + buf_set_byte(b, 24668, 99) + buf_set_byte(b, 24669, 108) + buf_set_byte(b, 24670, 95) + buf_set_byte(b, 24671, 105) + buf_set_byte(b, 24672, 109) + buf_set_byte(b, 24673, 112) + buf_set_byte(b, 24674, 97) + buf_set_byte(b, 24675, 99) + buf_set_byte(b, 24676, 116) + buf_set_byte(b, 24677, 46) + buf_set_byte(b, 24678, 101) + buf_set_byte(b, 24679, 108) + buf_set_byte(b, 24680, 102) + buf_set_byte(b, 24681, 0) in
  let _s_slash_mk = buf_set_byte(b, 24688, 47) + buf_set_byte(b, 24689, 103) + buf_set_byte(b, 24690, 115) + buf_set_byte(b, 24691, 95) + buf_set_byte(b, 24692, 98) + buf_set_byte(b, 24693, 101) + buf_set_byte(b, 24694, 110) + buf_set_byte(b, 24695, 99) + buf_set_byte(b, 24696, 104) + buf_set_byte(b, 24697, 95) + buf_set_byte(b, 24698, 109) + buf_set_byte(b, 24699, 101) + buf_set_byte(b, 24700, 114) + buf_set_byte(b, 24701, 107) + buf_set_byte(b, 24702, 108) + buf_set_byte(b, 24703, 101) + buf_set_byte(b, 24704, 95) + buf_set_byte(b, 24705, 112) + buf_set_byte(b, 24706, 111) + buf_set_byte(b, 24707, 108) + buf_set_byte(b, 24708, 105) + buf_set_byte(b, 24709, 99) + buf_set_byte(b, 24710, 121) + buf_set_byte(b, 24711, 46) + buf_set_byte(b, 24712, 101) + buf_set_byte(b, 24713, 108) + buf_set_byte(b, 24714, 102) + buf_set_byte(b, 24715, 0) in
  let _s_devnull = buf_set_byte(b, 24720, 47) + buf_set_byte(b, 24721, 100) + buf_set_byte(b, 24722, 101) + buf_set_byte(b, 24723, 118) + buf_set_byte(b, 24724, 47) + buf_set_byte(b, 24725, 110) + buf_set_byte(b, 24726, 117) + buf_set_byte(b, 24727, 108) + buf_set_byte(b, 24728, 108) + buf_set_byte(b, 24729, 0) in
  let _s_decl_p1 = buf_set_byte(b, 24736, 123) + buf_set_byte(b, 24737, 34) + buf_set_byte(b, 24738, 115) + buf_set_byte(b, 24739, 99) + buf_set_byte(b, 24740, 104) + buf_set_byte(b, 24741, 101) + buf_set_byte(b, 24742, 109) + buf_set_byte(b, 24743, 97) + buf_set_byte(b, 24744, 34) + buf_set_byte(b, 24745, 58) + buf_set_byte(b, 24746, 34) + buf_set_byte(b, 24747, 103) + buf_set_byte(b, 24748, 115) + buf_set_byte(b, 24749, 45) + buf_set_byte(b, 24750, 99) + buf_set_byte(b, 24751, 111) + buf_set_byte(b, 24752, 100) + buf_set_byte(b, 24753, 101) + buf_set_byte(b, 24754, 47) + buf_set_byte(b, 24755, 100) + buf_set_byte(b, 24756, 101) + buf_set_byte(b, 24757, 99) + buf_set_byte(b, 24758, 108) + buf_set_byte(b, 24759, 97) + buf_set_byte(b, 24760, 114) + buf_set_byte(b, 24761, 97) + buf_set_byte(b, 24762, 116) + buf_set_byte(b, 24763, 105) + buf_set_byte(b, 24764, 111) + buf_set_byte(b, 24765, 110) + buf_set_byte(b, 24766, 45) + buf_set_byte(b, 24767, 99) + buf_set_byte(b, 24768, 111) + buf_set_byte(b, 24769, 110) + buf_set_byte(b, 24770, 116) + buf_set_byte(b, 24771, 101) + buf_set_byte(b, 24772, 120) + buf_set_byte(b, 24773, 116) + buf_set_byte(b, 24774, 45) + buf_set_byte(b, 24775, 98) + buf_set_byte(b, 24776, 101) + buf_set_byte(b, 24777, 110) + buf_set_byte(b, 24778, 99) + buf_set_byte(b, 24779, 104) + buf_set_byte(b, 24780, 109) + buf_set_byte(b, 24781, 97) + buf_set_byte(b, 24782, 114) + buf_set_byte(b, 24783, 107) + buf_set_byte(b, 24784, 45) + buf_set_byte(b, 24785, 118) + buf_set_byte(b, 24786, 49) + buf_set_byte(b, 24787, 34) + buf_set_byte(b, 24788, 44) + buf_set_byte(b, 24789, 34) + buf_set_byte(b, 24790, 102) + buf_set_byte(b, 24791, 105) + buf_set_byte(b, 24792, 120) + buf_set_byte(b, 24793, 116) + buf_set_byte(b, 24794, 117) + buf_set_byte(b, 24795, 114) + buf_set_byte(b, 24796, 101) + buf_set_byte(b, 24797, 70) + buf_set_byte(b, 24798, 105) + buf_set_byte(b, 24799, 108) + buf_set_byte(b, 24800, 101) + buf_set_byte(b, 24801, 115) + buf_set_byte(b, 24802, 34) + buf_set_byte(b, 24803, 58) + buf_set_byte(b, 24804, 51) + buf_set_byte(b, 24805, 44) + buf_set_byte(b, 24806, 34) + buf_set_byte(b, 24807, 117) + buf_set_byte(b, 24808, 110) + buf_set_byte(b, 24809, 114) + buf_set_byte(b, 24810, 101) + buf_set_byte(b, 24811, 108) + buf_set_byte(b, 24812, 97) + buf_set_byte(b, 24813, 116) + buf_set_byte(b, 24814, 101) + buf_set_byte(b, 24815, 100) + buf_set_byte(b, 24816, 70) + buf_set_byte(b, 24817, 117) + buf_set_byte(b, 24818, 110) + buf_set_byte(b, 24819, 99) + buf_set_byte(b, 24820, 116) + buf_set_byte(b, 24821, 105) + buf_set_byte(b, 24822, 111) + buf_set_byte(b, 24823, 110) + buf_set_byte(b, 24824, 115) + buf_set_byte(b, 24825, 34) + buf_set_byte(b, 24826, 58) in
  let _s_decl_p2 = buf_set_byte(b, 24832, 44) + buf_set_byte(b, 24833, 34) + buf_set_byte(b, 24834, 102) + buf_set_byte(b, 24835, 117) + buf_set_byte(b, 24836, 110) + buf_set_byte(b, 24837, 99) + buf_set_byte(b, 24838, 116) + buf_set_byte(b, 24839, 105) + buf_set_byte(b, 24840, 111) + buf_set_byte(b, 24841, 110) + buf_set_byte(b, 24842, 115) + buf_set_byte(b, 24843, 73) + buf_set_byte(b, 24844, 110) + buf_set_byte(b, 24845, 86) + buf_set_byte(b, 24846, 101) + buf_set_byte(b, 24847, 114) + buf_set_byte(b, 24848, 105) + buf_set_byte(b, 24849, 102) + buf_set_byte(b, 24850, 105) + buf_set_byte(b, 24851, 99) + buf_set_byte(b, 24852, 97) + buf_set_byte(b, 24853, 116) + buf_set_byte(b, 24854, 105) + buf_set_byte(b, 24855, 111) + buf_set_byte(b, 24856, 110) + buf_set_byte(b, 24857, 70) + buf_set_byte(b, 24858, 105) + buf_set_byte(b, 24859, 108) + buf_set_byte(b, 24860, 101) + buf_set_byte(b, 24861, 115) + buf_set_byte(b, 24862, 34) + buf_set_byte(b, 24863, 58) in
  let _s_decl_p3 = buf_set_byte(b, 24864, 44) + buf_set_byte(b, 24865, 34) + buf_set_byte(b, 24866, 102) + buf_set_byte(b, 24867, 111) + buf_set_byte(b, 24868, 99) + buf_set_byte(b, 24869, 117) + buf_set_byte(b, 24870, 115) + buf_set_byte(b, 24871, 101) + buf_set_byte(b, 24872, 100) + buf_set_byte(b, 24873, 70) + buf_set_byte(b, 24874, 117) + buf_set_byte(b, 24875, 110) + buf_set_byte(b, 24876, 99) + buf_set_byte(b, 24877, 116) + buf_set_byte(b, 24878, 105) + buf_set_byte(b, 24879, 111) + buf_set_byte(b, 24880, 110) + buf_set_byte(b, 24881, 67) + buf_set_byte(b, 24882, 97) + buf_set_byte(b, 24883, 110) + buf_set_byte(b, 24884, 100) + buf_set_byte(b, 24885, 105) + buf_set_byte(b, 24886, 100) + buf_set_byte(b, 24887, 97) + buf_set_byte(b, 24888, 116) + buf_set_byte(b, 24889, 101) + buf_set_byte(b, 24890, 115) + buf_set_byte(b, 24891, 34) + buf_set_byte(b, 24892, 58) + buf_set_byte(b, 24893, 51) + buf_set_byte(b, 24894, 44) + buf_set_byte(b, 24895, 34) + buf_set_byte(b, 24896, 99) + buf_set_byte(b, 24897, 111) + buf_set_byte(b, 24898, 110) + buf_set_byte(b, 24899, 116) + buf_set_byte(b, 24900, 101) + buf_set_byte(b, 24901, 120) + buf_set_byte(b, 24902, 116) + buf_set_byte(b, 24903, 67) + buf_set_byte(b, 24904, 111) + buf_set_byte(b, 24905, 117) + buf_set_byte(b, 24906, 110) + buf_set_byte(b, 24907, 116) + buf_set_byte(b, 24908, 82) + buf_set_byte(b, 24909, 97) + buf_set_byte(b, 24910, 116) + buf_set_byte(b, 24911, 105) + buf_set_byte(b, 24912, 111) + buf_set_byte(b, 24913, 34) + buf_set_byte(b, 24914, 58) in
  let _s_decl_p4 = buf_set_byte(b, 24928, 44) + buf_set_byte(b, 24929, 34) + buf_set_byte(b, 24930, 97) + buf_set_byte(b, 24931, 102) + buf_set_byte(b, 24932, 102) + buf_set_byte(b, 24933, 101) + buf_set_byte(b, 24934, 99) + buf_set_byte(b, 24935, 116) + buf_set_byte(b, 24936, 101) + buf_set_byte(b, 24937, 100) + buf_set_byte(b, 24938, 70) + buf_set_byte(b, 24939, 117) + buf_set_byte(b, 24940, 110) + buf_set_byte(b, 24941, 99) + buf_set_byte(b, 24942, 116) + buf_set_byte(b, 24943, 105) + buf_set_byte(b, 24944, 111) + buf_set_byte(b, 24945, 110) + buf_set_byte(b, 24946, 115) + buf_set_byte(b, 24947, 34) + buf_set_byte(b, 24948, 58) + buf_set_byte(b, 24949, 91) + buf_set_byte(b, 24950, 34) + buf_set_byte(b, 24951, 98) + buf_set_byte(b, 24952, 97) + buf_set_byte(b, 24953, 115) + buf_set_byte(b, 24954, 101) + buf_set_byte(b, 24955, 34) + buf_set_byte(b, 24956, 44) + buf_set_byte(b, 24957, 34) + buf_set_byte(b, 24958, 109) + buf_set_byte(b, 24959, 105) + buf_set_byte(b, 24960, 100) + buf_set_byte(b, 24961, 100) + buf_set_byte(b, 24962, 108) + buf_set_byte(b, 24963, 101) + buf_set_byte(b, 24964, 34) + buf_set_byte(b, 24965, 44) + buf_set_byte(b, 24966, 34) + buf_set_byte(b, 24967, 116) + buf_set_byte(b, 24968, 111) + buf_set_byte(b, 24969, 112) + buf_set_byte(b, 24970, 34) + buf_set_byte(b, 24971, 93) + buf_set_byte(b, 24972, 44) + buf_set_byte(b, 24973, 34) + buf_set_byte(b, 24974, 118) + buf_set_byte(b, 24975, 101) + buf_set_byte(b, 24976, 114) + buf_set_byte(b, 24977, 105) + buf_set_byte(b, 24978, 102) + buf_set_byte(b, 24979, 105) + buf_set_byte(b, 24980, 99) + buf_set_byte(b, 24981, 97) + buf_set_byte(b, 24982, 116) + buf_set_byte(b, 24983, 105) + buf_set_byte(b, 24984, 111) + buf_set_byte(b, 24985, 110) + buf_set_byte(b, 24986, 70) + buf_set_byte(b, 24987, 105) + buf_set_byte(b, 24988, 108) + buf_set_byte(b, 24989, 101) + buf_set_byte(b, 24990, 115) + buf_set_byte(b, 24991, 34) + buf_set_byte(b, 24992, 58) + buf_set_byte(b, 24993, 91) + buf_set_byte(b, 24994, 34) + buf_set_byte(b, 24995, 98) + buf_set_byte(b, 24996, 97) + buf_set_byte(b, 24997, 115) + buf_set_byte(b, 24998, 101) + buf_set_byte(b, 24999, 46) + buf_set_byte(b, 25000, 116) + buf_set_byte(b, 25001, 115) + buf_set_byte(b, 25002, 34) + buf_set_byte(b, 25003, 44) + buf_set_byte(b, 25004, 34) + buf_set_byte(b, 25005, 109) + buf_set_byte(b, 25006, 105) + buf_set_byte(b, 25007, 100) + buf_set_byte(b, 25008, 100) + buf_set_byte(b, 25009, 108) + buf_set_byte(b, 25010, 101) + buf_set_byte(b, 25011, 46) + buf_set_byte(b, 25012, 116) + buf_set_byte(b, 25013, 115) + buf_set_byte(b, 25014, 34) + buf_set_byte(b, 25015, 44) + buf_set_byte(b, 25016, 34) + buf_set_byte(b, 25017, 116) + buf_set_byte(b, 25018, 111) + buf_set_byte(b, 25019, 112) + buf_set_byte(b, 25020, 46) + buf_set_byte(b, 25021, 116) + buf_set_byte(b, 25022, 115) + buf_set_byte(b, 25023, 34) + buf_set_byte(b, 25024, 93) + buf_set_byte(b, 25025, 125) in
  let _s_mk_p1 = buf_set_byte(b, 25040, 123) + buf_set_byte(b, 25041, 34) + buf_set_byte(b, 25042, 115) + buf_set_byte(b, 25043, 99) + buf_set_byte(b, 25044, 104) + buf_set_byte(b, 25045, 101) + buf_set_byte(b, 25046, 109) + buf_set_byte(b, 25047, 97) + buf_set_byte(b, 25048, 34) + buf_set_byte(b, 25049, 58) + buf_set_byte(b, 25050, 34) + buf_set_byte(b, 25051, 103) + buf_set_byte(b, 25052, 115) + buf_set_byte(b, 25053, 45) + buf_set_byte(b, 25054, 99) + buf_set_byte(b, 25055, 111) + buf_set_byte(b, 25056, 100) + buf_set_byte(b, 25057, 101) + buf_set_byte(b, 25058, 47) + buf_set_byte(b, 25059, 109) + buf_set_byte(b, 25060, 101) + buf_set_byte(b, 25061, 114) + buf_set_byte(b, 25062, 107) + buf_set_byte(b, 25063, 108) + buf_set_byte(b, 25064, 101) + buf_set_byte(b, 25065, 45) + buf_set_byte(b, 25066, 98) + buf_set_byte(b, 25067, 101) + buf_set_byte(b, 25068, 110) + buf_set_byte(b, 25069, 99) + buf_set_byte(b, 25070, 104) + buf_set_byte(b, 25071, 109) + buf_set_byte(b, 25072, 97) + buf_set_byte(b, 25073, 114) + buf_set_byte(b, 25074, 107) + buf_set_byte(b, 25075, 45) + buf_set_byte(b, 25076, 112) + buf_set_byte(b, 25077, 111) + buf_set_byte(b, 25078, 108) + buf_set_byte(b, 25079, 105) + buf_set_byte(b, 25080, 99) + buf_set_byte(b, 25081, 121) + buf_set_byte(b, 25082, 45) + buf_set_byte(b, 25083, 118) + buf_set_byte(b, 25084, 49) + buf_set_byte(b, 25085, 34) + buf_set_byte(b, 25086, 44) + buf_set_byte(b, 25087, 34) + buf_set_byte(b, 25088, 99) + buf_set_byte(b, 25089, 111) + buf_set_byte(b, 25090, 117) + buf_set_byte(b, 25091, 110) + buf_set_byte(b, 25092, 116) + buf_set_byte(b, 25093, 34) + buf_set_byte(b, 25094, 58) in
  let _s_mk_p2 = buf_set_byte(b, 25104, 44) + buf_set_byte(b, 25105, 34) + buf_set_byte(b, 25106, 114) + buf_set_byte(b, 25107, 111) + buf_set_byte(b, 25108, 117) + buf_set_byte(b, 25109, 110) + buf_set_byte(b, 25110, 100) + buf_set_byte(b, 25111, 115) + buf_set_byte(b, 25112, 34) + buf_set_byte(b, 25113, 58) in
  let _s_mk_p3 = buf_set_byte(b, 25120, 44) + buf_set_byte(b, 25121, 34) + buf_set_byte(b, 25122, 117) + buf_set_byte(b, 25123, 112) + buf_set_byte(b, 25124, 100) + buf_set_byte(b, 25125, 97) + buf_set_byte(b, 25126, 116) + buf_set_byte(b, 25127, 101) + buf_set_byte(b, 25128, 73) + buf_set_byte(b, 25129, 110) + buf_set_byte(b, 25130, 100) + buf_set_byte(b, 25131, 105) + buf_set_byte(b, 25132, 99) + buf_set_byte(b, 25133, 101) + buf_set_byte(b, 25134, 115) + buf_set_byte(b, 25135, 34) + buf_set_byte(b, 25136, 58) + buf_set_byte(b, 25137, 91) in
  let _s_mk_p4 = buf_set_byte(b, 25152, 93) + buf_set_byte(b, 25153, 44) + buf_set_byte(b, 25154, 34) + buf_set_byte(b, 25155, 112) + buf_set_byte(b, 25156, 97) + buf_set_byte(b, 25157, 114) + buf_set_byte(b, 25158, 105) + buf_set_byte(b, 25159, 116) + buf_set_byte(b, 25160, 121) + buf_set_byte(b, 25161, 34) + buf_set_byte(b, 25162, 58) + buf_set_byte(b, 25163, 116) + buf_set_byte(b, 25164, 114) + buf_set_byte(b, 25165, 117) + buf_set_byte(b, 25166, 101) + buf_set_byte(b, 25167, 125) in
  let _s_comma = buf_set_byte(b, 25168, 44) in
  let _s_s_1 = buf_set_byte(b, 25184, 49) + buf_set_byte(b, 25185, 0) in
  let _s_s_7 = buf_set_byte(b, 25200, 55) + buf_set_byte(b, 25201, 0) in
  let _s_s_1000 = buf_set_byte(b, 25216, 49) + buf_set_byte(b, 25217, 48) + buf_set_byte(b, 25218, 48) + buf_set_byte(b, 25219, 48) + buf_set_byte(b, 25220, 0) in
  let _s_s_50000 = buf_set_byte(b, 25232, 53) + buf_set_byte(b, 25233, 48) + buf_set_byte(b, 25234, 48) + buf_set_byte(b, 25235, 48) + buf_set_byte(b, 25236, 48) + buf_set_byte(b, 25237, 0) in
  let _s_s_0 = buf_set_byte(b, 25248, 48) + buf_set_byte(b, 25249, 0) in
  let _s_s_m5 = buf_set_byte(b, 25264, 45) + buf_set_byte(b, 25265, 53) + buf_set_byte(b, 25266, 0) in
  let _s_s_abc = buf_set_byte(b, 25280, 97) + buf_set_byte(b, 25281, 98) + buf_set_byte(b, 25282, 99) + buf_set_byte(b, 25283, 0) in
  let _s_s_12x = buf_set_byte(b, 25296, 49) + buf_set_byte(b, 25297, 50) + buf_set_byte(b, 25298, 120) + buf_set_byte(b, 25299, 0) in
  let _s_s_empty = buf_set_byte(b, 25312, 0) in
  let _s_s_100000001 = buf_set_byte(b, 25328, 49) + buf_set_byte(b, 25329, 48) + buf_set_byte(b, 25330, 48) + buf_set_byte(b, 25331, 48) + buf_set_byte(b, 25332, 48) + buf_set_byte(b, 25333, 48) + buf_set_byte(b, 25334, 48) + buf_set_byte(b, 25335, 48) + buf_set_byte(b, 25336, 49) + buf_set_byte(b, 25337, 0) in
  let _s_s_10 = buf_set_byte(b, 25344, 49) + buf_set_byte(b, 25345, 48) + buf_set_byte(b, 25346, 0) in
  let _s_s_20 = buf_set_byte(b, 25360, 50) + buf_set_byte(b, 25361, 48) + buf_set_byte(b, 25362, 0) in
  let _s_s_100 = buf_set_byte(b, 25376, 49) + buf_set_byte(b, 25377, 48) + buf_set_byte(b, 25378, 48) + buf_set_byte(b, 25379, 0) in
  let _s_s_5 = buf_set_byte(b, 25392, 53) + buf_set_byte(b, 25393, 0) in
  let _s_s_1000000 = buf_set_byte(b, 25408, 49) + buf_set_byte(b, 25409, 48) + buf_set_byte(b, 25410, 48) + buf_set_byte(b, 25411, 48) + buf_set_byte(b, 25412, 48) + buf_set_byte(b, 25413, 48) + buf_set_byte(b, 25414, 48) + buf_set_byte(b, 25415, 0) in
  let _s_s_12 = buf_set_byte(b, 25424, 49) + buf_set_byte(b, 25425, 50) + buf_set_byte(b, 25426, 0) in
  let _s_s_m1 = buf_set_byte(b, 25440, 45) + buf_set_byte(b, 25441, 49) + buf_set_byte(b, 25442, 0) in
  let _s_s_x = buf_set_byte(b, 25456, 120) + buf_set_byte(b, 25457, 0) in
  let _s_s_1025 = buf_set_byte(b, 25472, 49) + buf_set_byte(b, 25473, 48) + buf_set_byte(b, 25474, 50) + buf_set_byte(b, 25475, 53) + buf_set_byte(b, 25476, 0) in
  let _s_s_1000000001 = buf_set_byte(b, 25488, 49) + buf_set_byte(b, 25489, 48) + buf_set_byte(b, 25490, 48) + buf_set_byte(b, 25491, 48) + buf_set_byte(b, 25492, 48) + buf_set_byte(b, 25493, 48) + buf_set_byte(b, 25494, 48) + buf_set_byte(b, 25495, 48) + buf_set_byte(b, 25496, 48) + buf_set_byte(b, 25497, 49) + buf_set_byte(b, 25498, 0) in
  let _s_s_2 = buf_set_byte(b, 25504, 50) + buf_set_byte(b, 25505, 0) in
  let _s_s_3 = buf_set_byte(b, 25520, 51) + buf_set_byte(b, 25521, 0) in
  (_s_pass_msg + _s_fail_msg + _s_err_dotdot + _s_slash_decl + _s_slash_mk + _s_devnull + _s_decl_p1 + _s_decl_p2 + _s_decl_p3 + _s_decl_p4 + _s_mk_p1 + _s_mk_p2 + _s_mk_p3 + _s_mk_p4 + _s_comma + _s_s_1 + _s_s_7 + _s_s_1000 + _s_s_50000 + _s_s_0 + _s_s_m5 + _s_s_abc + _s_s_12x + _s_s_empty + _s_s_100000001 + _s_s_10 + _s_s_20 + _s_s_100 + _s_s_5 + _s_s_1000000 + _s_s_12 + _s_s_m1 + _s_s_x + _s_s_1025 + _s_s_1000000001 + _s_s_2 + _s_s_3) != 999999999 ? b : b;

fn step_copy_dir(b:int, i:int) -> int =
  let done = rd64(b, 64) in
  done != 0 ? b : (
    let c = cli_argv_byte(1, i) in
    c == 0 ? (let _u = buf_set_byte(b, 1024 + i, 0) + wr64(b, 24, i) + wr64(b, 64, 1) in _u != 999999999 ? b : b)
           : (let _u = buf_set_byte(b, 1024 + i, c) in _u != 999999999 ? b : b)
  );

fn step_check_dotdot(b:int, i:int) -> int =
  let dlen = rd64(b, 24) in
  i + 1 >= dlen ? b : (
    let c0 = buf_byte(b, 1024 + i) in
    let c1 = buf_byte(b, 1024 + i + 1) in
    let prev_ok = (i == 0 || buf_byte(b, 1024 + i - 1) == 47) ? 1 : 0 in
    let next_ok = (i + 2 >= dlen || buf_byte(b, 1024 + i + 2) == 47) ? 1 : 0 in
    let hit = (c0 == 46 && c1 == 46 && prev_ok == 1 && next_ok == 1) ? 1 : 0 in
    hit == 1 ? (let _u = wr64(b, 88, 1) in _u != 999999999 ? b : b) : b
  );

fn step_copy_buf(b:int, i:int) -> int =
  let done = rd64(b, 64) in
  done != 0 ? b : (
    let src = rd64(b, 72) in
    let dst = rd64(b, 80) in
    let pos = rd64(b, 16) in
    let c = buf_byte(b, src + i) in
    c == 0 ? (let _u = buf_set_byte(b, dst + pos, 0) + wr64(b, 64, 1) in _u != 999999999 ? b : b)
           : (let _u = buf_set_byte(b, dst + pos, c) + wr64(b, 16, pos + 1) in _u != 999999999 ? b : b)
  );

fn join_bin(b:int, dst_off:int, name_off:int) -> int =
  let z0 = wr64(b, 16, 0) + wr64(b, 64, 0) + wr64(b, 72, 1024) + wr64(b, 80, dst_off) in
  let z1 = z0 != 999999999 ? iterate(step_copy_buf, 400, b) : 0 in
  let z2 = z1 != 999999999 ? (wr64(b, 64, 0) + wr64(b, 72, name_off)) : 0 in
  let z3 = z2 != 999999999 ? iterate(step_copy_buf, 64, b) : 0 in
  z3 != 999999999 ? b : b;

fn step_app_lit(b:int, i:int) -> int =
  let src = rd64(b, 72) in
  let pos = rd64(b, 16) in
  let _u = buf_set_byte(b, 12288 + pos + i, buf_byte(b, src + i)) in
  _u != 999999999 ? b : b;

fn app_lit(b:int, src_off:int, ln:int) -> int =
  let z0 = wr64(b, 72, src_off) in
  let z1 = z0 != 999999999 ? iterate(step_app_lit, ln, b) : 0 in
  let pos = z1 != 999999999 ? rd64(b, 16) : 0 in
  let z2 = z1 != 999999999 ? wr64(b, 16, pos + ln) : 0 in
  z2 != 999999999 ? b : b;

fn step_u64_fmt(b:int, i:int) -> int =
  let v = rd64(b, 0) in
  v == 0 ? b : (
    let cnt = rd64(b, 8) in
    let q = v / 10 in
    let d = v - q * 10 in
    let _s = buf_set_byte(b, 3072 + cnt, 48 + d) + wr64(b, 8, cnt + 1) + wr64(b, 0, q) in
    _s != 999999999 ? b : b
  );

fn step_u64_rev_exp(b:int, i:int) -> int =
  let cnt = rd64(b, 8) in
  let pos = rd64(b, 16) in
  i >= cnt ? b : (
    let _s = buf_set_byte(b, 12288 + pos + i, buf_byte(b, 3072 + cnt - 1 - i)) in
    _s != 999999999 ? b : b
  );

fn app_u64(b:int, v:int) -> int =
  v == 0 ? (
    let pos = rd64(b, 16) in
    let z = buf_set_byte(b, 12288 + pos, 48) + wr64(b, 16, pos + 1) in
    z != 999999999 ? b : b
  ) : (
    let z0 = wr64(b, 0, v) + wr64(b, 8, 0) in
    let z1 = z0 != 999999999 ? iterate(step_u64_fmt, 24, b) : 0 in
    let cnt = z1 != 999999999 ? rd64(b, 8) : 0 in
    let z2 = z1 != 999999999 ? iterate(step_u64_rev_exp, cnt, b) : 0 in
    let pos = z2 != 999999999 ? rd64(b, 16) : 0 in
    let z3 = z2 != 999999999 ? wr64(b, 16, pos + cnt) : 0 in
    z3 != 999999999 ? b : b
  );

fn build_decl_exp(b:int, count:int) -> int =
  let z0 = wr64(b, 16, 0) in
  let z1 = z0 != 999999999 ? app_lit(b, 24736, 91) : 0 in
  let z2 = z1 != 999999999 ? app_u64(b, 3 * count) : 0 in
  let z3 = z2 != 999999999 ? app_lit(b, 24832, 32) : 0 in
  let z4 = z3 != 999999999 ? app_u64(b, 3 * (count + 1)) : 0 in
  let z5 = z4 != 999999999 ? app_lit(b, 24864, 51) : 0 in
  let z6 = z5 != 999999999 ? app_u64(b, count + 1) : 0 in
  let z7 = z6 != 999999999 ? app_lit(b, 24928, 98) : 0 in
  let pos = z7 != 999999999 ? rd64(b, 16) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, 12288 + pos, 0) : 0 in
  z8 != 999999999 ? pos : 0;

fn step_mk_idx(b:int, i:int) -> int =
  let count = rd64(b, 40) in
  let rounds = rd64(b, 48) in
  let z0 = i > 0 ? app_lit(b, 25168, 1) : b in
  let idx = (count * (i + 1)) / (rounds + 1) in
  let z1 = z0 != 999999999 ? app_u64(b, idx) : 0 in
  z1 != 999999999 ? b : b;

fn build_mk_exp(b:int, count:int, rounds:int) -> int =
  let z0 = wr64(b, 16, 0) + wr64(b, 40, count) + wr64(b, 48, rounds) in
  let z1 = z0 != 999999999 ? app_lit(b, 25040, 55) : 0 in
  let z2 = z1 != 999999999 ? app_u64(b, count) : 0 in
  let z3 = z2 != 999999999 ? app_lit(b, 25104, 10) : 0 in
  let z4 = z3 != 999999999 ? app_u64(b, rounds) : 0 in
  let z5 = z4 != 999999999 ? app_lit(b, 25120, 18) : 0 in
  let z6 = z5 != 999999999 ? iterate(step_mk_idx, rounds, b) : 0 in
  let z7 = z6 != 999999999 ? app_lit(b, 25152, 16) : 0 in
  let pos = z7 != 999999999 ? rd64(b, 16) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, 12288 + pos, 0) : 0 in
  z8 != 999999999 ? pos : 0;

effect(read)
fn step_read_child(b:int, i:int) -> int =
  let done = rd64(b, 64) in
  done != 0 ? b : (
    let fd = rd64(b, 32) in
    let got = rd64(b, 24) in
    let rem = 4095 - got in
    rem <= 0 ? (let _u = wr64(b, 64, 1) in _u != 999999999 ? b : b) : (
      let r = fx_read(fd, b + 4096 + got, rem) in
      r <= 0 ? (let _u = wr64(b, 64, 1) in _u != 999999999 ? b : b)
             : (let _u = wr64(b, 24, got + r) in _u != 999999999 ? b : b)
    )
  );

fn step_compact(b:int, i:int) -> int =
  let c = buf_byte(b, 4096 + i) in
  let ws = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0 in
  ws == 1 ? b : (
    let pos = rd64(b, 16) in
    let _u = buf_set_byte(b, 8192 + pos, c) + wr64(b, 16, pos + 1) in
    _u != 999999999 ? b : b
  );

fn step_eq(b:int, i:int) -> int =
  let eq = rd64(b, 56) in
  eq == 0 ? b : (
    buf_byte(b, 8192 + i) == buf_byte(b, 12288 + i) ? b : (let _u = wr64(b, 56, 0) in _u != 999999999 ? b : b)
  );

fn got_eq_exp(b:int, exp_len:int) -> int =
  let gl = rd64(b, 24) in
  let z0 = wr64(b, 16, 0) in
  let z1 = z0 != 999999999 ? iterate(step_compact, gl, b) : 0 in
  let cl = z1 != 999999999 ? rd64(b, 16) : -1 in
  cl != exp_len ? 0 : (
    let z2 = wr64(b, 56, 1) in
    let z3 = z2 != 999999999 ? iterate(step_eq, exp_len, b) : 0 in
    z3 != 999999999 ? rd64(b, 56) : 0
  );

effect(openat, read, close, proc, exit_group)
fn run_bin(b:int, bin_off:int, a1_off:int, a2_off:int, a3_off:int) -> int =
  let pr = fx_open_ro_nf(b + bin_off) in
  pr < 0 ? (0 - 1) : (
    let pc = fx_close(pr) in
    let pp = pc == 0 ? fx_pipe2(b + 592, 0) : (0 - 1) in
    pp != 0 ? (0 - 2) : (
      let out0 = rd32(b, 592) in
      let out1 = rd32(b, 596) in
      let za = wr64(b, 512, b + bin_off)
             + wr64(b, 520, a1_off == 0 ? 0 : b + a1_off)
             + wr64(b, 528, a2_off == 0 ? 0 : b + a2_off)
             + wr64(b, 536, a3_off == 0 ? 0 : b + a3_off)
             + wr64(b, 544, 0)
             + wr64(b, 560, 0)
             + wr64(b, 576, 0) in
      let pid = za != 999999999 ? fx_fork() : (0 - 1) in
      pid < 0 ? (let _c = fx_close(out0) + fx_close(out1) in _c != 999999999 ? (0 - 3) : (0 - 3)) : (
        pid == 0 ? (
          let c0 = fx_close(out0) in
          let c1 = c0 != 999999999 ? fx_dup2(out1, 1) : 0 in
          let c2 = c1 != 999999999 ? fx_close(out1) : 0 in
          let dn = c2 != 999999999 ? fx_open_wo(b + 24720) : (0 - 1) in
          let c3 = dn >= 0 ? (let _d = fx_dup2(dn, 2) in _d != 999999999 ? fx_close(dn) : 0) : 0 in
          let ex = c3 != 999999999 ? fx_execve(b + bin_off, b + 512, b + 560) : 0 in
          ex != 999999999 ? fx_exit(124) : 124
        ) : (
          let pc1 = fx_close(out1) in
          let z1 = pc1 != 999999999 ? (wr64(b, 32, out0) + wr64(b, 24, 0) + wr64(b, 64, 0)) : 0 in
          let z2 = z1 != 999999999 ? iterate(step_read_child, 64, b) : 0 in
          let pc2 = z2 != 999999999 ? fx_close(out0) : 0 in
          let wr = pc2 != 999999999 ? fx_wait4(pid, b + 576) : (0 - 1) in
          let st = wr == pid ? rd32(b, 576) : 255 in
          let sig = st & 127 in
          sig != 0 ? (128 + sig) : ((st >> 8) & 255)
        )
      )
    )
  );

effect(openat, read, close, proc, exit_group)
fn test_decl_pos(b:int, a1_off:int, count:int) -> int =
  let rc = run_bin(b, 1536, a1_off, 0, 0) in
  let el = build_decl_exp(b, count) in
  (rc == 0 && got_eq_exp(b, el) == 1) ? 1 : 0;

effect(openat, read, close, proc, exit_group)
fn test_decl_neg(b:int, a1_off:int, a2_off:int) -> int =
  run_bin(b, 1536, a1_off, a2_off, 0) == 2 ? 1 : 0;

effect(openat, read, close, proc, exit_group)
fn test_mk_pos(b:int, a1_off:int, a2_off:int, count:int, rounds:int) -> int =
  let rc = run_bin(b, 2048, a1_off, a2_off, 0) in
  let el = build_mk_exp(b, count, rounds) in
  (rc == 0 && got_eq_exp(b, el) == 1) ? 1 : 0;

effect(openat, read, close, proc, exit_group)
fn test_mk_neg(b:int, a1_off:int, a2_off:int, a3_off:int) -> int =
  run_bin(b, 2048, a1_off, a2_off, a3_off) == 2 ? 1 : 0;

effect(openat, read, write, close, proc, exit_group)
fn run_suite(b:int) -> int =
  let j1 = join_bin(b, 1536, 24656) in
  let j2 = j1 != 999999999 ? join_bin(b, 2048, 24688) : 0 in
  let p = j2 != 999999999 ? (
      test_decl_pos(b, 0, 100)
    + test_decl_pos(b, 25184, 1)
    + test_decl_pos(b, 25200, 7)
    + test_decl_pos(b, 25216, 1000)
    + test_decl_pos(b, 25232, 50000)
    + test_decl_neg(b, 25248, 0)
    + test_decl_neg(b, 25264, 0)
    + test_decl_neg(b, 25280, 0)
    + test_decl_neg(b, 25296, 0)
    + test_decl_neg(b, 25312, 0)
    + test_decl_neg(b, 25328, 0)
    + test_decl_neg(b, 25344, 25360)
    + test_mk_pos(b, 0, 0, 250000, 3)
    + test_mk_pos(b, 25376, 0, 100, 3)
    + test_mk_pos(b, 25344, 25184, 10, 1)
    + test_mk_pos(b, 25216, 25392, 1000, 5)
    + test_mk_pos(b, 25408, 25424, 1000000, 12)
    + test_mk_neg(b, 25248, 0, 0)
    + test_mk_neg(b, 25440, 0, 0)
    + test_mk_neg(b, 25456, 0, 0)
    + test_mk_neg(b, 25376, 25248, 0)
    + test_mk_neg(b, 25376, 25472, 0)
    + test_mk_neg(b, 25488, 0, 0)
    + test_mk_neg(b, 25344, 25504, 25520)
  ) : 0 in
  p == 24 ? (let _w = fx_write(1, b + 24576, 32) in _w >= 0 ? 0 : 1)
          : (let _w = fx_write(1, b + 24608, 26) in _w >= 0 ? 1 : 1);

effect(openat, read, write, close, proc, exit_group)
fn dispatch(b:int, argc:int) -> int =
  let z0 = argc >= 2 ? (
    wr64(b, 64, 0) + wr64(b, 24, 0) + wr64(b, 88, 0)
  ) : (
    buf_set_byte(b, 1024, 46) + buf_set_byte(b, 1025, 0) + wr64(b, 24, 1) + wr64(b, 88, 0)
  ) in
  let z1 = (z0 != 999999999 && argc >= 2) ? iterate(step_copy_dir, 400, b) : 0 in
  let z2 = z1 != 999999999 ? iterate(step_check_dotdot, rd64(b, 24), b) : 0 in
  (z2 != 999999999 && rd64(b, 88) == 1) ? (
    let _w = fx_write(2, b + 24640, 15) in
    _w >= 0 ? 2 : 2
  ) : run_suite(b);

effect(mmap, openat, read, write, close, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(32768) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
