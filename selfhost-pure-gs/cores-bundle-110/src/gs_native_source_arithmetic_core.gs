fn sa_selection_base(p0: int) -> int = (p0 * 33) + 3260;

fn sa_selection_words() -> int = 40;

fn sa_arithmetic_base(p0: int) -> int = (p0 * 33) + 3300;

fn sa_code_base(p0: int) -> int = (p0 * 69) + 3380;

fn sa_compiler_total(p0: int) -> int = (p0 * 235) + 3444;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? sa_compiler_total(a1)
    : (mode == 1) ? sa_selection_base(a1)
    : (mode == 2) ? sa_selection_words()
    : (mode == 3) ? sa_arithmetic_base(a1)
    : (mode == 4) ? sa_code_base(a1)
    : -1;
