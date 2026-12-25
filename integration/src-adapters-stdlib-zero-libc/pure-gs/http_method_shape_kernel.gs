// Pure-GS Zero-Libc HTTP Method & Shape Rules Kernel (C-FREEZE: zero C).
// Exact mirror of phase2/http_method_shape_gate.c:
//   normalize_http_method, check_fastapi_method, is_kwarg_shape_safe, primitive_name
// Input region (64 i32 slots):
//   mode = buf[0]
//   mode 1 (--normalize-method): buf[1]=len, buf[2..1+len]=bytes
//     -> out: buf[0]=0, buf[1]=method_id (1=GET,2=HEAD,3=POST,4=PUT,5=PATCH,6=DELETE,7=OPTIONS,8=TRACE,9=CONNECT)
//             or buf[0]=201, buf[1]=0
//   mode 2 (--check-fastapi-method): buf[1]=len, buf[2..1+len]=bytes (strict lowercase a..z)
//     -> out: buf[0]=0, buf[1]=method_id | buf[0]=201, buf[1]=0
//   mode 3 (--check-kwarg): buf[1]=len, buf[2..1+len]=bytes
//     -> out: buf[0]=0, buf[1]=1 (shape-safe) | buf[0]=201, buf[1]=0 (rejected)
//   mode 4 (primitive_name): buf[1]=code
//     -> out: buf[0]=0, buf[1]=canonical_code (1..4, else 0=unknown)

fn up(c: int) -> int =
  (c >= 97 && c <= 122) ? (c - 32) : c;

fn is_lower_step(b: ints, n: int, i: int, acc: int) -> int =
  (acc == 0 || i >= n) ? acc : (
    let c = ints_get(b, 2 + i, 0) in
    (c >= 97 && c <= 122) ? 1 : 0
  );

fn is_lower_8(b: ints, n: int) -> int =
  let a1 = is_lower_step(b, n, 0, 1) in
  let a2 = is_lower_step(b, n, 1, a1) in
  let a3 = is_lower_step(b, n, 2, a2) in
  let a4 = is_lower_step(b, n, 3, a3) in
  let a5 = is_lower_step(b, n, 4, a4) in
  let a6 = is_lower_step(b, n, 5, a5) in
  let a7 = is_lower_step(b, n, 6, a6) in
  is_lower_step(b, n, 7, a7);

fn ueq(b: ints, off: int, want: int) -> int =
  (up(ints_get(b, 2 + off, 0)) == want) ? 1 : 0;

fn match_method_id(b: ints, n: int) -> int =
  (n == 3) ? (
    (ueq(b,0,71)==1 && ueq(b,1,69)==1 && ueq(b,2,84)==1) ? 1 : (
      (ueq(b,0,80)==1 && ueq(b,1,85)==1 && ueq(b,2,84)==1) ? 4 : 0
    )
  ) : (
    (n == 4) ? (
      (ueq(b,0,72)==1 && ueq(b,1,69)==1 && ueq(b,2,65)==1 && ueq(b,3,68)==1) ? 2 : (
        (ueq(b,0,80)==1 && ueq(b,1,79)==1 && ueq(b,2,83)==1 && ueq(b,3,84)==1) ? 3 : 0
      )
    ) : (
      (n == 5) ? (
        (ueq(b,0,80)==1 && ueq(b,1,65)==1 && ueq(b,2,84)==1 && ueq(b,3,67)==1 && ueq(b,4,72)==1) ? 5 : (
          (ueq(b,0,84)==1 && ueq(b,1,82)==1 && ueq(b,2,65)==1 && ueq(b,3,67)==1 && ueq(b,4,69)==1) ? 8 : 0
        )
      ) : (
        (n == 6) ? (
          (ueq(b,0,68)==1 && ueq(b,1,69)==1 && ueq(b,2,76)==1 && ueq(b,3,69)==1 && ueq(b,4,84)==1 && ueq(b,5,69)==1) ? 6 : 0
        ) : (
          (n == 7) ? (
            (ueq(b,0,79)==1 && ueq(b,1,80)==1 && ueq(b,2,84)==1 && ueq(b,3,73)==1 && ueq(b,4,79)==1 && ueq(b,5,78)==1 && ueq(b,6,83)==1) ? 7 : (
              (ueq(b,0,67)==1 && ueq(b,1,79)==1 && ueq(b,2,78)==1 && ueq(b,3,78)==1 && ueq(b,4,69)==1 && ueq(b,5,67)==1 && ueq(b,6,84)==1) ? 9 : 0
            )
          ) : 0
        )
      )
    )
  );

