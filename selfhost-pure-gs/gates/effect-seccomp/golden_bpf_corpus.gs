// Pure-GS Unified 4f712df7 Golden seccomp-BPF Corpus Regression Verifier (C-FREEZE: zero C).
// Pins exact (expected_insns, expected_bytes, effect_mask) for the 6 canonical 4f712df7 profiles
// plus 3 adversarial fail-closed edge cases (legacy bit 1, out-of-range 512, fs_ro without O_NOFOLLOW).
// Frame ABI v1 (16 x i32 region):
//   Input:
//     buf[0] = case_id (0=pure, 1=time_cli, 2=ro_file_cli, 3=rw_file_cli, 4=net_cli, 5=proc_cli,
//                       6=edge_legacy_bit_1, 7=edge_mask_512, 8=edge_openat_no_nofollow)
//     buf[1] = observed_insns (or negative error code from seccomp_bpf_emit.elf)
//     buf[2] = observed_bytes (0 on error)
//   Output:
//     buf[0] = status (0=PASS, -401=unknown case_id, -402=positive layout drift, -403=edge fail-closed mismatch)
//     buf[1] = expected_insns (or expected negative error code)
//     buf[2] = expected_bytes
//     buf[3] = effect_mask

fn out_res(buf: ints, st: int, exp_insns: int, exp_bytes: int, mask: int) -> ints =
  let b0 = ints_set(buf, 0, st) in
  let b1 = ints_set(b0, 1, exp_insns) in
  let b2 = ints_set(b1, 2, exp_bytes) in
  ints_set(b2, 3, mask);

fn check_pos(buf: ints, obs_i: int, obs_b: int, exp_i: int, exp_b: int, mask: int) -> ints =
  (obs_i == exp_i && obs_b == exp_b)
    ? out_res(buf, 0, exp_i, exp_b, mask)
    : out_res(buf, -402, exp_i, exp_b, mask);

fn check_neg(buf: ints, obs_i: int, obs_b: int, exp_err: int, mask: int) -> ints =
  (obs_i == exp_err && obs_b == 0)
    ? out_res(buf, 0, exp_err, 0, mask)
    : out_res(buf, -403, exp_err, 0, mask);

fn golden_bpf_corpus(buf: ints) -> ints =
  let cid = ints_get(buf, 0, 0) in
  let obs_i = ints_get(buf, 1, 0) in
  let obs_b = ints_get(buf, 2, 0) in
  (cid == 0 ? check_pos(buf, obs_i, obs_b, 11, 88, 0)
  : (cid == 1 ? check_pos(buf, obs_i, obs_b, 12, 96, 8)
  : (cid == 2 ? check_pos(buf, obs_i, obs_b, 13, 104, 16)
  : (cid == 3 ? check_pos(buf, obs_i, obs_b, 13, 104, 48)
  : (cid == 4 ? check_pos(buf, obs_i, obs_b, 14, 112, 192)
  : (cid == 5 ? check_pos(buf, obs_i, obs_b, 15, 120, 256)
  : (cid == 6 ? check_neg(buf, obs_i, obs_b, -103, 1)
  : (cid == 7 ? check_neg(buf, obs_i, obs_b, -103, 512)
  : (cid == 8 ? check_neg(buf, obs_i, obs_b, -102, 16)
  : out_res(buf, -401, 0, 0, 0))))))))));
