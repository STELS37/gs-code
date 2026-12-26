// tests/block_seq_selftest.gs
// Live verification for native block expression sequencing `{ e1; e2; ...; eN }`
// including pure expressions, multiple statements, let+expr mix, nested blocks,
// side-effect ordering via mmap buffer, and blocks inside enum/match arms.
// Returns 0 on full pass, or failing case ID.

enum Mode { Alpha, Beta, Gamma }

fn pure_seq() -> int = {
  let x = 10;
  x + 1;
  x + 2;
  let y = 32;
  x + y
};

fn nested_seq() -> int = {
  let a = {
    1;
    2;
    let t = 5;
    t * 3
  };
  let b = {
    { 7; 8; 9 };
    a + 12
  };
  a + b
};

fn match_with_blocks(m:int) -> int =
  match m {
    Alpha => {
      100;
      10
    },
    Beta => {
      200;
      let v = 20;
      v + 2
    },
    Gamma => {
      300;
      30
    }
  };

effect(mmap)
fn side_effect_order() -> int = {
  let p = sys_mmap_rw(4096);
  buf_set_byte(p, 0, 11);
  buf_set_byte(p, 1, 22);
  buf_set_byte(p, 2, 33);
  buf_set_byte(p, 0, buf_byte(p, 0) + buf_byte(p, 1));
  let res = buf_byte(p, 0) + buf_byte(p, 2);
  res
};

effect(mmap)
fn main() -> int = {
  pure_seq() != 42 ? 1 :
  nested_seq() != 42 ? 2 :
  match_with_blocks(Alpha) != 10 ? 3 :
  match_with_blocks(Beta) != 22 ? 4 :
  match_with_blocks(Gamma) != 30 ? 5 :
  side_effect_order() != 66 ? 6 :
  0
};
