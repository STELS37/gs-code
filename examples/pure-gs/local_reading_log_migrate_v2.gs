// Fixed native reading-log migrate_v2 entry.
import "examples/pure-gs/local_reading_log_io.gs"
/// Run one explicit bounded local data transformation and return normal process status.
effect(mmap,read,write,exit) fn main()->int = sys_exit(rl_report(rl_run(5)));
