// x86-64 hardware projections of the canonical SHA-256 chaining and
// AES-256 expanded-key CTR entries. The regular GS record kernel remains
// the fallback. All memory coordinates are fixed by their region ABI.
// -1: unsigned imm32, -2: rel32. No external assembler is used by GS.
// SHA state lanes are [F,E,B,A] and [H,G,D,C]. Four rolling message
// vectors supply SHA256MSG1/2 and SHA256RNDS2. AES round keys are loaded
// once, with per-word byte order conversion. XMM temporaries are cleared.
/// Emit the x86-64 stub checking buffer bounds before executing a crypto primitive.
fn crypto_region_guard()->ints
  ensures ints_len(result)==23
  = ints(
    184,-1,72,57,198,15,133,-2,72,129,58,-1,15,133,-2,72,131,122,8,0,15,133,-2
  );
/// Emit the x86-64 CPUID probe stub detecting SHA-NI hardware support.
fn crypto_sha_probe()->ints
  ensures ints_len(result)==52
  = ints(
    83,73,137,210,49,192,15,162,131,248,7,15,130,-2,184,1,0,0,0,15,162,247,193,0,
    2,0,0,15,132,-2,184,7,0,0,0,49,201,15,162,247,195,0,0,0,32,15,132,-2,
    91,76,137,210
  );
/// Emit the x86-64 CPUID probe stub detecting AES-NI hardware support.
fn crypto_aes_probe()->ints
  ensures ints_len(result)==30
  = ints(
    83,73,137,210,184,1,0,0,0,15,162,129,225,0,2,0,2,129,249,0,2,0,2,15,
    133,-2,91,76,137,210
  );
/// Emit the x86-64 epilogue restoring callee-saved registers after a CPUID probe.
fn crypto_probe_restore()->ints
  ensures ints_len(result)==6
  = ints(
    91,76,137,210,233,-2
  );
/// Emit the x86-64 sequence loading the initial SHA-256 state digest into XMM registers.
fn crypto_sha_state_setup()->ints
  ensures ints_len(result)==48
  = ints(
    243,15,111,143,0,0,0,0,243,15,111,151,16,0,0,0,102,15,112,201,177,102,15,112,
    210,177,102,15,111,218,102,15,108,217,102,15,109,209,102,15,111,203,243,68,15,111,21,-2
  );
/// Emit the x86-64 prologue preparing pointers, loop counters, and masks for SHA-256.
fn crypto_sha_setup()->ints
  ensures ints_len(result)==58
  = ints(
    243,15,111,143,0,0,0,0,243,15,111,151,16,0,0,0,102,15,112,201,177,102,15,112,
    210,177,102,15,111,218,102,15,108,217,102,15,109,209,102,15,111,203,243,68,15,111,21,-2,
    76,141,135,128,1,0,0,65,185,-1
  );
