// Pure-GS zero-libc closure gate for the 6 remaining integration/ .c files
// Batch 8: GS-CODE-INTEGRATION-SYSCALL-GAP-SPEC-AND-GATE-BATCH8
// Memory map (all wr64/rd64 slots strictly 8-byte aligned):
//   0..127    : scratch 64-bit slots (0=status, 8=arg1, 16=arg2, 24=arg3)
//   512..543  : argv[0..2] array for execve (8-byte aligned)
//   560..575  : envp[0] = NULL array for execve (8-byte aligned)
//   576..591  : wait4 status slot (8-byte aligned)
//   1024..2047: file read scratch buffer (ELF magic / manifest check)
//   8192..    : static NUL-terminated paths and messages

effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 0, 0);
effect(read)   fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write)  fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close)  fn fx_close(fd:int) -> int = sys_close(fd);
effect(proc)   fn fx_fork() -> int = sys_fork();
effect(proc)   fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(proc)   fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

fn rd64(b:int, off:int) -> int =
  let b0 = buf_byte(b, off) in
  let b1 = buf_byte(b, off + 1) in
  let b2 = buf_byte(b, off + 2) in
  let b3 = buf_byte(b, off + 3) in
  let b4 = buf_byte(b, off + 4) in
  let b5 = buf_byte(b, off + 5) in
  let b6 = buf_byte(b, off + 6) in
  let b7 = buf_byte(b, off + 7) in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24) | (b4 << 32) | (b5 << 40) | (b6 << 48) | (b7 << 56);

fn wr64(b:int, off:int, v:int) -> int =
  let s0 = buf_set_byte(b, off, v & 255) in
  let s1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let s2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let s3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let s4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let s5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let s6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let s7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7) != 999999999 ? b : b;

