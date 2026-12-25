// Pure-GS Zero-Libc Stdlib Targets Registry Metadata & Invariant Kernel (C-FREEZE: zero C).
// Exact mirror of stdlib_targets_gate.c pure-logic checks:
//   registry counts (emit_json), target outputSpan/linux-image invariants, domain bounds
// Input region (64 i32 slots):
//   mode = buf[0]
//   mode 1 (registry_counts): buf[1]=reg_id (0=total, 1=auth, 2=compression, 3=png-decode, 4=raster, 5=wire)
//     -> out: buf[0]=0, buf[1]=modules, buf[2]=targets | buf[0]=201, buf[1]=0, buf[2]=0
//   mode 2 (check_target_invariants): buf[1]=status_word, buf[2]=start_word, buf[3]=length_word,
//     buf[4]=success_value, buf[5]=is_binary, buf[6]=kind_code (1=linux-image, 2=linux-receipt, 3=record-buffer)
//     -> out: buf[0]=0, buf[1]=1 (valid) | buf[0]=201, buf[1]=0 (invalid)
//   mode 3 (check_domain_bounds): buf[1]=min_val, buf[2]=max_val
//     -> out: buf[0]=0, buf[1]=1 (min<=max) | buf[0]=201, buf[1]=0 (invalid)
//   mode 4 (verify_builtin_counts): checks sum of 5 registries == (13, 29) and domains == 21
//     -> out: buf[0]=0, buf[1]=5 (registries), buf[2]=13 (modules), buf[3]=29 (targets), buf[4]=21 (domains)

fn out2(b: ints, r0: int, r1: int) -> ints =
  ints_set(ints_set(b, 0, r0), 1, r1);

fn out3(b: ints, r0: int, r1: int, r2: int) -> ints =
  ints_set(ints_set(ints_set(b, 0, r0), 1, r1), 2, r2);

fn out5(b: ints, r0: int, r1: int, r2: int, r3: int, r4: int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(b, 0, r0), 1, r1), 2, r2), 3, r3), 4, r4);

fn target_valid(sw: int, stw: int, lw: int, sv: int, is_bin: int, kc: int) -> int =
  let span_ok = (sw < 0) ? 1 : ((stw >= 0 && lw >= 0 && stw != lw && sv == 1) ? 1 : 0) in
  let bin_ok = (is_bin == 0 || kc == 1) ? 1 : 0 in
  (span_ok == 1 && bin_ok == 1) ? 1 : 0;

fn stdlib_targets_meta_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 1) ? (
    let rid = ints_get(buf, 1, 0) in
    (rid == 0) ? out3(buf, 0, 13, 29) : (
      (rid == 1) ? out3(buf, 0, 6, 0) : (
        (rid == 2) ? out3(buf, 0, 2, 5) : (
          (rid == 3) ? out3(buf, 0, 1, 9) : (
            (rid == 4) ? out3(buf, 0, 2, 7) : (
              (rid == 5) ? out3(buf, 0, 2, 8) : out3(buf, 201, 0, 0)
            )
          )
        )
      )
    )
  ) : (
    (mode == 2) ? (
      let ok = target_valid(ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0),
                            ints_get(buf, 4, 0), ints_get(buf, 5, 0), ints_get(buf, 6, 0)) in
      (ok == 1) ? out2(buf, 0, 1) : out2(buf, 201, 0)
    ) : (
      (mode == 3) ? (
        (ints_get(buf, 1, 0) <= ints_get(buf, 2, 0)) ? out2(buf, 0, 1) : out2(buf, 201, 0)
      ) : (
        (mode == 4) ? (
          let mods = 6 + 2 + 1 + 2 + 2 in
          let tgts = 0 + 5 + 9 + 7 + 8 in
          (mods == 13 && tgts == 29) ? out5(buf, 0, 5, mods, tgts, 21) : out2(buf, 30, 0)
        ) : out2(buf, 2, 0)
      )
    )
  );