/// Emit the x86-64 SHA-NI main compression loop over 64-byte message blocks.
fn crypto_sha_loop()->ints
  ensures ints_len(result)==788
  = ints(
    102,15,111,249,102,68,15,111,194,243,65,15,111,152,0,0,0,0,102,65,15,56,0,218,
    243,65,15,111,160,16,0,0,0,102,65,15,56,0,226,243,65,15,111,168,32,0,0,0,
    102,65,15,56,0,234,243,65,15,111,176,48,0,0,0,102,65,15,56,0,242,102,15,111,
    195,102,15,254,135,128,0,0,0,15,56,203,209,102,15,112,192,14,15,56,203,202,102,15,
    111,196,102,15,254,135,144,0,0,0,15,56,203,209,102,15,112,192,14,15,56,203,202,102,
    15,111,197,102,15,254,135,160,0,0,0,15,56,203,209,102,15,112,192,14,15,56,203,202,
    102,15,111,198,102,15,254,135,176,0,0,0,15,56,203,209,102,15,112,192,14,15,56,203,
    202,15,56,204,220,102,68,15,111,206,102,68,15,58,15,205,4,102,65,15,254,217,15,56,
    205,222,102,15,111,195,102,15,254,135,192,0,0,0,15,56,203,209,102,15,112,192,14,15,
    56,203,202,15,56,204,229,102,68,15,111,203,102,68,15,58,15,206,4,102,65,15,254,225,
    15,56,205,227,102,15,111,196,102,15,254,135,208,0,0,0,15,56,203,209,102,15,112,192,
    14,15,56,203,202,15,56,204,238,102,68,15,111,204,102,68,15,58,15,203,4,102,65,15,
    254,233,15,56,205,236,102,15,111,197,102,15,254,135,224,0,0,0,15,56,203,209,102,15,
    112,192,14,15,56,203,202,15,56,204,243,102,68,15,111,205,102,68,15,58,15,204,4,102,
    65,15,254,241,15,56,205,245,102,15,111,198,102,15,254,135,240,0,0,0,15,56,203,209,
    102,15,112,192,14,15,56,203,202,15,56,204,220,102,68,15,111,206,102,68,15,58,15,205,
    4,102,65,15,254,217,15,56,205,222,102,15,111,195,102,15,254,135,0,1,0,0,15,56,
    203,209,102,15,112,192,14,15,56,203,202,15,56,204,229,102,68,15,111,203,102,68,15,58,
    15,206,4,102,65,15,254,225,15,56,205,227,102,15,111,196,102,15,254,135,16,1,0,0,
    15,56,203,209,102,15,112,192,14,15,56,203,202,15,56,204,238,102,68,15,111,204,102,68,
    15,58,15,203,4,102,65,15,254,233,15,56,205,236,102,15,111,197,102,15,254,135,32,1,
    0,0,15,56,203,209,102,15,112,192,14,15,56,203,202,15,56,204,243,102,68,15,111,205,
    102,68,15,58,15,204,4,102,65,15,254,241,15,56,205,245,102,15,111,198,102,15,254,135,
    48,1,0,0,15,56,203,209,102,15,112,192,14,15,56,203,202,15,56,204,220,102,68,15,
    111,206,102,68,15,58,15,205,4,102,65,15,254,217,15,56,205,222,102,15,111,195,102,15,
    254,135,64,1,0,0,15,56,203,209,102,15,112,192,14,15,56,203,202,15,56,204,229,102,
    68,15,111,203,102,68,15,58,15,206,4,102,65,15,254,225,15,56,205,227,102,15,111,196,
    102,15,254,135,80,1,0,0,15,56,203,209,102,15,112,192,14,15,56,203,202,15,56,204,
    238,102,68,15,111,204,102,68,15,58,15,203,4,102,65,15,254,233,15,56,205,236,102,15,
    111,197,102,15,254,135,96,1,0,0,15,56,203,209,102,15,112,192,14,15,56,203,202,15,
    56,204,243,102,68,15,111,205,102,68,15,58,15,204,4,102,65,15,254,241,15,56,205,245,
    102,15,111,198,102,15,254,135,112,1,0,0,15,56,203,209,102,15,112,192,14,15,56,203,
    202,102,15,254,207,102,65,15,254,208,73,131,192,64,65,255,201,15,133,-2
  );
/// Emit the x86-64 epilogue storing the updated SHA-256 digest state back to memory.
fn crypto_sha_finish()->ints
  ensures ints_len(result)==145
  = ints(
    102,15,111,217,102,15,109,218,102,15,112,219,177,102,15,108,202,102,15,112,201,177,243,15,
    127,159,0,0,0,0,243,15,127,143,16,0,0,0,102,15,239,192,243,15,127,135,32,0,
    0,0,243,15,127,135,48,0,0,0,243,15,127,135,64,0,0,0,243,15,127,135,80,0,
    0,0,243,15,127,135,96,0,0,0,243,15,127,135,112,0,0,0,102,15,239,192,102,15,
    239,201,102,15,239,210,102,15,239,219,102,15,239,228,102,15,239,237,102,15,239,246,102,15,
    239,255,102,69,15,239,192,102,69,15,239,201,102,69,15,239,210,49,210,184,1,0,0,0,
    195
  );
