// Pure-GS Zero-Libc TypeScript Type-Expression Scanner Kernel (C-FREEZE: zero C).
// Exact mirror of phase3/ts_type_scanner_gate.c:
//   scan_type_expr (balanced ()[]{}<>, comments, quotes with escapes, template literals
//   with nested ${...}, arrow =>, depth-0 '|' union counting, top-level 'extends' keyword)
// Input region (64 i32 slots):
//   mode = buf[0] (1=--check-balanced / --count-unions)
//   buf[1]=len (0..30), buf[2..1+len]=bytes
//   Scratch state: buf[32..47]=delimiter stack (up to 16),
//     buf[56]=err, buf[57]=i, buf[58]=sp, buf[59]=pipes,
//     buf[60]=lex_state (0=norm, 1=line_cmt, 2=blk_cmt, 3=sq, 4=dq, 5=tmpl, 6=tmpl_expr, 7=te_sq, 8=te_dq),
//     buf[61]=esc, buf[62]=tmpl_brace_depth, buf[63]=has_extends
// Output:
//   buf[0]=0, buf[1]=unions, buf[2]=has_extends | buf[0]=201, buf[1]=0

fn out2(b: ints, r0: int, r1: int) -> ints =
  ints_set(ints_set(b, 0, r0), 1, r1);

fn out3(b: ints, r0: int, r1: int, r2: int) -> ints =
  ints_set(ints_set(ints_set(b, 0, r0), 1, r1), 2, r2);

fn is_id(ch: int) -> int =
  ((ch>=65 && ch<=90) || (ch>=97 && ch<=122) || (ch>=48 && ch<=57) || ch==95 || ch==36) ? 1 : 0;

fn is_open_d(ch: int) -> int =
  (ch==40 || ch==91 || ch==123 || ch==60) ? 1 : 0;

fn is_close_d(ch: int) -> int =
  (ch==41 || ch==93 || ch==125 || ch==62) ? 1 : 0;

fn close_for(ch: int) -> int =
  (ch==40) ? 41 : ((ch==91) ? 93 : ((ch==123) ? 125 : 62));

fn match_extends(b: ints, n: int, i: int) -> int =
  (i + 7 > n) ? 0 : (
    (ints_get(b,2+i,0)==101 && ints_get(b,2+i+1,0)==120 && ints_get(b,2+i+2,0)==116 &&
     ints_get(b,2+i+3,0)==101 && ints_get(b,2+i+4,0)==110 && ints_get(b,2+i+5,0)==100 &&
     ints_get(b,2+i+6,0)==115 &&
     ((i==0 || is_id(ints_get(b,2+i-1,0))==0) && (i+7==n || is_id(ints_get(b,2+i+7,0))==0))) ? 1 : 0
  );

