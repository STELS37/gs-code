// Pure-GS Pillar 1 CLI Profile -> (cli_abi_flags, effect_mask, expected_bpf_insns) Bridge (C-FREEZE: zero C).
// Input words (Frame ABI v1, 8 x i32 region):
//   buf[0] = profile_id (0=pure, 1=stdout_cli, 2=ro_file_cli, 3=rw_file_cli, 4=net_cli)
//   buf[1] = openat_flags (checked for O_NOFOLLOW=131072 when profile_id is 2 or 3)
// Output words:
//   buf[0] = status (0=OK, -102=missing O_NOFOLLOW, -301=unknown profile_id)
//   buf[1] = cli_abi_flags
//   buf[2] = effect_mask
//   buf[3] = expected_bpf_insns (6 + N)
//   buf[4] = expected_bpf_bytes ((6 + N) * 8)

fn write_triple(buf: ints, st: int, flags: int, mask: int, insns: int) -> ints =
  let b0 = ints_set(buf, 0, st) in
  let b1 = ints_set(b0, 1, flags) in
  let b2 = ints_set(b1, 2, mask) in
  let b3 = ints_set(b2, 3, insns) in
  ints_set(b3, 4, insns * 8);

fn cli_profile_bridge(buf: ints) -> ints =
  let pid = ints_get(buf, 0, 0) in
  let oflags = ints_get(buf, 1, 0) in
  (pid < 0 || pid > 4)
    ? write_triple(buf, -301, 0, 0, 0)
    : (((pid == 2 || pid == 3) && ((oflags & 131072) == 0))
        ? write_triple(buf, -102, 0, 0, 0)
        : (pid == 0 ? write_triple(buf, 0, 0, 0, 8)
          : (pid == 1 ? write_triple(buf, 0, 1, 3, 10)
          : (pid == 2 ? write_triple(buf, 0, 7, 6, 14)
          : (pid == 3 ? write_triple(buf, 0, 15, 14, 15)
          : write_triple(buf, 0, 17, 194, 15))))));