/// Emit the x86-64 AES-NI key-schedule expansion prologue for a 128/256-bit key.
fn crypto_aes_setup()->ints
  ensures ints_len(result)==225
  = ints(
    243,68,15,111,61,-2,243,15,111,143,16,0,0,0,102,65,15,56,0,207,243,15,111,151,
    32,0,0,0,102,65,15,56,0,215,243,15,111,159,48,0,0,0,102,65,15,56,0,223,
    243,15,111,167,64,0,0,0,102,65,15,56,0,231,243,15,111,175,80,0,0,0,102,65,
    15,56,0,239,243,15,111,183,96,0,0,0,102,65,15,56,0,247,243,15,111,191,112,0,
    0,0,102,65,15,56,0,255,243,68,15,111,135,128,0,0,0,102,69,15,56,0,199,243,
    68,15,111,143,144,0,0,0,102,69,15,56,0,207,243,68,15,111,151,160,0,0,0,102,
    69,15,56,0,215,243,68,15,111,159,176,0,0,0,102,69,15,56,0,223,243,68,15,111,
    167,192,0,0,0,102,69,15,56,0,231,243,68,15,111,175,208,0,0,0,102,69,15,56,
    0,239,243,68,15,111,183,224,0,0,0,102,69,15,56,0,247,139,143,108,1,0,0,76,
    141,135,160,1,0,0,65,185,-1
  );
/// Emit the x86-64 AES-NI block encryption/decryption round loop.
fn crypto_aes_loop()->ints
  ensures ints_len(result)==141
  = ints(
    255,193,137,143,108,1,0,0,243,15,111,135,96,1,0,0,102,15,239,135,0,0,0,0,
    102,65,15,56,0,199,102,15,56,220,193,102,15,56,220,194,102,15,56,220,195,102,15,56,
    220,196,102,15,56,220,197,102,15,56,220,198,102,15,56,220,199,102,65,15,56,220,192,102,
    65,15,56,220,193,102,65,15,56,220,194,102,65,15,56,220,195,102,65,15,56,220,196,102,
    65,15,56,220,197,102,65,15,56,221,198,102,65,15,56,0,199,102,65,15,239,128,0,0,
    0,0,243,65,15,127,128,0,0,0,0,73,131,192,16,65,255,201,15,133,-2
  );
/// Emit the x86-64 epilogue writing the final AES output block and clearing scratch registers.
fn crypto_aes_finish()->ints
  ensures ints_len(result)==100
  = ints(
    102,15,239,192,243,15,127,135,240,0,0,0,243,15,127,135,0,1,0,0,102,15,239,192,
    102,15,239,201,102,15,239,210,102,15,239,219,102,15,239,228,102,15,239,237,102,15,239,246,
    102,15,239,255,102,69,15,239,192,102,69,15,239,201,102,69,15,239,210,102,69,15,239,219,
    102,69,15,239,228,102,69,15,239,237,102,69,15,239,246,102,69,15,239,255,49,210,184,1,
    0,0,0,195
  );
/// Emit the x86-64 byte-swap helper converting 32-bit words between endiannesses.
fn crypto_word_endian()->ints
  ensures ints_len(result)==16
  = ints(
    3,2,1,0,7,6,5,4,11,10,9,8,15,14,13,12
  );

// Identities bind these particular templates to their full canonical GS
// dependency closures, not just to an entry name. Changed source uses
// ordinary compilation until a corresponding projection is established.
/// Return the pinned SHA-256 identity digest of the emitted SHA-NI stub sequence.
fn crypto_sha_identity()->text ensures result=="cb9e04a64c497ceae6fbf6a5eaa96ff3acd7936bb01d8ef47b31a518fe562df3";
/// Return the pinned SHA-256 identity digest of the emitted AES-NI stub sequence.
fn crypto_aes_identity()->text ensures result=="29e5f112f99f39f07ce19568eaf1bc7667c71e0808a8f5fc24c9fad456878c85";


// Complete AES-GCM projection. Admission precedes all writes. Public
// geometry selects tails; AES uses the source-owned expanded-key law,
// and GHASH is the same binary polynomial in reflected coefficients.
// Internal AES, reflection and multiplication fragments share XMM state.
// An open authenticates the padded ciphertext before any CTR stores.
/// Emit the x86-64 bounds and argument guard stub for AES-GCM operations.
fn crypto_gcm_guard()->ints
  ensures ints_len(result)==30
  = ints(
    72,131,122,8,0,15,133,-2,72,139,2,72,61,255,255,255,63,15,135,-2,72,193,224,2,
    72,57,240,15,133,-2
  );
