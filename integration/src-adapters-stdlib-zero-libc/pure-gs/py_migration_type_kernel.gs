// Pure-GS Zero-Libc Python Migration Type/Op/Lattice Kernel (C-FREEZE: zero C).
// Exact mirror of phase5/py_migration_type_gate.c:
//   normalize_py_type, classify_py_op, constrain_slot
// Input region (64 i32 slots):
//   mode = buf[0]
//   mode 1 (--norm-type): buf[1]=len, buf[2..1+len]=bytes
//     -> out: buf[0]=0, buf[1]=code (1=int, 2=bool, 3=text, 4=ints) | buf[0]=201, buf[1]=0
//   mode 2 (--check-op): buf[1]=len, buf[2..1+len]=bytes
//     -> out: buf[0]=0, buf[1]=class (1=BIN, 2=CMP) | buf[0]=201, buf[1]=0
//   mode 3 (constrain_slot): buf[1]=has_type, buf[2]=cur_code, buf[3]=in_code
//     -> out: buf[0]=changed, buf[1]=conflict, buf[2]=res_code

fn eq3(b: ints, c0: int, c1: int, c2: int) -> int =
  (ints_get(b, 2, 0) == c0 && ints_get(b, 3, 0) == c1 && ints_get(b, 4, 0) == c2) ? 1 : 0;

fn eq4(b: ints, c0: int, c1: int, c2: int, c3: int) -> int =
  (ints_get(b, 2, 0) == c0 && ints_get(b, 3, 0) == c1 && ints_get(b, 4, 0) == c2 && ints_get(b, 5, 0) == c3) ? 1 : 0;

fn is_list_int(b: ints, n: int) -> int =
  (n != 9) ? 0 : (
    let c0 = ints_get(b, 2, 0) in
    ((c0 == 108 || c0 == 76) &&
     ints_get(b, 3, 0) == 105 &&
     ints_get(b, 4, 0) == 115 &&
     ints_get(b, 5, 0) == 116 &&
     ints_get(b, 6, 0) == 91 &&
     ints_get(b, 7, 0) == 105 &&
     ints_get(b, 8, 0) == 110 &&
     ints_get(b, 9, 0) == 116 &&
     ints_get(b, 10, 0) == 93) ? 1 : 0
  );

// 1=int, 2=bool, 3=text, 4=ints, 0=invalid
fn norm_type_code(b: ints, n: int) -> int =
  (n == 3 && eq3(b, 105, 110, 116) == 1) ? 1 : (
    (n == 4 && eq4(b, 98, 111, 111, 108) == 1) ? 2 : (
      (n == 3 && eq3(b, 115, 116, 114) == 1) ? 3 : (
        (n == 4 && eq4(b, 116, 101, 120, 116) == 1) ? 3 : (
          (n == 4 && eq4(b, 105, 110, 116, 115) == 1) ? 4 : (
            (is_list_int(b, n) == 1) ? 4 : 0
          )
        )
      )
    )
  );

// 1=BIN (+,-,*), 2=CMP (==,!=,<,<=,>,>=), 0=invalid
fn classify_op_code(b: ints, n: int) -> int =
  (n == 1) ? (
    let c0 = ints_get(b, 2, 0) in
    (c0 == 43 || c0 == 45 || c0 == 42) ? 1 : ((c0 == 60 || c0 == 62) ? 2 : 0)
  ) : (
    (n == 2) ? (
      let c0 = ints_get(b, 2, 0) in
      let c1 = ints_get(b, 3, 0) in
      ((c0 == 61 && c1 == 61) || (c0 == 33 && c1 == 61) ||
       (c0 == 60 && c1 == 61) || (c0 == 62 && c1 == 61)) ? 2 : 0
    ) : 0
  );

fn out2(b: ints, r0: int, r1: int) -> ints =
  ints_set(ints_set(b, 0, r0), 1, r1);

fn out3(b: ints, r0: int, r1: int, r2: int) -> ints =
  ints_set(ints_set(ints_set(b, 0, r0), 1, r1), 2, r2);

fn py_migration_type_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 1) ? (
    let code = norm_type_code(buf, ints_get(buf, 1, 0)) in
    (code == 0) ? out2(buf, 201, 0) : out2(buf, 0, code)
  ) : (
    (mode == 2) ? (
      let cls = classify_op_code(buf, ints_get(buf, 1, 0)) in
      (cls == 0) ? out2(buf, 201, 0) : out2(buf, 0, cls)
    ) : (
      (mode == 3) ? (
        let has_t = ints_get(buf, 1, 0) in
        let cur_t = ints_get(buf, 2, 0) in
        let in_t = ints_get(buf, 3, 0) in
        (in_t <= 0 || in_t > 4) ? out3(buf, 0, 1, cur_t) : (
          (has_t == 0) ? out3(buf, 1, 0, in_t) : (
            (cur_t == in_t) ? out3(buf, 0, 0, cur_t) : out3(buf, 0, 1, cur_t)
          )
        )
      ) : out2(buf, 2, 0)
    )
  );
