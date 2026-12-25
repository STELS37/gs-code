// Pure-GS Zero-Libc Diagnostic Reuse & TS IO Hook Allowlist Kernel (C-FREEZE: zero C).
// Exact mirror of phase5/diag_reuse_gate.c:
//   sim_diagnostics, is_ts_io_hook (8 hooks)
// Input region (64 i32 slots):
//   mode = buf[0]
//   mode 1 (--sim): buf[1]=total, buf[2]=eligible, buf[3]=dirty_diags, buf[4]=complete
//     -> out: buf[0]=0, buf[1]=reuse_mode (1=reuse,0=full), buf[2]=fallback,
//             buf[3]=checked, buf[4]=reused, buf[5]=zero_saved
//   mode 2 (--check-io): buf[1]=len, buf[2..1+len]=bytes
//     -> out: buf[0]=0, buf[1]=hook_id (1..8) | buf[0]=201, buf[1]=0

fn out2(b: ints, r0: int, r1: int) -> ints =
  ints_set(ints_set(b, 0, r0), 1, r1);

fn out6(b: ints, r0: int, r1: int, r2: int, r3: int, r4: int, r5: int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(b, 0, r0), 1, r1), 2, r2), 3, r3), 4, r4), 5, r5);

fn eq4(b: ints, o: int, c0: int, c1: int, c2: int, c3: int) -> int =
  (ints_get(b,2+o,0)==c0 && ints_get(b,3+o,0)==c1 && ints_get(b,4+o,0)==c2 && ints_get(b,5+o,0)==c3) ? 1 : 0;

// 1=readFile, 2=fileExists, 3=directoryExists, 4=getDirectories,
// 5=readDirectory, 6=realpath, 7=getCurrentDirectory, 8=getEnvironmentVariable
fn match_ts_io_hook(b: ints, n: int) -> int =
  (n == 8) ? (
    (eq4(b,0,114,101,97,100)==1 && eq4(b,4,70,105,108,101)==1) ? 1 : (
      (eq4(b,0,114,101,97,108)==1 && eq4(b,4,112,97,116,104)==1) ? 6 : 0
    )
  ) : (
    (n == 10) ? (
      (eq4(b,0,102,105,108,101)==1 && eq4(b,4,69,120,105,115)==1 &&
       ints_get(b,10,0)==116 && ints_get(b,11,0)==115) ? 2 : 0
    ) : (
      (n == 13) ? (
        (eq4(b,0,114,101,97,100)==1 && eq4(b,4,68,105,114,101)==1 &&
         eq4(b,8,99,116,111,114)==1 && ints_get(b,14,0)==121) ? 5 : 0
      ) : (
        (n == 14) ? (
          (eq4(b,0,103,101,116,68)==1 && eq4(b,4,105,114,101,99)==1 &&
           eq4(b,8,116,111,114,105)==1 && ints_get(b,14,0)==101 && ints_get(b,15,0)==115) ? 4 : 0
        ) : (
          (n == 15) ? (
            (eq4(b,0,100,105,114,101)==1 && eq4(b,4,99,116,111,114)==1 &&
             eq4(b,8,121,69,120,105)==1 && ints_get(b,14,0)==115 && ints_get(b,15,0)==116 && ints_get(b,16,0)==115) ? 3 : 0
          ) : (
            (n == 19) ? (
              (eq4(b,0,103,101,116,67)==1 && eq4(b,4,117,114,114,101)==1 &&
               eq4(b,8,110,116,68,105)==1 && eq4(b,12,114,101,99,116)==1 &&
               ints_get(b,18,0)==111 && ints_get(b,19,0)==114 && ints_get(b,20,0)==121) ? 7 : 0
            ) : (
              (n == 22) ? (
                (eq4(b,0,103,101,116,69)==1 && eq4(b,4,110,118,105,114)==1 &&
                 eq4(b,8,111,110,109,101)==1 && eq4(b,12,110,116,86,97)==1 &&
                 eq4(b,16,114,105,97,98)==1 && ints_get(b,22,0)==108 && ints_get(b,23,0)==101) ? 8 : 0
              ) : 0
            )
          )
        )
      )
    )
  );

fn diag_reuse_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 1) ? (
    let tot = ints_get(buf, 1, 0) in
    let elig_in = ints_get(buf, 2, 0) in
    let dirty = ints_get(buf, 3, 0) in
    let comp = ints_get(buf, 4, 0) in
    (tot < 0 || elig_in < 0 || dirty < 0 || comp < 0) ? out2(buf, 2, 0) : (
      let elig = (elig_in > tot) ? tot : elig_in in
      (elig > 0 && dirty == 0) ? (
        out6(buf, 0, 1, 0, tot - elig, elig, (comp != 0) ? tot : 0)
      ) : (
        (elig > 0 && dirty > 0) ? (
          let zs = (comp != 0 && dirty <= tot) ? (tot - dirty) : 0 in
          out6(buf, 0, 0, 1, tot, 0, zs)
        ) : (
          let zs = (comp != 0 && dirty <= tot) ? (tot - dirty) : 0 in
          out6(buf, 0, 0, 0, tot, 0, zs)
        )
      )
    )
  ) : (
    (mode == 2) ? (
      let id = match_ts_io_hook(buf, ints_get(buf, 1, 0)) in
      (id == 0) ? out2(buf, 201, 0) : out2(buf, 0, id)
    ) : out2(buf, 2, 0)
  );