/// Emit the x86-64 sequence loading the AES-GCM parameter block pointer.
fn crypto_gcm_argument()->ints
  ensures ints_len(result)==16
  = ints(
    72,129,122,-3,-1,15,130,-2,72,129,122,-3,-1,15,135,-2
  );
/// Emit the x86-64 checks validating AAD, payload, nonce, and tag buffer lengths for GCM.
fn crypto_gcm_geometry()->ints
  ensures ints_len(result)==45
  = ints(
    139,66,32,131,192,15,193,232,4,59,66,16,15,133,-2,139,74,40,131,193,15,193,233,4,
    59,74,24,15,133,-2,1,200,141,4,133,104,0,0,0,72,57,2,15,130,-2
  );
/// Emit the x86-64 CPUID probe stub checking AES-NI and PCLMULQDQ support for GCM.
fn crypto_gcm_probe()->ints
  ensures ints_len(result)==30
  = ints(
    83,73,137,210,184,1,0,0,0,15,162,129,225,2,2,0,2,129,249,2,2,0,2,15,
    133,-2,91,76,137,210
  );
/// Emit the x86-64 prologue initializing AES-GCM key schedule, hash subkey H, and J0.
fn crypto_gcm_setup()->ints
  ensures ints_len(result)==102
  = ints(
    83,65,84,65,85,65,86,65,87,68,139,114,32,68,139,122,40,72,141,159,160,1,0,0,
    139,66,16,193,224,4,76,141,36,3,139,66,24,193,224,4,77,141,44,4,243,68,15,111,
    45,-2,243,68,15,111,53,-2,243,68,15,111,61,-2,243,68,15,111,37,-2,72,141,5,-2,
    68,137,241,131,225,15,193,225,4,243,68,15,111,4,8,68,137,249,131,225,15,193,225,4,
    243,68,15,111,12,8
  );
/// Emit the x86-64 sequence zero-padding a partial trailing AAD block for GHASH.
fn crypto_gcm_pad_aad()->ints
  ensures ints_len(result)==31
  = ints(
    76,57,227,15,132,-2,243,65,15,111,132,36,240,255,255,255,102,65,15,219,192,243,65,15,
    127,132,36,240,255,255,255
  );
/// Emit the x86-64 sequence zero-padding a partial trailing ciphertext block for GHASH.
fn crypto_gcm_pad_data()->ints
  ensures ints_len(result)==29
  = ints(
    77,57,236,15,132,-2,243,65,15,111,133,240,255,255,255,102,65,15,219,193,243,65,15,127,
    133,240,255,255,255
  );
