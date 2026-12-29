// Fixed additive native opt-in mean report entry; old five entrypoints are unchanged.
import "examples/pure-gs/local_reading_log_mean_core.gs"
/// Render an exact validated local Reading Log mean report and return normal process status.
effect(mmap,read,write,exit) fn main()->int = sys_exit(rl_report(rl_mean_run()));