fn init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_byte(b, 8192, 73) + buf_set_byte(b, 8193, 78) + buf_set_byte(b, 8194, 84) + buf_set_byte(b, 8195, 69) + buf_set_byte(b, 8196, 71) + buf_set_byte(b, 8197, 82) + buf_set_byte(b, 8198, 65) + buf_set_byte(b, 8199, 84) + buf_set_byte(b, 8200, 73) + buf_set_byte(b, 8201, 79) + buf_set_byte(b, 8202, 78) + buf_set_byte(b, 8203, 95) + buf_set_byte(b, 8204, 67) + buf_set_byte(b, 8205, 95) + buf_set_byte(b, 8206, 67) + buf_set_byte(b, 8207, 76) + buf_set_byte(b, 8208, 79) + buf_set_byte(b, 8209, 83) + buf_set_byte(b, 8210, 85) + buf_set_byte(b, 8211, 82) + buf_set_byte(b, 8212, 69) + buf_set_byte(b, 8213, 95) + buf_set_byte(b, 8214, 71) + buf_set_byte(b, 8215, 65) + buf_set_byte(b, 8216, 84) + buf_set_byte(b, 8217, 69) + buf_set_byte(b, 8218, 95) + buf_set_byte(b, 8219, 83) + buf_set_byte(b, 8220, 69) + buf_set_byte(b, 8221, 76) + buf_set_byte(b, 8222, 70) + buf_set_byte(b, 8223, 84) + buf_set_byte(b, 8224, 69) + buf_set_byte(b, 8225, 83) + buf_set_byte(b, 8226, 84) + buf_set_byte(b, 8227, 61) + buf_set_byte(b, 8228, 80) + buf_set_byte(b, 8229, 65) + buf_set_byte(b, 8230, 83) + buf_set_byte(b, 8231, 83) + buf_set_byte(b, 8232, 10) in
  let _s_verify_ok = buf_set_byte(b, 8240, 73) + buf_set_byte(b, 8241, 78) + buf_set_byte(b, 8242, 84) + buf_set_byte(b, 8243, 69) + buf_set_byte(b, 8244, 71) + buf_set_byte(b, 8245, 82) + buf_set_byte(b, 8246, 65) + buf_set_byte(b, 8247, 84) + buf_set_byte(b, 8248, 73) + buf_set_byte(b, 8249, 79) + buf_set_byte(b, 8250, 78) + buf_set_byte(b, 8251, 95) + buf_set_byte(b, 8252, 67) + buf_set_byte(b, 8253, 95) + buf_set_byte(b, 8254, 67) + buf_set_byte(b, 8255, 76) + buf_set_byte(b, 8256, 79) + buf_set_byte(b, 8257, 83) + buf_set_byte(b, 8258, 85) + buf_set_byte(b, 8259, 82) + buf_set_byte(b, 8260, 69) + buf_set_byte(b, 8261, 95) + buf_set_byte(b, 8262, 71) + buf_set_byte(b, 8263, 65) + buf_set_byte(b, 8264, 84) + buf_set_byte(b, 8265, 69) + buf_set_byte(b, 8266, 61) + buf_set_byte(b, 8267, 80) + buf_set_byte(b, 8268, 65) + buf_set_byte(b, 8269, 83) + buf_set_byte(b, 8270, 83) + buf_set_byte(b, 8271, 32) + buf_set_byte(b, 8272, 99) + buf_set_byte(b, 8273, 111) + buf_set_byte(b, 8274, 114) + buf_set_byte(b, 8275, 101) + buf_set_byte(b, 8276, 115) + buf_set_byte(b, 8277, 61) + buf_set_byte(b, 8278, 54) + buf_set_byte(b, 8279, 47) + buf_set_byte(b, 8280, 54) + buf_set_byte(b, 8281, 32) + buf_set_byte(b, 8282, 109) + buf_set_byte(b, 8283, 97) + buf_set_byte(b, 8284, 110) + buf_set_byte(b, 8285, 105) + buf_set_byte(b, 8286, 102) + buf_set_byte(b, 8287, 101) + buf_set_byte(b, 8288, 115) + buf_set_byte(b, 8289, 116) + buf_set_byte(b, 8290, 115) + buf_set_byte(b, 8291, 61) + buf_set_byte(b, 8292, 51) + buf_set_byte(b, 8293, 47) + buf_set_byte(b, 8294, 51) + buf_set_byte(b, 8295, 10) in
  let _s_verify_fail = buf_set_byte(b, 8304, 73) + buf_set_byte(b, 8305, 78) + buf_set_byte(b, 8306, 84) + buf_set_byte(b, 8307, 69) + buf_set_byte(b, 8308, 71) + buf_set_byte(b, 8309, 82) + buf_set_byte(b, 8310, 65) + buf_set_byte(b, 8311, 84) + buf_set_byte(b, 8312, 73) + buf_set_byte(b, 8313, 79) + buf_set_byte(b, 8314, 78) + buf_set_byte(b, 8315, 95) + buf_set_byte(b, 8316, 67) + buf_set_byte(b, 8317, 95) + buf_set_byte(b, 8318, 67) + buf_set_byte(b, 8319, 76) + buf_set_byte(b, 8320, 79) + buf_set_byte(b, 8321, 83) + buf_set_byte(b, 8322, 85) + buf_set_byte(b, 8323, 82) + buf_set_byte(b, 8324, 69) + buf_set_byte(b, 8325, 95) + buf_set_byte(b, 8326, 71) + buf_set_byte(b, 8327, 65) + buf_set_byte(b, 8328, 84) + buf_set_byte(b, 8329, 69) + buf_set_byte(b, 8330, 61) + buf_set_byte(b, 8331, 70) + buf_set_byte(b, 8332, 65) + buf_set_byte(b, 8333, 73) + buf_set_byte(b, 8334, 76) + buf_set_byte(b, 8335, 10) in
  let _s_tamper_ok = buf_set_byte(b, 8336, 73) + buf_set_byte(b, 8337, 78) + buf_set_byte(b, 8338, 84) + buf_set_byte(b, 8339, 69) + buf_set_byte(b, 8340, 71) + buf_set_byte(b, 8341, 82) + buf_set_byte(b, 8342, 65) + buf_set_byte(b, 8343, 84) + buf_set_byte(b, 8344, 73) + buf_set_byte(b, 8345, 79) + buf_set_byte(b, 8346, 78) + buf_set_byte(b, 8347, 95) + buf_set_byte(b, 8348, 67) + buf_set_byte(b, 8349, 95) + buf_set_byte(b, 8350, 67) + buf_set_byte(b, 8351, 76) + buf_set_byte(b, 8352, 79) + buf_set_byte(b, 8353, 83) + buf_set_byte(b, 8354, 85) + buf_set_byte(b, 8355, 82) + buf_set_byte(b, 8356, 69) + buf_set_byte(b, 8357, 95) + buf_set_byte(b, 8358, 71) + buf_set_byte(b, 8359, 65) + buf_set_byte(b, 8360, 84) + buf_set_byte(b, 8361, 69) + buf_set_byte(b, 8362, 95) + buf_set_byte(b, 8363, 84) + buf_set_byte(b, 8364, 65) + buf_set_byte(b, 8365, 77) + buf_set_byte(b, 8366, 80) + buf_set_byte(b, 8367, 69) + buf_set_byte(b, 8368, 82) + buf_set_byte(b, 8369, 61) + buf_set_byte(b, 8370, 80) + buf_set_byte(b, 8371, 65) + buf_set_byte(b, 8372, 83) + buf_set_byte(b, 8373, 83) + buf_set_byte(b, 8374, 10) in
  let _s_tamper_fail = buf_set_byte(b, 8384, 73) + buf_set_byte(b, 8385, 78) + buf_set_byte(b, 8386, 84) + buf_set_byte(b, 8387, 69) + buf_set_byte(b, 8388, 71) + buf_set_byte(b, 8389, 82) + buf_set_byte(b, 8390, 65) + buf_set_byte(b, 8391, 84) + buf_set_byte(b, 8392, 73) + buf_set_byte(b, 8393, 79) + buf_set_byte(b, 8394, 78) + buf_set_byte(b, 8395, 95) + buf_set_byte(b, 8396, 67) + buf_set_byte(b, 8397, 95) + buf_set_byte(b, 8398, 67) + buf_set_byte(b, 8399, 76) + buf_set_byte(b, 8400, 79) + buf_set_byte(b, 8401, 83) + buf_set_byte(b, 8402, 85) + buf_set_byte(b, 8403, 82) + buf_set_byte(b, 8404, 69) + buf_set_byte(b, 8405, 95) + buf_set_byte(b, 8406, 71) + buf_set_byte(b, 8407, 65) + buf_set_byte(b, 8408, 84) + buf_set_byte(b, 8409, 69) + buf_set_byte(b, 8410, 95) + buf_set_byte(b, 8411, 84) + buf_set_byte(b, 8412, 65) + buf_set_byte(b, 8413, 77) + buf_set_byte(b, 8414, 80) + buf_set_byte(b, 8415, 69) + buf_set_byte(b, 8416, 82) + buf_set_byte(b, 8417, 61) + buf_set_byte(b, 8418, 70) + buf_set_byte(b, 8419, 65) + buf_set_byte(b, 8420, 73) + buf_set_byte(b, 8421, 76) + buf_set_byte(b, 8422, 10) in
  let _s_usage = buf_set_byte(b, 8432, 117) + buf_set_byte(b, 8433, 115) + buf_set_byte(b, 8434, 97) + buf_set_byte(b, 8435, 103) + buf_set_byte(b, 8436, 101) + buf_set_byte(b, 8437, 58) + buf_set_byte(b, 8438, 32) + buf_set_byte(b, 8439, 105) + buf_set_byte(b, 8440, 110) + buf_set_byte(b, 8441, 116) + buf_set_byte(b, 8442, 101) + buf_set_byte(b, 8443, 103) + buf_set_byte(b, 8444, 114) + buf_set_byte(b, 8445, 97) + buf_set_byte(b, 8446, 116) + buf_set_byte(b, 8447, 105) + buf_set_byte(b, 8448, 111) + buf_set_byte(b, 8449, 110) + buf_set_byte(b, 8450, 95) + buf_set_byte(b, 8451, 99) + buf_set_byte(b, 8452, 95) + buf_set_byte(b, 8453, 99) + buf_set_byte(b, 8454, 108) + buf_set_byte(b, 8455, 111) + buf_set_byte(b, 8456, 115) + buf_set_byte(b, 8457, 117) + buf_set_byte(b, 8458, 114) + buf_set_byte(b, 8459, 101) + buf_set_byte(b, 8460, 95) + buf_set_byte(b, 8461, 103) + buf_set_byte(b, 8462, 97) + buf_set_byte(b, 8463, 116) + buf_set_byte(b, 8464, 101) + buf_set_byte(b, 8465, 32) + buf_set_byte(b, 8466, 45) + buf_set_byte(b, 8467, 45) + buf_set_byte(b, 8468, 115) + buf_set_byte(b, 8469, 101) + buf_set_byte(b, 8470, 108) + buf_set_byte(b, 8471, 102) + buf_set_byte(b, 8472, 116) + buf_set_byte(b, 8473, 101) + buf_set_byte(b, 8474, 115) + buf_set_byte(b, 8475, 116) + buf_set_byte(b, 8476, 124) + buf_set_byte(b, 8477, 45) + buf_set_byte(b, 8478, 45) + buf_set_byte(b, 8479, 118) + buf_set_byte(b, 8480, 101) + buf_set_byte(b, 8481, 114) + buf_set_byte(b, 8482, 105) + buf_set_byte(b, 8483, 102) + buf_set_byte(b, 8484, 121) + buf_set_byte(b, 8485, 45) + buf_set_byte(b, 8486, 97) + buf_set_byte(b, 8487, 108) + buf_set_byte(b, 8488, 108) + buf_set_byte(b, 8489, 124) + buf_set_byte(b, 8490, 45) + buf_set_byte(b, 8491, 45) + buf_set_byte(b, 8492, 116) + buf_set_byte(b, 8493, 97) + buf_set_byte(b, 8494, 109) + buf_set_byte(b, 8495, 112) + buf_set_byte(b, 8496, 101) + buf_set_byte(b, 8497, 114) + buf_set_byte(b, 8498, 45) + buf_set_byte(b, 8499, 116) + buf_set_byte(b, 8500, 101) + buf_set_byte(b, 8501, 115) + buf_set_byte(b, 8502, 116) + buf_set_byte(b, 8503, 10) in
  let _s_arg_selftest = buf_set_byte(b, 8512, 45) + buf_set_byte(b, 8513, 45) + buf_set_byte(b, 8514, 115) + buf_set_byte(b, 8515, 101) + buf_set_byte(b, 8516, 108) + buf_set_byte(b, 8517, 102) + buf_set_byte(b, 8518, 116) + buf_set_byte(b, 8519, 101) + buf_set_byte(b, 8520, 115) + buf_set_byte(b, 8521, 116) + buf_set_byte(b, 8522, 0) in
  let _s_core1 = buf_set_byte(b, 8528, 105) + buf_set_byte(b, 8529, 110) + buf_set_byte(b, 8530, 116) + buf_set_byte(b, 8531, 101) + buf_set_byte(b, 8532, 103) + buf_set_byte(b, 8533, 114) + buf_set_byte(b, 8534, 97) + buf_set_byte(b, 8535, 116) + buf_set_byte(b, 8536, 105) + buf_set_byte(b, 8537, 111) + buf_set_byte(b, 8538, 110) + buf_set_byte(b, 8539, 47) + buf_set_byte(b, 8540, 110) + buf_set_byte(b, 8541, 97) + buf_set_byte(b, 8542, 116) + buf_set_byte(b, 8543, 105) + buf_set_byte(b, 8544, 118) + buf_set_byte(b, 8545, 101) + buf_set_byte(b, 8546, 45) + buf_set_byte(b, 8547, 104) + buf_set_byte(b, 8548, 116) + buf_set_byte(b, 8549, 116) + buf_set_byte(b, 8550, 112) + buf_set_byte(b, 8551, 45) + buf_set_byte(b, 8552, 112) + buf_set_byte(b, 8553, 114) + buf_set_byte(b, 8554, 111) + buf_set_byte(b, 8555, 98) + buf_set_byte(b, 8556, 101) + buf_set_byte(b, 8557, 45) + buf_set_byte(b, 8558, 122) + buf_set_byte(b, 8559, 101) + buf_set_byte(b, 8560, 114) + buf_set_byte(b, 8561, 111) + buf_set_byte(b, 8562, 45) + buf_set_byte(b, 8563, 108) + buf_set_byte(b, 8564, 105) + buf_set_byte(b, 8565, 98) + buf_set_byte(b, 8566, 99) + buf_set_byte(b, 8567, 47) + buf_set_byte(b, 8568, 103) + buf_set_byte(b, 8569, 115) + buf_set_byte(b, 8570, 95) + buf_set_byte(b, 8571, 104) + buf_set_byte(b, 8572, 116) + buf_set_byte(b, 8573, 116) + buf_set_byte(b, 8574, 112) + buf_set_byte(b, 8575, 95) + buf_set_byte(b, 8576, 112) + buf_set_byte(b, 8577, 114) + buf_set_byte(b, 8578, 111) + buf_set_byte(b, 8579, 98) + buf_set_byte(b, 8580, 101) + buf_set_byte(b, 8581, 95) + buf_set_byte(b, 8582, 99) + buf_set_byte(b, 8583, 111) + buf_set_byte(b, 8584, 114) + buf_set_byte(b, 8585, 101) + buf_set_byte(b, 8586, 46) + buf_set_byte(b, 8587, 101) + buf_set_byte(b, 8588, 108) + buf_set_byte(b, 8589, 102) + buf_set_byte(b, 8590, 0) in
  let _s_core2 = buf_set_byte(b, 8592, 105) + buf_set_byte(b, 8593, 110) + buf_set_byte(b, 8594, 116) + buf_set_byte(b, 8595, 101) + buf_set_byte(b, 8596, 103) + buf_set_byte(b, 8597, 114) + buf_set_byte(b, 8598, 97) + buf_set_byte(b, 8599, 116) + buf_set_byte(b, 8600, 105) + buf_set_byte(b, 8601, 111) + buf_set_byte(b, 8602, 110) + buf_set_byte(b, 8603, 47) + buf_set_byte(b, 8604, 110) + buf_set_byte(b, 8605, 97) + buf_set_byte(b, 8606, 116) + buf_set_byte(b, 8607, 105) + buf_set_byte(b, 8608, 118) + buf_set_byte(b, 8609, 101) + buf_set_byte(b, 8610, 45) + buf_set_byte(b, 8611, 104) + buf_set_byte(b, 8612, 116) + buf_set_byte(b, 8613, 116) + buf_set_byte(b, 8614, 112) + buf_set_byte(b, 8615, 115) + buf_set_byte(b, 8616, 45) + buf_set_byte(b, 8617, 99) + buf_set_byte(b, 8618, 108) + buf_set_byte(b, 8619, 105) + buf_set_byte(b, 8620, 101) + buf_set_byte(b, 8621, 110) + buf_set_byte(b, 8622, 116) + buf_set_byte(b, 8623, 45) + buf_set_byte(b, 8624, 122) + buf_set_byte(b, 8625, 101) + buf_set_byte(b, 8626, 114) + buf_set_byte(b, 8627, 111) + buf_set_byte(b, 8628, 45) + buf_set_byte(b, 8629, 108) + buf_set_byte(b, 8630, 105) + buf_set_byte(b, 8631, 98) + buf_set_byte(b, 8632, 99) + buf_set_byte(b, 8633, 47) + buf_set_byte(b, 8634, 103) + buf_set_byte(b, 8635, 115) + buf_set_byte(b, 8636, 95) + buf_set_byte(b, 8637, 100) + buf_set_byte(b, 8638, 110) + buf_set_byte(b, 8639, 115) + buf_set_byte(b, 8640, 95) + buf_set_byte(b, 8641, 120) + buf_set_byte(b, 8642, 53) + buf_set_byte(b, 8643, 48) + buf_set_byte(b, 8644, 57) + buf_set_byte(b, 8645, 95) + buf_set_byte(b, 8646, 99) + buf_set_byte(b, 8647, 111) + buf_set_byte(b, 8648, 114) + buf_set_byte(b, 8649, 101) + buf_set_byte(b, 8650, 46) + buf_set_byte(b, 8651, 101) + buf_set_byte(b, 8652, 108) + buf_set_byte(b, 8653, 102) + buf_set_byte(b, 8654, 0) in
  let _s_core3 = buf_set_byte(b, 8656, 105) + buf_set_byte(b, 8657, 110) + buf_set_byte(b, 8658, 116) + buf_set_byte(b, 8659, 101) + buf_set_byte(b, 8660, 103) + buf_set_byte(b, 8661, 114) + buf_set_byte(b, 8662, 97) + buf_set_byte(b, 8663, 116) + buf_set_byte(b, 8664, 105) + buf_set_byte(b, 8665, 111) + buf_set_byte(b, 8666, 110) + buf_set_byte(b, 8667, 47) + buf_set_byte(b, 8668, 110) + buf_set_byte(b, 8669, 97) + buf_set_byte(b, 8670, 116) + buf_set_byte(b, 8671, 105) + buf_set_byte(b, 8672, 118) + buf_set_byte(b, 8673, 101) + buf_set_byte(b, 8674, 45) + buf_set_byte(b, 8675, 104) + buf_set_byte(b, 8676, 116) + buf_set_byte(b, 8677, 116) + buf_set_byte(b, 8678, 112) + buf_set_byte(b, 8679, 115) + buf_set_byte(b, 8680, 45) + buf_set_byte(b, 8681, 99) + buf_set_byte(b, 8682, 108) + buf_set_byte(b, 8683, 105) + buf_set_byte(b, 8684, 101) + buf_set_byte(b, 8685, 110) + buf_set_byte(b, 8686, 116) + buf_set_byte(b, 8687, 45) + buf_set_byte(b, 8688, 122) + buf_set_byte(b, 8689, 101) + buf_set_byte(b, 8690, 114) + buf_set_byte(b, 8691, 111) + buf_set_byte(b, 8692, 45) + buf_set_byte(b, 8693, 108) + buf_set_byte(b, 8694, 105) + buf_set_byte(b, 8695, 98) + buf_set_byte(b, 8696, 99) + buf_set_byte(b, 8697, 47) + buf_set_byte(b, 8698, 103) + buf_set_byte(b, 8699, 115) + buf_set_byte(b, 8700, 95) + buf_set_byte(b, 8701, 104) + buf_set_byte(b, 8702, 116) + buf_set_byte(b, 8703, 116) + buf_set_byte(b, 8704, 112) + buf_set_byte(b, 8705, 115) + buf_set_byte(b, 8706, 95) + buf_set_byte(b, 8707, 99) + buf_set_byte(b, 8708, 108) + buf_set_byte(b, 8709, 105) + buf_set_byte(b, 8710, 101) + buf_set_byte(b, 8711, 110) + buf_set_byte(b, 8712, 116) + buf_set_byte(b, 8713, 95) + buf_set_byte(b, 8714, 99) + buf_set_byte(b, 8715, 111) + buf_set_byte(b, 8716, 114) + buf_set_byte(b, 8717, 101) + buf_set_byte(b, 8718, 46) + buf_set_byte(b, 8719, 101) + buf_set_byte(b, 8720, 108) + buf_set_byte(b, 8721, 102) + buf_set_byte(b, 8722, 0) in
  let _s_core4 = buf_set_byte(b, 8736, 105) + buf_set_byte(b, 8737, 110) + buf_set_byte(b, 8738, 116) + buf_set_byte(b, 8739, 101) + buf_set_byte(b, 8740, 103) + buf_set_byte(b, 8741, 114) + buf_set_byte(b, 8742, 97) + buf_set_byte(b, 8743, 116) + buf_set_byte(b, 8744, 105) + buf_set_byte(b, 8745, 111) + buf_set_byte(b, 8746, 110) + buf_set_byte(b, 8747, 47) + buf_set_byte(b, 8748, 110) + buf_set_byte(b, 8749, 97) + buf_set_byte(b, 8750, 116) + buf_set_byte(b, 8751, 105) + buf_set_byte(b, 8752, 118) + buf_set_byte(b, 8753, 101) + buf_set_byte(b, 8754, 45) + buf_set_byte(b, 8755, 104) + buf_set_byte(b, 8756, 116) + buf_set_byte(b, 8757, 116) + buf_set_byte(b, 8758, 112) + buf_set_byte(b, 8759, 115) + buf_set_byte(b, 8760, 45) + buf_set_byte(b, 8761, 99) + buf_set_byte(b, 8762, 108) + buf_set_byte(b, 8763, 105) + buf_set_byte(b, 8764, 101) + buf_set_byte(b, 8765, 110) + buf_set_byte(b, 8766, 116) + buf_set_byte(b, 8767, 45) + buf_set_byte(b, 8768, 122) + buf_set_byte(b, 8769, 101) + buf_set_byte(b, 8770, 114) + buf_set_byte(b, 8771, 111) + buf_set_byte(b, 8772, 45) + buf_set_byte(b, 8773, 108) + buf_set_byte(b, 8774, 105) + buf_set_byte(b, 8775, 98) + buf_set_byte(b, 8776, 99) + buf_set_byte(b, 8777, 47) + buf_set_byte(b, 8778, 103) + buf_set_byte(b, 8779, 115) + buf_set_byte(b, 8780, 95) + buf_set_byte(b, 8781, 104) + buf_set_byte(b, 8782, 116) + buf_set_byte(b, 8783, 116) + buf_set_byte(b, 8784, 112) + buf_set_byte(b, 8785, 115) + buf_set_byte(b, 8786, 95) + buf_set_byte(b, 8787, 102) + buf_set_byte(b, 8788, 101) + buf_set_byte(b, 8789, 116) + buf_set_byte(b, 8790, 99) + buf_set_byte(b, 8791, 104) + buf_set_byte(b, 8792, 95) + buf_set_byte(b, 8793, 99) + buf_set_byte(b, 8794, 111) + buf_set_byte(b, 8795, 114) + buf_set_byte(b, 8796, 101) + buf_set_byte(b, 8797, 46) + buf_set_byte(b, 8798, 101) + buf_set_byte(b, 8799, 108) + buf_set_byte(b, 8800, 102) + buf_set_byte(b, 8801, 0) in
  let _s_core5 = buf_set_byte(b, 8816, 105) + buf_set_byte(b, 8817, 110) + buf_set_byte(b, 8818, 116) + buf_set_byte(b, 8819, 101) + buf_set_byte(b, 8820, 103) + buf_set_byte(b, 8821, 114) + buf_set_byte(b, 8822, 97) + buf_set_byte(b, 8823, 116) + buf_set_byte(b, 8824, 105) + buf_set_byte(b, 8825, 111) + buf_set_byte(b, 8826, 110) + buf_set_byte(b, 8827, 47) + buf_set_byte(b, 8828, 110) + buf_set_byte(b, 8829, 97) + buf_set_byte(b, 8830, 116) + buf_set_byte(b, 8831, 105) + buf_set_byte(b, 8832, 118) + buf_set_byte(b, 8833, 101) + buf_set_byte(b, 8834, 45) + buf_set_byte(b, 8835, 109) + buf_set_byte(b, 8836, 97) + buf_set_byte(b, 8837, 105) + buf_set_byte(b, 8838, 108) + buf_set_byte(b, 8839, 45) + buf_set_byte(b, 8840, 112) + buf_set_byte(b, 8841, 114) + buf_set_byte(b, 8842, 111) + buf_set_byte(b, 8843, 116) + buf_set_byte(b, 8844, 111) + buf_set_byte(b, 8845, 45) + buf_set_byte(b, 8846, 122) + buf_set_byte(b, 8847, 101) + buf_set_byte(b, 8848, 114) + buf_set_byte(b, 8849, 111) + buf_set_byte(b, 8850, 45) + buf_set_byte(b, 8851, 108) + buf_set_byte(b, 8852, 105) + buf_set_byte(b, 8853, 98) + buf_set_byte(b, 8854, 99) + buf_set_byte(b, 8855, 47) + buf_set_byte(b, 8856, 103) + buf_set_byte(b, 8857, 115) + buf_set_byte(b, 8858, 95) + buf_set_byte(b, 8859, 105) + buf_set_byte(b, 8860, 109) + buf_set_byte(b, 8861, 97) + buf_set_byte(b, 8862, 112) + buf_set_byte(b, 8863, 95) + buf_set_byte(b, 8864, 112) + buf_set_byte(b, 8865, 114) + buf_set_byte(b, 8866, 111) + buf_set_byte(b, 8867, 116) + buf_set_byte(b, 8868, 111) + buf_set_byte(b, 8869, 95) + buf_set_byte(b, 8870, 99) + buf_set_byte(b, 8871, 111) + buf_set_byte(b, 8872, 114) + buf_set_byte(b, 8873, 101) + buf_set_byte(b, 8874, 46) + buf_set_byte(b, 8875, 101) + buf_set_byte(b, 8876, 108) + buf_set_byte(b, 8877, 102) + buf_set_byte(b, 8878, 0) in
  let _s_core6 = buf_set_byte(b, 8880, 105) + buf_set_byte(b, 8881, 110) + buf_set_byte(b, 8882, 116) + buf_set_byte(b, 8883, 101) + buf_set_byte(b, 8884, 103) + buf_set_byte(b, 8885, 114) + buf_set_byte(b, 8886, 97) + buf_set_byte(b, 8887, 116) + buf_set_byte(b, 8888, 105) + buf_set_byte(b, 8889, 111) + buf_set_byte(b, 8890, 110) + buf_set_byte(b, 8891, 47) + buf_set_byte(b, 8892, 110) + buf_set_byte(b, 8893, 97) + buf_set_byte(b, 8894, 116) + buf_set_byte(b, 8895, 105) + buf_set_byte(b, 8896, 118) + buf_set_byte(b, 8897, 101) + buf_set_byte(b, 8898, 45) + buf_set_byte(b, 8899, 109) + buf_set_byte(b, 8900, 97) + buf_set_byte(b, 8901, 105) + buf_set_byte(b, 8902, 108) + buf_set_byte(b, 8903, 45) + buf_set_byte(b, 8904, 112) + buf_set_byte(b, 8905, 114) + buf_set_byte(b, 8906, 111) + buf_set_byte(b, 8907, 116) + buf_set_byte(b, 8908, 111) + buf_set_byte(b, 8909, 45) + buf_set_byte(b, 8910, 122) + buf_set_byte(b, 8911, 101) + buf_set_byte(b, 8912, 114) + buf_set_byte(b, 8913, 111) + buf_set_byte(b, 8914, 45) + buf_set_byte(b, 8915, 108) + buf_set_byte(b, 8916, 105) + buf_set_byte(b, 8917, 98) + buf_set_byte(b, 8918, 99) + buf_set_byte(b, 8919, 47) + buf_set_byte(b, 8920, 103) + buf_set_byte(b, 8921, 115) + buf_set_byte(b, 8922, 95) + buf_set_byte(b, 8923, 115) + buf_set_byte(b, 8924, 109) + buf_set_byte(b, 8925, 116) + buf_set_byte(b, 8926, 112) + buf_set_byte(b, 8927, 95) + buf_set_byte(b, 8928, 112) + buf_set_byte(b, 8929, 114) + buf_set_byte(b, 8930, 111) + buf_set_byte(b, 8931, 116) + buf_set_byte(b, 8932, 111) + buf_set_byte(b, 8933, 95) + buf_set_byte(b, 8934, 99) + buf_set_byte(b, 8935, 111) + buf_set_byte(b, 8936, 114) + buf_set_byte(b, 8937, 101) + buf_set_byte(b, 8938, 46) + buf_set_byte(b, 8939, 101) + buf_set_byte(b, 8940, 108) + buf_set_byte(b, 8941, 102) + buf_set_byte(b, 8942, 0) in
  let _s_man1 = buf_set_byte(b, 8944, 105) + buf_set_byte(b, 8945, 110) + buf_set_byte(b, 8946, 116) + buf_set_byte(b, 8947, 101) + buf_set_byte(b, 8948, 103) + buf_set_byte(b, 8949, 114) + buf_set_byte(b, 8950, 97) + buf_set_byte(b, 8951, 116) + buf_set_byte(b, 8952, 105) + buf_set_byte(b, 8953, 111) + buf_set_byte(b, 8954, 110) + buf_set_byte(b, 8955, 47) + buf_set_byte(b, 8956, 110) + buf_set_byte(b, 8957, 97) + buf_set_byte(b, 8958, 116) + buf_set_byte(b, 8959, 105) + buf_set_byte(b, 8960, 118) + buf_set_byte(b, 8961, 101) + buf_set_byte(b, 8962, 45) + buf_set_byte(b, 8963, 104) + buf_set_byte(b, 8964, 116) + buf_set_byte(b, 8965, 116) + buf_set_byte(b, 8966, 112) + buf_set_byte(b, 8967, 45) + buf_set_byte(b, 8968, 112) + buf_set_byte(b, 8969, 114) + buf_set_byte(b, 8970, 111) + buf_set_byte(b, 8971, 98) + buf_set_byte(b, 8972, 101) + buf_set_byte(b, 8973, 45) + buf_set_byte(b, 8974, 122) + buf_set_byte(b, 8975, 101) + buf_set_byte(b, 8976, 114) + buf_set_byte(b, 8977, 111) + buf_set_byte(b, 8978, 45) + buf_set_byte(b, 8979, 108) + buf_set_byte(b, 8980, 105) + buf_set_byte(b, 8981, 98) + buf_set_byte(b, 8982, 99) + buf_set_byte(b, 8983, 47) + buf_set_byte(b, 8984, 83) + buf_set_byte(b, 8985, 72) + buf_set_byte(b, 8986, 65) + buf_set_byte(b, 8987, 50) + buf_set_byte(b, 8988, 53) + buf_set_byte(b, 8989, 54) + buf_set_byte(b, 8990, 83) + buf_set_byte(b, 8991, 85) + buf_set_byte(b, 8992, 77) + buf_set_byte(b, 8993, 83) + buf_set_byte(b, 8994, 0) in
  let _s_man2 = buf_set_byte(b, 9008, 105) + buf_set_byte(b, 9009, 110) + buf_set_byte(b, 9010, 116) + buf_set_byte(b, 9011, 101) + buf_set_byte(b, 9012, 103) + buf_set_byte(b, 9013, 114) + buf_set_byte(b, 9014, 97) + buf_set_byte(b, 9015, 116) + buf_set_byte(b, 9016, 105) + buf_set_byte(b, 9017, 111) + buf_set_byte(b, 9018, 110) + buf_set_byte(b, 9019, 47) + buf_set_byte(b, 9020, 110) + buf_set_byte(b, 9021, 97) + buf_set_byte(b, 9022, 116) + buf_set_byte(b, 9023, 105) + buf_set_byte(b, 9024, 118) + buf_set_byte(b, 9025, 101) + buf_set_byte(b, 9026, 45) + buf_set_byte(b, 9027, 104) + buf_set_byte(b, 9028, 116) + buf_set_byte(b, 9029, 116) + buf_set_byte(b, 9030, 112) + buf_set_byte(b, 9031, 115) + buf_set_byte(b, 9032, 45) + buf_set_byte(b, 9033, 99) + buf_set_byte(b, 9034, 108) + buf_set_byte(b, 9035, 105) + buf_set_byte(b, 9036, 101) + buf_set_byte(b, 9037, 110) + buf_set_byte(b, 9038, 116) + buf_set_byte(b, 9039, 45) + buf_set_byte(b, 9040, 122) + buf_set_byte(b, 9041, 101) + buf_set_byte(b, 9042, 114) + buf_set_byte(b, 9043, 111) + buf_set_byte(b, 9044, 45) + buf_set_byte(b, 9045, 108) + buf_set_byte(b, 9046, 105) + buf_set_byte(b, 9047, 98) + buf_set_byte(b, 9048, 99) + buf_set_byte(b, 9049, 47) + buf_set_byte(b, 9050, 83) + buf_set_byte(b, 9051, 72) + buf_set_byte(b, 9052, 65) + buf_set_byte(b, 9053, 50) + buf_set_byte(b, 9054, 53) + buf_set_byte(b, 9055, 54) + buf_set_byte(b, 9056, 83) + buf_set_byte(b, 9057, 85) + buf_set_byte(b, 9058, 77) + buf_set_byte(b, 9059, 83) + buf_set_byte(b, 9060, 0) in
  let _s_man3 = buf_set_byte(b, 9072, 105) + buf_set_byte(b, 9073, 110) + buf_set_byte(b, 9074, 116) + buf_set_byte(b, 9075, 101) + buf_set_byte(b, 9076, 103) + buf_set_byte(b, 9077, 114) + buf_set_byte(b, 9078, 97) + buf_set_byte(b, 9079, 116) + buf_set_byte(b, 9080, 105) + buf_set_byte(b, 9081, 111) + buf_set_byte(b, 9082, 110) + buf_set_byte(b, 9083, 47) + buf_set_byte(b, 9084, 110) + buf_set_byte(b, 9085, 97) + buf_set_byte(b, 9086, 116) + buf_set_byte(b, 9087, 105) + buf_set_byte(b, 9088, 118) + buf_set_byte(b, 9089, 101) + buf_set_byte(b, 9090, 45) + buf_set_byte(b, 9091, 109) + buf_set_byte(b, 9092, 97) + buf_set_byte(b, 9093, 105) + buf_set_byte(b, 9094, 108) + buf_set_byte(b, 9095, 45) + buf_set_byte(b, 9096, 112) + buf_set_byte(b, 9097, 114) + buf_set_byte(b, 9098, 111) + buf_set_byte(b, 9099, 116) + buf_set_byte(b, 9100, 111) + buf_set_byte(b, 9101, 45) + buf_set_byte(b, 9102, 122) + buf_set_byte(b, 9103, 101) + buf_set_byte(b, 9104, 114) + buf_set_byte(b, 9105, 111) + buf_set_byte(b, 9106, 45) + buf_set_byte(b, 9107, 108) + buf_set_byte(b, 9108, 105) + buf_set_byte(b, 9109, 98) + buf_set_byte(b, 9110, 99) + buf_set_byte(b, 9111, 47) + buf_set_byte(b, 9112, 83) + buf_set_byte(b, 9113, 72) + buf_set_byte(b, 9114, 65) + buf_set_byte(b, 9115, 50) + buf_set_byte(b, 9116, 53) + buf_set_byte(b, 9117, 54) + buf_set_byte(b, 9118, 83) + buf_set_byte(b, 9119, 85) + buf_set_byte(b, 9120, 77) + buf_set_byte(b, 9121, 83) + buf_set_byte(b, 9122, 0) in
  let _s_bad_path = buf_set_byte(b, 9136, 105) + buf_set_byte(b, 9137, 110) + buf_set_byte(b, 9138, 116) + buf_set_byte(b, 9139, 101) + buf_set_byte(b, 9140, 103) + buf_set_byte(b, 9141, 114) + buf_set_byte(b, 9142, 97) + buf_set_byte(b, 9143, 116) + buf_set_byte(b, 9144, 105) + buf_set_byte(b, 9145, 111) + buf_set_byte(b, 9146, 110) + buf_set_byte(b, 9147, 47) + buf_set_byte(b, 9148, 95) + buf_set_byte(b, 9149, 95) + buf_set_byte(b, 9150, 110) + buf_set_byte(b, 9151, 111) + buf_set_byte(b, 9152, 110) + buf_set_byte(b, 9153, 101) + buf_set_byte(b, 9154, 120) + buf_set_byte(b, 9155, 105) + buf_set_byte(b, 9156, 115) + buf_set_byte(b, 9157, 116) + buf_set_byte(b, 9158, 101) + buf_set_byte(b, 9159, 110) + buf_set_byte(b, 9160, 116) + buf_set_byte(b, 9161, 95) + buf_set_byte(b, 9162, 116) + buf_set_byte(b, 9163, 97) + buf_set_byte(b, 9164, 109) + buf_set_byte(b, 9165, 112) + buf_set_byte(b, 9166, 101) + buf_set_byte(b, 9167, 114) + buf_set_byte(b, 9168, 95) + buf_set_byte(b, 9169, 112) + buf_set_byte(b, 9170, 114) + buf_set_byte(b, 9171, 111) + buf_set_byte(b, 9172, 98) + buf_set_byte(b, 9173, 101) + buf_set_byte(b, 9174, 95) + buf_set_byte(b, 9175, 95) + buf_set_byte(b, 9176, 46) + buf_set_byte(b, 9177, 101) + buf_set_byte(b, 9178, 108) + buf_set_byte(b, 9179, 102) + buf_set_byte(b, 9180, 0) in
  (_s_selftest_ok + _s_verify_ok + _s_verify_fail + _s_tamper_ok + _s_tamper_fail + _s_usage + _s_arg_selftest + _s_core1 + _s_core2 + _s_core3 + _s_core4 + _s_core5 + _s_core6 + _s_man1 + _s_man2 + _s_man3 + _s_bad_path) != 999999999 ? b : b;