/// Emit the x86-64 AES-GCM key expansion and GHASH subkey derivation sequence.
fn crypto_gcm_expand()->ints
  ensures ints_len(result)==746
  = ints(
    243,15,111,135,0,0,0,0,243,15,111,143,16,0,0,0,102,65,15,56,0,197,102,65,
    15,56,0,205,243,15,127,135,0,0,0,0,243,15,127,143,16,0,0,0,102,15,58,223,
    209,1,102,15,112,210,255,102,15,111,216,102,15,115,251,4,102,15,239,195,102,15,115,251,
    4,102,15,239,195,102,15,115,251,4,102,15,239,195,102,15,239,194,243,15,127,135,32,0,
    0,0,102,15,58,223,208,0,102,15,112,210,170,102,15,111,217,102,15,115,251,4,102,15,
    239,203,102,15,115,251,4,102,15,239,203,102,15,115,251,4,102,15,239,203,102,15,239,202,
    243,15,127,143,48,0,0,0,102,15,58,223,209,2,102,15,112,210,255,102,15,111,216,102,
    15,115,251,4,102,15,239,195,102,15,115,251,4,102,15,239,195,102,15,115,251,4,102,15,
    239,195,102,15,239,194,243,15,127,135,64,0,0,0,102,15,58,223,208,0,102,15,112,210,
    170,102,15,111,217,102,15,115,251,4,102,15,239,203,102,15,115,251,4,102,15,239,203,102,
    15,115,251,4,102,15,239,203,102,15,239,202,243,15,127,143,80,0,0,0,102,15,58,223,
    209,4,102,15,112,210,255,102,15,111,216,102,15,115,251,4,102,15,239,195,102,15,115,251,
    4,102,15,239,195,102,15,115,251,4,102,15,239,195,102,15,239,194,243,15,127,135,96,0,
    0,0,102,15,58,223,208,0,102,15,112,210,170,102,15,111,217,102,15,115,251,4,102,15,
    239,203,102,15,115,251,4,102,15,239,203,102,15,115,251,4,102,15,239,203,102,15,239,202,
    243,15,127,143,112,0,0,0,102,15,58,223,209,8,102,15,112,210,255,102,15,111,216,102,
    15,115,251,4,102,15,239,195,102,15,115,251,4,102,15,239,195,102,15,115,251,4,102,15,
    239,195,102,15,239,194,243,15,127,135,128,0,0,0,102,15,58,223,208,0,102,15,112,210,
    170,102,15,111,217,102,15,115,251,4,102,15,239,203,102,15,115,251,4,102,15,239,203,102,
    15,115,251,4,102,15,239,203,102,15,239,202,243,15,127,143,144,0,0,0,102,15,58,223,
    209,16,102,15,112,210,255,102,15,111,216,102,15,115,251,4,102,15,239,195,102,15,115,251,
    4,102,15,239,195,102,15,115,251,4,102,15,239,195,102,15,239,194,243,15,127,135,160,0,
    0,0,102,15,58,223,208,0,102,15,112,210,170,102,15,111,217,102,15,115,251,4,102,15,
    239,203,102,15,115,251,4,102,15,239,203,102,15,115,251,4,102,15,239,203,102,15,239,202,
    243,15,127,143,176,0,0,0,102,15,58,223,209,32,102,15,112,210,255,102,15,111,216,102,
    15,115,251,4,102,15,239,195,102,15,115,251,4,102,15,239,195,102,15,115,251,4,102,15,
    239,195,102,15,239,194,243,15,127,135,192,0,0,0,102,15,58,223,208,0,102,15,112,210,
    170,102,15,111,217,102,15,115,251,4,102,15,239,203,102,15,115,251,4,102,15,239,203,102,
    15,115,251,4,102,15,239,203,102,15,239,202,243,15,127,143,208,0,0,0,102,15,58,223,
    209,64,102,15,112,210,255,102,15,111,216,102,15,115,251,4,102,15,239,195,102,15,115,251,
    4,102,15,239,195,102,15,115,251,4,102,15,239,195,102,15,239,194,243,15,127,135,224,0,
    0,0
  );
/// Emit the x86-64 initialization of the GHASH accumulator and counter register.
fn crypto_gcm_init()->ints
  ensures ints_len(result)==46
  = ints(
    102,15,239,192,232,-2,232,-2,102,15,111,224,102,15,239,237,199,135,108,1,0,0,1,0,
    0,0,243,15,111,135,96,1,0,0,102,65,15,56,0,197,232,-2,102,15,111,240
  );
/// Emit the x86-64 loop-header setup for processing AAD blocks in GHASH.
fn crypto_gcm_aad_head()->ints
  ensures ints_len(result)==6
  = ints(
    76,57,227,15,132,-2
  );
/// Emit the x86-64 step folding one AAD block into the GHASH accumulator.
fn crypto_gcm_hash_aad()->ints
  ensures ints_len(result)==28
  = ints(
    243,15,111,131,0,0,0,0,102,65,15,56,0,197,232,-2,232,-2,72,131,195,16,76,57,
    227,15,130,-2
  );
/// Emit the x86-64 loop-header setup for processing payload blocks in AES-GCM.
fn crypto_gcm_data_head()->ints
  ensures ints_len(result)==6
  = ints(
    76,57,235,15,132,-2
  );
/// Emit the x86-64 step folding one payload block into the GHASH accumulator.
fn crypto_gcm_hash_data()->ints
  ensures ints_len(result)==28
  = ints(
    243,15,111,131,0,0,0,0,102,65,15,56,0,197,232,-2,232,-2,72,131,195,16,76,57,
    235,15,130,-2
  );