// Check prefix "response_" (9 bytes)
fn is_resp_pfx(b: ints, n: int) -> int =
  (n >= 14 &&
   ints_get(b,2,0)==114 && ints_get(b,3,0)==101 && ints_get(b,4,0)==115 &&
   ints_get(b,5,0)==112 && ints_get(b,6,0)==111 && ints_get(b,7,0)==110 &&
   ints_get(b,8,0)==115 && ints_get(b,9,0)==101 && ints_get(b,10,0)==95) ? 1 : 0;

// Check "model" at offset 9 (len 5)
fn is_model_at9(b: ints) -> int =
  (ints_get(b,11,0)==109 && ints_get(b,12,0)==111 && ints_get(b,13,0)==100 &&
   ints_get(b,14,0)==101 && ints_get(b,15,0)==108) ? 1 : 0;

// Check "class" at offset 9 (len 5)
fn is_class_at9(b: ints) -> int =
  (ints_get(b,11,0)==99 && ints_get(b,12,0)==108 && ints_get(b,13,0)==97 &&
   ints_get(b,14,0)==115 && ints_get(b,15,0)==115) ? 1 : 0;

// Check "_exclude" at offset 14 (len 8)
fn is_excl_at14(b: ints) -> int =
  (ints_get(b,16,0)==95 && ints_get(b,17,0)==101 && ints_get(b,18,0)==120 && ints_get(b,19,0)==99 &&
   ints_get(b,20,0)==108 && ints_get(b,21,0)==117 && ints_get(b,22,0)==100 && ints_get(b,23,0)==101) ? 1 : 0;

// Check "_include" at offset 14 (len 8)
fn is_incl_at14(b: ints) -> int =
  (ints_get(b,16,0)==95 && ints_get(b,17,0)==105 && ints_get(b,18,0)==110 && ints_get(b,19,0)==99 &&
   ints_get(b,20,0)==108 && ints_get(b,21,0)==117 && ints_get(b,22,0)==100 && ints_get(b,23,0)==101) ? 1 : 0;

fn is_shape_altering(b: ints, n: int) -> int =
  (n == 0) ? 1 : (
    (is_resp_pfx(b, n) == 0) ? 0 : (
      (n == 14 && (is_model_at9(b) == 1 || is_class_at9(b) == 1)) ? 1 : (
        (is_model_at9(b) == 0) ? 0 : (
          (n == 22 && (is_incl_at14(b) == 1 || is_excl_at14(b) == 1)) ? 1 : (
            (is_excl_at14(b) == 0) ? 0 : (
              // _unset (6): len 28
              (n == 28 && ints_get(b,24,0)==95 && ints_get(b,25,0)==117 && ints_get(b,26,0)==110 &&
               ints_get(b,27,0)==115 && ints_get(b,28,0)==101 && ints_get(b,29,0)==116) ? 1 : (
                // _none (5): len 27
                (n == 27 && ints_get(b,24,0)==95 && ints_get(b,25,0)==110 && ints_get(b,26,0)==111 &&
                 ints_get(b,27,0)==110 && ints_get(b,28,0)==101) ? 1 : (
                  // _defaults (9): len 31
                  (n == 31 && ints_get(b,24,0)==95 && ints_get(b,25,0)==100 && ints_get(b,26,0)==101 &&
                   ints_get(b,27,0)==102 && ints_get(b,28,0)==97 && ints_get(b,29,0)==117 &&
                   ints_get(b,30,0)==108 && ints_get(b,31,0)==116 && ints_get(b,32,0)==115) ? 1 : 0
                )
              )
            )
          )
        )
      )
    )
  );

fn out2(b: ints, r0: int, r1: int) -> ints =
  ints_set(ints_set(b, 0, r0), 1, r1);

fn http_method_shape_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 1) ? (
    let id = match_method_id(buf, ints_get(buf, 1, 0)) in
    (id == 0) ? out2(buf, 201, 0) : out2(buf, 0, id)
  ) : (
    (mode == 2) ? (
      let n = ints_get(buf, 1, 0) in
      (n <= 0 || n > 7 || is_lower_8(buf, n) == 0) ? out2(buf, 201, 0) : (
        let id = match_method_id(buf, n) in
        (id == 0) ? out2(buf, 201, 0) : out2(buf, 0, id)
      )
    ) : (
      (mode == 3) ? (
        (is_shape_altering(buf, ints_get(buf, 1, 0)) == 1) ? out2(buf, 201, 0) : out2(buf, 0, 1)
      ) : (
        (mode == 4) ? (
          let c = ints_get(buf, 1, 0) in
          out2(buf, 0, (c >= 1 && c <= 4) ? c : 0)
        ) : out2(buf, 2, 0)
      )
    )
  );