fn scan_norm(b: ints, n: int, i: int, ch: int, sp: int, pipes: int) -> ints =
  let nxt = (i + 1 < n) ? ints_get(b, 2 + i + 1, 0) : -1 in
  (ch == 47 && nxt == 47) ? ints_set(ints_set(b, 60, 1), 57, i + 2) : (
    (ch == 47 && nxt == 42) ? ints_set(ints_set(b, 60, 2), 57, i + 2) : (
      (ch == 39) ? ints_set(ints_set(ints_set(b, 60, 3), 61, 0), 57, i + 1) : (
        (ch == 34) ? ints_set(ints_set(ints_set(b, 60, 4), 61, 0), 57, i + 1) : (
          (ch == 96) ? ints_set(ints_set(ints_set(b, 60, 5), 61, 0), 57, i + 1) : (
            (ch == 61 && nxt == 62) ? ints_set(b, 57, i + 2) : (
              (is_open_d(ch) == 1) ? (
                (sp >= 16) ? ints_set(b, 56, 1) : (
                  ints_set(ints_set(ints_set(b, 32 + sp, close_for(ch)), 58, sp + 1), 57, i + 1)
                )
              ) : (
                (is_close_d(ch) == 1) ? (
                  (sp <= 0 || ints_get(b, 32 + sp - 1, 0) != ch) ? ints_set(b, 56, 1) : (
                    ints_set(ints_set(b, 58, sp - 1), 57, i + 1)
                  )
                ) : (
                  (sp == 0 && ch == 124) ? ints_set(ints_set(b, 59, pipes + 1), 57, i + 1) : (
                    (sp == 0 && match_extends(b, n, i) == 1) ? ints_set(ints_set(b, 63, 1), 57, i + 7) : (
                      ints_set(b, 57, i + 1)
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

fn scan_step(b: ints) -> ints =
  let err = ints_get(b, 56, 0) in
  let i = ints_get(b, 57, 0) in
  let n = ints_get(b, 1, 0) in
  (err != 0 || i >= n) ? b : (
    let st = ints_get(b, 60, 0) in
    let ch = ints_get(b, 2 + i, 0) in
    let esc = ints_get(b, 61, 0) in
    let nxt = (i + 1 < n) ? ints_get(b, 2 + i + 1, 0) : -1 in
    (st == 0) ? scan_norm(b, n, i, ch, ints_get(b, 58, 0), ints_get(b, 59, 0)) : (
      (st == 1) ? (
        (ch == 10 || ch == 13) ? ints_set(ints_set(b, 60, 0), 57, i) : ints_set(b, 57, i + 1)
      ) : (
        (st == 2) ? (
          (ch == 42 && nxt == 47) ? ints_set(ints_set(b, 60, 0), 57, i + 2) : ints_set(b, 57, i + 1)
        ) : (
          (st == 3 || st == 4 || st == 7 || st == 8) ? (
            let q = (st == 3 || st == 7) ? 39 : 34 in
            let ret = (st == 3 || st == 4) ? 0 : 6 in
            (esc == 1) ? ints_set(ints_set(b, 61, 0), 57, i + 1) : (
              (ch == 92) ? ints_set(ints_set(b, 61, 1), 57, i + 1) : (
                (ch == q) ? ints_set(ints_set(b, 60, ret), 57, i + 1) : ints_set(b, 57, i + 1)
              )
            )
          ) : (
            (st == 5) ? (
              (esc == 1) ? ints_set(ints_set(b, 61, 0), 57, i + 1) : (
                (ch == 92) ? ints_set(ints_set(b, 61, 1), 57, i + 1) : (
                  (ch == 36 && nxt == 123) ? ints_set(ints_set(ints_set(b, 60, 6), 62, 1), 57, i + 2) : (
                    (ch == 96) ? ints_set(ints_set(b, 60, 0), 57, i + 1) : ints_set(b, 57, i + 1)
                  )
                )
              )
            ) : (
              // st == 6: inside template ${...}
              let td = ints_get(b, 62, 0) in
              (esc == 1) ? ints_set(ints_set(b, 61, 0), 57, i + 1) : (
                (ch == 92) ? ints_set(ints_set(b, 61, 1), 57, i + 1) : (
                  (ch == 39) ? ints_set(ints_set(ints_set(b, 60, 7), 61, 0), 57, i + 1) : (
                    (ch == 34) ? ints_set(ints_set(ints_set(b, 60, 8), 61, 0), 57, i + 1) : (
                      (ch == 123) ? ints_set(ints_set(b, 62, td + 1), 57, i + 1) : (
                        (ch == 125) ? (
                          (td == 1) ? ints_set(ints_set(ints_set(b, 60, 5), 62, 0), 57, i + 1) : (
                            ints_set(ints_set(b, 62, td - 1), 57, i + 1)
                          )
                        ) : ints_set(b, 57, i + 1)
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

fn scan_4(b: ints) -> ints =
  scan_step(scan_step(scan_step(scan_step(b))));

fn scan_16(b: ints) -> ints =
  scan_4(scan_4(scan_4(scan_4(b))));

fn scan_32(b: ints) -> ints =
  scan_16(scan_16(b));

fn ts_type_scanner_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 1) ? (
    let n = ints_get(buf, 1, 0) in
    (n < 0 || n > 30) ? out2(buf, 201, 0) : (
      let b0 = ints_set(ints_set(ints_set(ints_set(buf, 56, 0), 57, 0), 58, 0), 59, 0) in
      let b1 = ints_set(ints_set(ints_set(ints_set(b0, 60, 0), 61, 0), 62, 0), 63, 0) in
      let bf = scan_32(b1) in
      let err = ints_get(bf, 56, 0) in
      let sp = ints_get(bf, 58, 0) in
      let st = ints_get(bf, 60, 0) in
      let pipes = ints_get(bf, 59, 0) in
      let ext = ints_get(bf, 63, 0) in
      (err == 0 && sp == 0 && (st == 0 || st == 1)) ? (
        out3(buf, 0, (n == 0) ? 0 : (pipes + 1), ext)
      ) : out2(buf, 201, 0)
    )
  ) : out2(buf, 2, 0);