/// Emit the x86-64 CTR-mode block increment and AES-NI encryption sequence for GCM.
fn crypto_gcm_ctr()->ints
  ensures ints_len(result)==52
  = ints(
    131,135,108,1,0,0,1,243,15,111,135,96,1,0,0,102,65,15,56,0,197,232,-2,102,
    65,15,56,0,197,102,15,239,131,0,0,0,0,72,141,67,16,76,57,232,15,133,-2,102,
    65,15,219,193
  );
/// Emit the x86-64 instruction sequence storing one XORed CTR output block.
fn crypto_gcm_ctr_store()->ints
  ensures ints_len(result)==8
  = ints(
    243,15,127,131,0,0,0,0
  );
/// Emit the x86-64 instruction sequence feeding a newly encrypted block into GHASH.
fn crypto_gcm_hash_cipher()->ints
  ensures ints_len(result)==10
  = ints(
    102,65,15,56,0,197,232,-2,232,-2
  );
/// Emit the x86-64 pointer and remaining-length update advancing to the next GCM block.
fn crypto_gcm_data_next()->ints
  ensures ints_len(result)==10
  = ints(
    72,131,195,16,76,57,235,15,130,-2
  );
/// Emit the x86-64 final length-block GHASH and E_K(J0) XOR computing the GCM tag.
fn crypto_gcm_tag()->ints
  ensures ints_len(result)==54
  = ints(
    76,137,240,72,193,224,3,72,15,200,102,72,15,110,192,76,137,248,72,193,224,3,72,15,
    200,102,72,15,110,200,102,15,108,193,232,-2,232,-2,102,15,111,197,232,-2,102,15,239,198,
    102,65,15,56,0,197
  );
/// Emit the x86-64 sequence writing the computed 16-byte authentication tag to memory.
fn crypto_gcm_tag_store()->ints
  ensures ints_len(result)==8
  = ints(
    243,15,127,135,128,1,0,0
  );
/// Emit the x86-64 constant-time tag comparison sequence for AES-GCM open.
fn crypto_gcm_tag_check()->ints
  ensures ints_len(result)==28
  = ints(
    102,15,239,135,128,1,0,0,102,15,239,201,102,15,116,193,102,15,215,192,61,255,255,0,
    0,15,133,-2
  );
/// Emit the x86-64 rewind adjustment resetting output cursor on GCM tag failure.
fn crypto_gcm_rewind()->ints
  ensures ints_len(result)==3
  = ints(
    76,137,227
  );
/// Emit the x86-64 return sequence reporting AES-GCM success (0).
fn crypto_gcm_success()->ints
  ensures ints_len(result)==12
  = ints(
    199,135,144,1,0,0,1,0,0,0,233,-2
  );
/// Emit the x86-64 return sequence reporting AES-GCM authentication rejection.
fn crypto_gcm_reject()->ints
  ensures ints_len(result)==10
  = ints(
    199,135,144,1,0,0,0,0,0,0
  );
/// Emit the x86-64 combined AES-GCM epilogue scrubbing secrets and restoring registers.
fn crypto_gcm_finish()->ints
  ensures ints_len(result)==285
  = ints(
    102,15,239,192,243,15,127,135,0,0,0,0,243,15,127,135,16,0,0,0,243,15,127,135,
    32,0,0,0,243,15,127,135,48,0,0,0,243,15,127,135,64,0,0,0,243,15,127,135,
    80,0,0,0,243,15,127,135,96,0,0,0,243,15,127,135,112,0,0,0,243,15,127,135,
    128,0,0,0,243,15,127,135,144,0,0,0,243,15,127,135,160,0,0,0,243,15,127,135,
    176,0,0,0,243,15,127,135,192,0,0,0,243,15,127,135,208,0,0,0,243,15,127,135,
    224,0,0,0,243,15,127,135,240,0,0,0,243,15,127,135,0,1,0,0,243,15,127,135,
    16,1,0,0,243,15,127,135,32,1,0,0,243,15,127,135,48,1,0,0,243,15,127,135,
    64,1,0,0,243,15,127,135,80,1,0,0,243,15,127,135,96,1,0,0,243,15,127,135,
    112,1,0,0,102,15,239,192,102,15,239,201,102,15,239,210,102,15,239,219,102,15,239,228,
    102,15,239,237,102,15,239,246,102,15,239,255,102,69,15,239,192,102,69,15,239,201,102,69,
    15,239,210,102,69,15,239,219,102,69,15,239,228,102,69,15,239,237,102,69,15,239,246,102,
    69,15,239,255,65,95,65,94,65,93,65,92,91,49,210,184,1,0,0,0,195
  );
