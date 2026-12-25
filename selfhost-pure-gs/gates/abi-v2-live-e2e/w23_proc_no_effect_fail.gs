effect(exit_group)
fn main(x:int) -> int = sys_exit(sys_dup2(1, 1));