fn mask_all_ok(c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  let m = (c1 == 1 ? 1 : 0) | (c2 == 1 ? 2 : 0) | (c3 == 1 ? 4 : 0)
        | (c4 == 1 ? 8 : 0) | (c5 == 1 ? 16 : 0) | (c6 == 1 ? 32 : 0) in
  m == 63 ? 1 : 0;

effect(openat, read, close)
fn check_elf_magic(b:int, path_off:int) -> int =
  let fd = fx_open_ro(b + path_off) in
  fd < 0 ? 0 : (
    let nr = fx_read(fd, b + 1024, 4) in
    let cl = fx_close(fd) in
    (nr == 4 && cl == 0
     && buf_byte(b, 1024) == 127
     && buf_byte(b, 1025) == 69
     && buf_byte(b, 1026) == 76
     && buf_byte(b, 1027) == 70) ? 1 : 0
  );

effect(openat, read, close)
fn check_manifest_nonempty(b:int, path_off:int) -> int =
  let fd = fx_open_ro(b + path_off) in
  fd < 0 ? 0 : (
    let nr = fx_read(fd, b + 1024, 64) in
    let cl = fx_close(fd) in
    (nr >= 32 && cl == 0) ? 1 : 0
  );

effect(close, proc, exit_group)
fn spawn_selftest(b:int, path_off:int) -> int =
  let z0 = wr64(b, 512, b + path_off) in
  let z1 = z0 != 999999999 ? wr64(b, 520, b + 8512) : 0 in
  let z2 = z1 != 999999999 ? wr64(b, 528, 0) : 0 in
  let z3 = z2 != 999999999 ? wr64(b, 560, 0) : 0 in
  let z4 = z3 != 999999999 ? wr64(b, 576, 0) : 0 in
  let pid = z4 != 999999999 ? fx_fork() : (0 - 1) in
  pid < 0 ? 0 : (
    pid == 0 ? (
      let d0 = fx_close(0) in
      let d1 = d0 != 999999999 ? fx_close(1) : 0 in
      let d2 = d1 != 999999999 ? fx_close(2) : 0 in
      let ex = d2 != 999999999 ? fx_execve(b + path_off, b + 512, b + 560) : 0 in
      ex != 999999999 ? fx_exit(127) : 127
    ) : (
      let wr = fx_wait4(pid, b + 576) in
      let st = wr == pid ? (buf_byte(b, 576) | (buf_byte(b, 577) << 8)) : 255 in
      st == 0 ? 1 : 0
    )
  );

effect(openat, read, close, proc, exit_group)
fn verify_one_core(b:int, path_off:int) -> int =
  let e = check_elf_magic(b, path_off) in
  e == 0 ? 0 : spawn_selftest(b, path_off);

effect(write)
fn cmd_selftest(b:int) -> int =
  let t1 = mask_all_ok(1, 1, 1, 1, 1, 1) == 1 ? 1 : 0 in
  let t2 = mask_all_ok(1, 1, 1, 1, 1, 0) == 0 ? 1 : 0 in
  let t3 = mask_all_ok(0, 1, 1, 1, 1, 1) == 0 ? 1 : 0 in
  let ok = (t1 + t2 + t3) == 3 ? 1 : 0 in
  ok == 1 ? (
    let _w = fx_write(1, b + 8192, 41) in
    _w >= 0 ? 0 : 1
  ) : 1;

effect(openat, read, write, close, proc, exit_group)
fn cmd_verify_all(b:int) -> int =
  let m1 = check_manifest_nonempty(b, 8944) in
  let m2 = check_manifest_nonempty(b, 9008) in
  let m3 = check_manifest_nonempty(b, 9072) in
  let c1 = verify_one_core(b, 8528) in
  let c2 = verify_one_core(b, 8592) in
  let c3 = verify_one_core(b, 8656) in
  let c4 = verify_one_core(b, 8736) in
  let c5 = verify_one_core(b, 8816) in
  let c6 = verify_one_core(b, 8880) in
  let ok = ((m1 + m2 + m3) == 3 && mask_all_ok(c1, c2, c3, c4, c5, c6) == 1) ? 1 : 0 in
  ok == 1 ? (
    let _w = fx_write(1, b + 8240, 56) in
    _w >= 0 ? 0 : 1
  ) : (
    let _w = fx_write(2, b + 8304, 32) in
    _w >= 0 ? 1 : 1
  );

effect(openat, read, write, close, proc, exit_group)
fn cmd_tamper_test(b:int) -> int =
  let bad = check_elf_magic(b, 9136) in
  bad == 0 ? (
    let _w = fx_write(1, b + 8336, 39) in
    _w >= 0 ? 0 : 1
  ) : (
    let _w = fx_write(2, b + 8384, 39) in
    _w >= 0 ? 1 : 1
  );

effect(write)
fn wr_usage(b:int) -> int =
  let _w = fx_write(2, b + 8432, 72) in
  _w >= 0 ? 2 : 2;

effect(openat, read, write, close, proc, exit_group)
fn dispatch(b:int, argc:int) -> int =
  argc != 2 ? wr_usage(b) : (
    let c0 = cli_argv_byte(1, 0) in
    let c2 = cli_argv_byte(1, 2) in
    let r0 = (c0 == 45 && c2 == 115 && cli_argv_byte(1, 9) == 116 && cli_argv_byte(1, 10) == 0) ? cmd_selftest(b) : (0 - 1) in
    let r1 = r0 >= 0 ? r0 : ((c0 == 45 && c2 == 118 && cli_argv_byte(1, 11) == 108 && cli_argv_byte(1, 12) == 0) ? cmd_verify_all(b) : (0 - 1)) in
    let r2 = r1 >= 0 ? r1 : ((c0 == 45 && c2 == 116 && cli_argv_byte(1, 12) == 116 && cli_argv_byte(1, 13) == 0) ? cmd_tamper_test(b) : (0 - 1)) in
    r2 >= 0 ? r2 : wr_usage(b)
  );

effect(mmap, openat, read, write, close, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