/// Emit the x86-64 single-block AES-NI encryption helper used inside AES-GCM.
fn crypto_gcm_aes_block()->ints
  ensures ints_len(result)==135
  = ints(
    102,15,239,135,0,0,0,0,102,15,56,220,135,16,0,0,0,102,15,56,220,135,32,0,
    0,0,102,15,56,220,135,48,0,0,0,102,15,56,220,135,64,0,0,0,102,15,56,220,
    135,80,0,0,0,102,15,56,220,135,96,0,0,0,102,15,56,220,135,112,0,0,0,102,
    15,56,220,135,128,0,0,0,102,15,56,220,135,144,0,0,0,102,15,56,220,135,160,0,
    0,0,102,15,56,220,135,176,0,0,0,102,15,56,220,135,192,0,0,0,102,15,56,220,
    135,208,0,0,0,102,15,56,221,135,224,0,0,0,195
  );
/// Emit the x86-64 bit/byte reflection helper converting blocks for GHASH convention.
fn crypto_gcm_reflect()->ints
  ensures ints_len(result)==53
  = ints(
    102,15,111,208,102,65,15,219,214,102,65,15,111,207,102,15,56,0,202,102,15,113,241,4,
    102,15,113,208,4,102,65,15,219,198,102,65,15,111,215,102,15,56,0,208,102,15,239,202,
    102,15,111,193,195
  );
/// Emit the x86-64 carryless GHASH multiplication and reduction modulo x^128+x^7+x^2+x+1.
fn crypto_gcm_multiply()->ints
  ensures ints_len(result)==122
  = ints(
    102,15,239,197,102,15,111,200,102,15,58,68,204,0,102,15,111,208,102,15,58,68,212,17,
    102,15,111,216,102,15,58,68,220,1,102,15,58,68,196,16,102,15,239,216,102,15,111,233,
    102,15,111,195,102,15,115,248,8,102,15,239,232,102,15,115,219,8,102,15,239,211,102,15,
    111,202,102,65,15,58,68,204,0,102,65,15,58,68,212,1,102,15,239,233,102,15,111,218,
    102,15,115,250,8,102,15,239,234,102,15,115,219,8,102,65,15,58,68,220,0,102,15,239,
    235,195
  );
/// Emit the 16-byte constant mask isolating low nibbles for GHASH reflection.
fn crypto_gcm_nibble_mask()->ints
  ensures ints_len(result)==16
  = ints(
    15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15
  );
/// Emit the 16-byte lookup table reversing bit order within each nibble for GHASH.
fn crypto_gcm_reverse_nibbles()->ints
  ensures ints_len(result)==16
  = ints(
    0,8,4,12,2,10,6,14,1,9,5,13,3,11,7,15
  );
/// Emit the 16-byte GHASH reduction polynomial constant.
fn crypto_gcm_polynomial()->ints
  ensures ints_len(result)==16
  = ints(
    135,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
  );
/// Emit the 256-byte table of tail-byte masks for partial 1..15-byte GCM blocks.
fn crypto_gcm_tail_masks()->ints
  ensures ints_len(result)==256
  = ints(
    255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,0,0,0,255,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,255,255,0,0,0,0,0,0,0,0,0,0,0,0,
    0,255,255,255,0,0,0,0,0,0,0,0,0,0,0,0,255,255,255,255,0,0,0,0,
    0,0,0,0,0,0,0,0,255,255,255,255,0,0,0,255,0,0,0,0,0,0,0,0,
    255,255,255,255,0,0,255,255,0,0,0,0,0,0,0,0,255,255,255,255,0,255,255,255,
    0,0,0,0,0,0,0,0,255,255,255,255,255,255,255,255,0,0,0,0,0,0,0,0,
    255,255,255,255,255,255,255,255,0,0,0,255,0,0,0,0,255,255,255,255,255,255,255,255,
    0,0,255,255,0,0,0,0,255,255,255,255,255,255,255,255,0,255,255,255,0,0,0,0,
    255,255,255,255,255,255,255,255,255,255,255,255,0,0,0,0,255,255,255,255,255,255,255,255,
    255,255,255,255,0,0,0,255,255,255,255,255,255,255,255,255,255,255,255,255,0,0,255,255,
    255,255,255,255,255,255,255,255,255,255,255,255,0,255,255,255
  );
