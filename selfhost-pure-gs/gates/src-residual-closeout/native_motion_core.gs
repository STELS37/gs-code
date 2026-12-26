// Pure-GS port of src/native_motion.py fixed-point phase computation (UNIT=1024)
// Core ID: 9305
// ABI: mode (0=selftest, 1=phase, 3=core_id, other=11), elapsed, duration, reduced

fn m_phase(elapsed:int, duration:int, reduced:int) -> int =
  (duration <= 0 || elapsed < 0) ? -1 :
  ((reduced == 1 || elapsed >= duration) ? 1024 :
  ((elapsed * 1024) / duration));

fn selftest() -> int =
  (m_phase(0, 100, 0) != 0 ? 10 :
  (m_phase(50, 100, 0) != 512 ? 10 :
  (m_phase(100, 100, 0) != 1024 ? 10 :
  (m_phase(150, 100, 0) != 1024 ? 10 :
  (m_phase(10, 100, 1) != 1024 ? 10 :
  (m_phase(10, 0, 0) != -1 ? 10 :
  (m_phase(-1, 100, 0) != -1 ? 10 : 0)))))));

fn main(mode:int, elapsed:int, duration:int, reduced:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? m_phase(elapsed, duration, reduced) :
  (mode == 3 ? 9305 : 11));
