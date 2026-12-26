// tests/loop_while_selftest.gs
// Live verification for native `loop`, `while`, `break [expr]`, `continue`
// including interaction with blocks `{ e1; e2; ... }`, `let`, and nested loops.
// Returns 0 on full pass, or failing case ID (1..8).

effect(mmap)
fn case_loop_break_val() -> int =
  loop {
    let x = 40;
    break x + 2;
    99
  };

effect(mmap)
fn case_loop_break_bare() -> int =
  let p = sys_mmap_rw(4096) in {
    buf_set_byte(p, 0, 7);
    let r = loop {
      buf_set_byte(p, 0, buf_byte(p, 0) + 1);
      break;
      buf_set_byte(p, 0, 99)
    };
    r * 100 + buf_byte(p, 0)
  };

effect(mmap)
fn case_while_sum() -> int =
  let p = sys_mmap_rw(4096) in {
    buf_set_byte(p, 0, 0);
    buf_set_byte(p, 1, 1);
    while buf_byte(p, 1) <= 10 {
      let i = buf_byte(p, 1);
      buf_set_byte(p, 0, buf_byte(p, 0) + i);
      buf_set_byte(p, 1, i + 1)
    };
    buf_byte(p, 0)
  };

effect(mmap)
fn case_while_continue() -> int =
  let p = sys_mmap_rw(4096) in {
    buf_set_byte(p, 0, 0);
    buf_set_byte(p, 1, 0);
    while buf_byte(p, 1) < 10 {
      let i = buf_byte(p, 1) + 1;
      buf_set_byte(p, 1, i);
      (i % 2 == 0) ? continue : 0;
      buf_set_byte(p, 0, buf_byte(p, 0) + i)
    };
    buf_byte(p, 0)
  };

effect(mmap)
fn case_while_false() -> int =
  let p = sys_mmap_rw(4096) in {
    buf_set_byte(p, 0, 5);
    let r = while false {
      buf_set_byte(p, 0, 99);
      123
    };
    r * 100 + buf_byte(p, 0)
  };

effect(mmap)
fn case_while_early_break() -> int =
  let p = sys_mmap_rw(4096) in {
    buf_set_byte(p, 0, 0);
    let r = while buf_byte(p, 0) < 100 {
      let i = buf_byte(p, 0) + 1;
      buf_set_byte(p, 0, i);
      (i == 5) ? break i * 10 : 0
    };
    r
  };

effect(mmap)
fn case_nested_loops() -> int =
  let p = sys_mmap_rw(4096) in {
    buf_set_byte(p, 0, 0);
    buf_set_byte(p, 1, 1);
    while buf_byte(p, 1) <= 4 {
      let i = buf_byte(p, 1);
      buf_set_byte(p, 2, 0);
      let inner = loop {
        let j = buf_byte(p, 2) + 1;
        buf_set_byte(p, 2, j);
        (j == 2) ? continue : 0;
        buf_set_byte(p, 0, buf_byte(p, 0) + i + j);
        (j >= 3) ? break j : 0
      };
      buf_set_byte(p, 0, buf_byte(p, 0) + inner);
      buf_set_byte(p, 1, i + 1)
    };
    buf_byte(p, 0)
  };

effect(mmap)
fn main() -> int = {
  case_loop_break_val() != 42 ? 1 :
  case_loop_break_bare() != 8 ? 2 :
  case_while_sum() != 55 ? 3 :
  case_while_continue() != 25 ? 4 :
  case_while_false() != 5 ? 5 :
  case_while_early_break() != 50 ? 6 :
  case_nested_loops() != 48 ? 7 :
  0
};