/// Return the pinned SHA-256 identity digest of the emitted AES-GCM seal stub.
fn crypto_gcm_seal_identity()->text ensures result=="1e2b0f49740ce1e0aa03eaa658c70d7c07b6c0d328387e384d37c44b0e402eb6";
/// Return the pinned SHA-256 identity digest of the emitted AES-GCM open stub.
fn crypto_gcm_open_identity()->text ensures result=="c6bf086c5391ab441990f805d07fc3f0a984c6e9c3e79a651cf7512d569303e8";

/// Emit the x86-64 branch guard rejecting invalid AES-GCM mode selectors.
fn crypto_gcm_mode_guard()->ints ensures result==ints(72,131,122,48,1,15,135,-2);
/// Emit the x86-64 mode check selecting AES-GCM seal versus open behavior.
fn crypto_gcm_mode()->ints ensures result==ints(72,131,122,48,0,15,133,-2);
/// Return the pinned SHA-256 identity digest of the emitted AES-GCM record stub.
fn crypto_gcm_record_identity()->text ensures result=="64d822cf47c1620342a8fe51726741271e59712389679df6e165351fe096be02";

// Internal vector ABI: count/base/start/blocks. A narrow slot contains
// an i32; unsigned comparisons reject any negative signed input. A wide
// slot must pass the same full-width check before conversion.
/// Emit the x86-64 range guard checking start offset and block count for ranged SHA-256.
fn crypto_sha_range_guard(wideStart:bool,wideBlocks:bool)->ints ensures result==
    ints(139,2,131,248,96,15,130,-2,139,74,8,
      76,141,4,129,73,57,240,15,135,-2,
      65,186,255,255,255,255,77,57,208,15,135,-2,
      wideStart?76:68,139,74,16,
      73,131,249,96,15,130,-2,73,57,193,15,135,-2,76,41,200,72,193,232,4,
      wideBlocks?76:68,139,66,24,
      77,133,192,15,132,-2,73,57,192,15,135,-2);
/// Emit the x86-64 prologue computing ranged SHA-256 source pointer and end count.
fn crypto_sha_range_setup()->ints
  ensures ints_len(result)==66
  = ints(
    87,139,66,8,72,1,199,139,66,16,76,141,4,135,68,139,74,24,243,15,111,143,0,0,
    0,0,243,15,111,151,16,0,0,0,102,15,112,201,177,102,15,112,210,177,102,15,111,218,
    102,15,108,217,102,15,109,209,102,15,111,203,243,68,15,111,21,-2
  );
/// Emit the x86-64 epilogue finalizing ranged SHA-256 state and restoring registers.
fn crypto_sha_range_finish()->ints
  ensures ints_len(result)==146
  = ints(
    102,15,111,217,102,15,109,218,102,15,112,219,177,102,15,108,202,102,15,112,201,177,243,15,
    127,159,0,0,0,0,243,15,127,143,16,0,0,0,102,15,239,192,243,15,127,135,32,0,
    0,0,243,15,127,135,48,0,0,0,243,15,127,135,64,0,0,0,243,15,127,135,80,0,
    0,0,243,15,127,135,96,0,0,0,243,15,127,135,112,0,0,0,102,15,239,192,102,15,
    239,201,102,15,239,210,102,15,239,219,102,15,239,228,102,15,239,237,102,15,239,246,102,15,
    239,255,102,69,15,239,192,102,69,15,239,201,102,69,15,239,210,49,210,184,1,0,0,0,
    95,195
  );
/// Return the pinned SHA-256 identity digest of the emitted ranged SHA-256 stub.
fn crypto_sha_range_identity()->text ensures result=="807a4b332183617051e46dd1ff651c20ca80c791363489dd24ead89b3247bcc2";

/// Emit a single x86-64 `ret` instruction (`0xC3`).
fn crypto_internal_return()->ints ensures result==ints(195);
