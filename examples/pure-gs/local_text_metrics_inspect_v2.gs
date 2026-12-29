// Fixed native entry for bounded offline text metrics (inspect_v2).
import "examples/pure-gs/local_text_metrics_io.gs"
/// Dispatch one fixed local data transformation; no installed runtime needed.
effect(mmap,read,write,exit) fn main()->int = sys_exit(tm_report(tm_run(4)));
