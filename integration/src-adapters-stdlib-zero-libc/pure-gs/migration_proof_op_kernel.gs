// Pure-GS Zero-Libc Migration Proof Operator/Escape/Result-Type Kernel (C-FREEZE: zero C).
// Exact mirror of phase4/migration_proof_op_gate.c:
//   lookup_op, decode_escape, term_result_type
// Input region (64 i32 slots):
//   mode = buf[0]
//   mode 1 (--map-op): buf[1]=len, buf[2..1+len]=bytes
//     -> out: buf[0]=0, buf[1]=op_id (1=add,2=sub,3=mul,4=int_div,5=int_rem,6=lt,7=lte,8=gt,9=gte,10=eq,11=ne,12=and,13=or)
//             or buf[0]=201, buf[1]=0 (invalid)
//   mode 2 (--decode-escape): buf[1]=char byte
//     -> out: buf[0]=0, buf[1]=decoded byte
//   mode 3 (term_result_type): buf[1]=op_id (1..13, 14=neg, 15=if, 16=text_concat, 17=ints, 18=ints_concat),
//     buf[2]=if_branch_type_code (0=unknown, 1=int, 2=bool, 3=text, 4=ints)
//     -> out: buf[0]=0, buf[1]=result_type_code (0=unknown, 1=int, 2=bool, 3=text, 4=ints)

fn map_op_code(b: ints, n: int) -> int =
  (n == 1) ? (
    let c0 = ints_get(b, 2, 0) in
    (c0 == 43) ? 1 : (
      (c0 == 45) ? 2 : (
        (c0 == 42) ? 3 : (
          (c0 == 47) ? 4 : (
            (c0 == 37) ? 5 : (
              (c0 == 60) ? 6 : (
                (c0 == 62) ? 8 : 0
              )
            )
          )
        )
      )
    )
  ) : (
    (n == 2) ? (
      let c0 = ints_get(b, 2, 0) in
      let c1 = ints_get(b, 3, 0) in
      (c0 == 60 && c1 == 61) ? 7 : (
        (c0 == 62 && c1 == 61) ? 9 : (
          (c0 == 38 && c1 == 38) ? 12 : (
            (c0 == 124 && c1 == 124) ? 13 : 0
          )
        )
      )
    ) : (
      (n == 3) ? (
        let c0 = ints_get(b, 2, 0) in
        let c1 = ints_get(b, 3, 0) in
        let c2 = ints_get(b, 4, 0) in
        (c0 == 61 && c1 == 61 && c2 == 61) ? 10 : (
          (c0 == 33 && c1 == 61 && c2 == 61) ? 11 : 0
        )
      ) : 0
    )
  );

fn decode_esc_byte(ch: int) -> int =
  (ch == 110) ? 10 : (
    (ch == 114) ? 13 : (
      (ch == 116) ? 9 : (
        (ch == 98) ? 8 : (
          (ch == 102) ? 12 : (
            (ch == 118) ? 11 : (
              (ch == 48) ? 0 : ch
            )
          )
        )
      )
    )
  );

fn term_res_type(op_id: int, if_t: int) -> int =
  (op_id == 15) ? if_t : (
    (op_id == 16) ? 3 : (
      (op_id == 17 || op_id == 18) ? 4 : (
        ((op_id >= 1 && op_id <= 5) || op_id == 14) ? 1 : 2
      )
    )
  );

fn out2(b: ints, r0: int, r1: int) -> ints =
  ints_set(ints_set(b, 0, r0), 1, r1);

fn migration_proof_op_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 1) ? (
    let id = map_op_code(buf, ints_get(buf, 1, 0)) in
    (id == 0) ? out2(buf, 201, 0) : out2(buf, 0, id)
  ) : (
    (mode == 2) ? (
      out2(buf, 0, decode_esc_byte(ints_get(buf, 1, 0)))
    ) : (
      (mode == 3) ? (
        out2(buf, 0, term_res_type(ints_get(buf, 1, 0), ints_get(buf, 2, 0)))
      ) : out2(buf, 2, 0)
    )
  );
