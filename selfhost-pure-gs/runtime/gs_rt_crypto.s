.intel_syntax noprefix
.text

# Zero-libc Pure x86-64 FIPS 180-4 SHA-256, Lowercase Hex & Base64 Codecs
# Standalone implementation (does NOT touch src/selfhost/sha256.gs).
# SysV AMD64 ABI: args in rdi, rsi, rdx, rcx, r8, r9; return in rax.

.global gs_sha256
.global gs_hmac_sha256
.global gs_ct_eq
.global gs_hex_encode
.global gs_hex_decode
.global gs_b64_encode
.global gs_b64_decode

# void gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32])
# One-shot FIPS 180-4 SHA-256. Stack-only, zero heap allocation.
gs_sha256:
    push rbx
    push rbp
    push r12
    push r13
    push r14
    push r15
    sub rsp, 384            # [0..255]: W[64] u32; [256..287]: state[8] u32; [288..351]: tail[64]; [352]: saved out

    mov r12, rdi            # data
    mov r13, rsi            # total len
    mov [rsp + 352], rdx    # out[32]

    # Init SHA-256 IV
    mov dword ptr [rsp + 256], 0x6a09e667
    mov dword ptr [rsp + 260], 0xbb67ae85
    mov dword ptr [rsp + 264], 0x3c6ef372
    mov dword ptr [rsp + 268], 0xa54ff53a
    mov dword ptr [rsp + 272], 0x510e527f
    mov dword ptr [rsp + 276], 0x9b05688c
    mov dword ptr [rsp + 280], 0x1f83d9ab
    mov dword ptr [rsp + 284], 0x5be0cd19

    mov r14, r13            # remaining bytes
    mov r15, r12            # current ptr

.s256_full_blocks:
    cmp r14, 64
    jb .s256_tail
    mov rsi, r15
    call .s256_compress
    add r15, 64
    sub r14, 64
    jmp .s256_full_blocks

.s256_tail:
    # Zero tail[64]
    lea rdi, [rsp + 288]
    xor eax, eax
    mov ecx, 8
    rep stosq
    # Copy remaining r14 bytes (0..63)
    test r14, r14
    jz .s256_pad_one
    lea rdi, [rsp + 288]
    mov rsi, r15
    mov rcx, r14
    rep movsb
.s256_pad_one:
    mov byte ptr [rsp + 288 + r14], 0x80
    cmp r14, 56
    jb .s256_write_len
    # Compress extra block and zero tail
    lea rsi, [rsp + 288]
    call .s256_compress
    lea rdi, [rsp + 288]
    xor eax, eax
    mov ecx, 8
    rep stosq
.s256_write_len:
    # Bit length in big-endian at tail[56..63]
    mov rax, r13
    shl rax, 3
    bswap rax
    mov [rsp + 288 + 56], rax
    lea rsi, [rsp + 288]
    call .s256_compress

    # Output 8 big-endian u32 words to out[32]
    mov rdi, [rsp + 352]
    xor ecx, ecx
.s256_out_loop:
    mov eax, [rsp + 256 + rcx * 4]
    bswap eax
    mov [rdi + rcx * 4], eax
    inc ecx
    cmp ecx, 8
    jb .s256_out_loop

    add rsp, 384
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret

# internal: compress 64-byte block at rsi into state at [rsp+8+256] (adjusted for call return addr)
.s256_compress:
    push rbp
    lea rbp, [rsp + 16]     # caller's rsp (frame base: [rbp+0]=W, [rbp+256]=state)
    push rbx
    push r12
    push r13
    push r14
    push r15

    # Load W[0..15] big-endian
    xor ecx, ecx
.sc_load:
    mov eax, [rsi + rcx * 4]
    bswap eax
    mov [rbp + rcx * 4], eax
    inc ecx
    cmp ecx, 16
    jb .sc_load

    # Message schedule W[16..63]
.sc_sched:
    # s0 = rotr(w[i-15],7) ^ rotr(w[i-15],18) ^ (w[i-15] >> 3)
    mov eax, [rbp + rcx * 4 - 60]
    mov edx, eax
    ror eax, 7
    mov r8d, edx
    ror r8d, 18
    xor eax, r8d
    shr edx, 3
    xor eax, edx            # eax = s0

    # s1 = rotr(w[i-2],17) ^ rotr(w[i-2],19) ^ (w[i-2] >> 10)
    mov r9d, [rbp + rcx * 4 - 8]
    mov edx, r9d
    ror r9d, 17
    mov r8d, edx
    ror r8d, 19
    xor r9d, r8d
    shr edx, 10
    xor r9d, edx            # r9d = s1

    add eax, r9d
    add eax, [rbp + rcx * 4 - 64] # w[i-16]
    add eax, [rbp + rcx * 4 - 28] # w[i-7]
    mov [rbp + rcx * 4], eax
    inc ecx
    cmp ecx, 64
    jb .sc_sched

    # Working variables: a=r8d, b=r9d, c=r10d, d=r11d, e=r12d, f=r13d, g=r14d, h=r15d
    mov r8d,  [rbp + 256]
    mov r9d,  [rbp + 260]
    mov r10d, [rbp + 264]
    mov r11d, [rbp + 268]
    mov r12d, [rbp + 272]
    mov r13d, [rbp + 276]
    mov r14d, [rbp + 280]
    mov r15d, [rbp + 284]

    lea rbx, [rip + sha256_k]
    xor ecx, ecx
.sc_round:
    # S1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25)
    mov eax, r12d
    ror eax, 6
    mov edx, r12d
    ror edx, 11
    xor eax, edx
    mov edx, r12d
    ror edx, 25
    xor eax, edx            # eax = S1

    # ch = (e & f) ^ (~e & g)
    mov edx, r12d
    and edx, r13d
    mov edi, r12d
    not edi
    and edi, r14d
    xor edx, edi            # edx = ch

    # temp1 = h + S1 + ch + k[i] + w[i]
    add eax, edx
    add eax, r15d
    add eax, [rbx + rcx * 4]
    add eax, [rbp + rcx * 4]
    mov esi, eax            # esi = temp1

    # S0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22)
    mov eax, r8d
    ror eax, 2
    mov edx, r8d
    ror edx, 13
    xor eax, edx
    mov edx, r8d
    ror edx, 22
    xor eax, edx            # eax = S0

    # maj = (a & b) ^ (a & c) ^ (b & c)
    mov edx, r8d
    and edx, r9d
    mov edi, r8d
    and edi, r10d
    xor edx, edi
    mov edi, r9d
    and edi, r10d
    xor edx, edi            # edx = maj

    add eax, edx            # eax = temp2

    # Rotate state
    mov r15d, r14d          # h = g
    mov r14d, r13d          # g = f
    mov r13d, r12d          # f = e
    mov r12d, r11d          # e = d + temp1
    add r12d, esi
    mov r11d, r10d          # d = c
    mov r10d, r9d           # c = b
    mov r9d,  r8d           # b = a
    mov r8d,  esi           # a = temp1 + temp2
    add r8d,  eax

    inc ecx
    cmp ecx, 64
    jb .sc_round

    add [rbp + 256], r8d
    add [rbp + 260], r9d
    add [rbp + 264], r10d
    add [rbp + 268], r11d
    add [rbp + 272], r12d
    add [rbp + 276], r13d
    add [rbp + 280], r14d
    add [rbp + 284], r15d

    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    pop rbp
    ret

# void gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst)
# Writes 2*len lowercase ASCII hex bytes to dst.
gs_hex_encode:
    lea r8, [rip + hex_digits]
    xor ecx, ecx
.he_loop:
    cmp rcx, rsi
    jge .he_done
    movzx eax, byte ptr [rdi + rcx]
    mov r9d, eax
    shr r9d, 4
    movzx r9d, byte ptr [r8 + r9]
    mov [rdx + rcx * 2], r9b
    and eax, 15
    movzx eax, byte ptr [r8 + rax]
    mov [rdx + rcx * 2 + 1], al
    inc rcx
    jmp .he_loop
.he_done:
    ret

# int64_t gs_hex_decode(const uint8_t *src, uint64_t len, uint8_t *dst)
# Strict hex decode (accepts 0-9, a-f, A-F; requires even len). Returns byte count or -1.
gs_hex_decode:
    test rsi, 1
    jnz .hd_err
    shr rsi, 1              # output bytes
    xor ecx, ecx
.hd_loop:
    cmp rcx, rsi
    jge .hd_ok
    movzx eax, byte ptr [rdi + rcx * 2]
    call .hex_nibble
    test eax, eax
    js .hd_err
    mov r8d, eax
    shl r8d, 4
    movzx eax, byte ptr [rdi + rcx * 2 + 1]
    call .hex_nibble
    test eax, eax
    js .hd_err
    or r8d, eax
    mov [rdx + rcx], r8b
    inc rcx
    jmp .hd_loop
.hd_ok:
    mov rax, rsi
    ret
.hd_err:
    mov rax, -1
    ret

.hex_nibble:
    cmp al, 0x30
    jb .hn_bad
    cmp al, 0x39
    jbe .hn_num
    or al, 0x20
    cmp al, 0x61
    jb .hn_bad
    cmp al, 0x66
    ja .hn_bad
    sub eax, 87             # 'a' - 10
    ret
.hn_num:
    sub eax, 48
    ret
.hn_bad:
    mov eax, -1
    ret

# uint64_t gs_b64_encode(const uint8_t *src, uint64_t len, uint8_t *dst)
# Standard RFC 4648 base64 encoder with '=' padding. Returns output byte count.
gs_b64_encode:
    push rbx
    lea r8, [rip + b64_alpha]
    xor rcx, rcx            # src idx
    xor r9, r9              # dst idx
.be_loop:
    mov rax, rsi
    sub rax, rcx
    jz .be_done
    cmp rax, 3
    jb .be_tail
    movzx eax, byte ptr [rdi + rcx]
    shl eax, 16
    movzx ebx, byte ptr [rdi + rcx + 1]
    shl ebx, 8
    or eax, ebx
    movzx ebx, byte ptr [rdi + rcx + 2]
    or eax, ebx
    add rcx, 3
    mov ebx, eax
    shr ebx, 18
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [rdx + r9], bl
    mov ebx, eax
    shr ebx, 12
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [rdx + r9 + 1], bl
    mov ebx, eax
    shr ebx, 6
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [rdx + r9 + 2], bl
    and eax, 63
    mov al, [r8 + rax]
    mov [rdx + r9 + 3], al
    add r9, 4
    jmp .be_loop
.be_tail:
    cmp rax, 1
    je .be_one
    # 2 bytes left
    movzx eax, byte ptr [rdi + rcx]
    shl eax, 16
    movzx ebx, byte ptr [rdi + rcx + 1]
    shl ebx, 8
    or eax, ebx
    mov ebx, eax
    shr ebx, 18
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [rdx + r9], bl
    mov ebx, eax
    shr ebx, 12
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [rdx + r9 + 1], bl
    mov ebx, eax
    shr ebx, 6
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [rdx + r9 + 2], bl
    mov byte ptr [rdx + r9 + 3], 0x3D # '='
    add r9, 4
    jmp .be_done
.be_one:
    movzx eax, byte ptr [rdi + rcx]
    shl eax, 16
    mov ebx, eax
    shr ebx, 18
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [rdx + r9], bl
    mov ebx, eax
    shr ebx, 12
    and ebx, 63
    mov bl, [r8 + rbx]
    mov [rdx + r9 + 1], bl
    mov byte ptr [rdx + r9 + 2], 0x3D
    mov byte ptr [rdx + r9 + 3], 0x3D
    add r9, 4
.be_done:
    mov rax, r9
    pop rbx
    ret

# int64_t gs_b64_decode(const uint8_t *src, uint64_t len, uint8_t *dst)
# Strict RFC 4648 base64 decoder. Returns decoded byte count or -1.
gs_b64_decode:
    push rbx
    push r12
    push r13
    test rsi, 3
    jnz .bd_err
    test rsi, rsi
    jz .bd_empty
    xor rcx, rcx            # src idx
    xor r9, r9              # dst idx
.bd_loop:
    cmp rcx, rsi
    jge .bd_ok
    mov r12d, 0             # pad count
    movzx eax, byte ptr [rdi + rcx]
    call .b64_val
    test eax, eax
    js .bd_err
    mov ebx, eax
    shl ebx, 18

    movzx eax, byte ptr [rdi + rcx + 1]
    call .b64_val
    test eax, eax
    js .bd_err
    shl eax, 12
    or ebx, eax

    movzx eax, byte ptr [rdi + rcx + 2]
    cmp al, 0x3D            # '='
    je .bd_pad2
    call .b64_val
    test eax, eax
    js .bd_err
    shl eax, 6
    or ebx, eax

    movzx eax, byte ptr [rdi + rcx + 3]
    cmp al, 0x3D            # '='
    je .bd_pad1
    call .b64_val
    test eax, eax
    js .bd_err
    or ebx, eax

    mov r13d, ebx
    shr r13d, 16
    mov [rdx + r9], r13b
    mov r13d, ebx
    shr r13d, 8
    mov [rdx + r9 + 1], r13b
    mov [rdx + r9 + 2], bl
    add r9, 3
    add rcx, 4
    jmp .bd_loop

.bd_pad1:
    lea r13, [rcx + 4]
    cmp r13, rsi
    jne .bd_err             # '=' only valid in final quantum
    mov r13d, ebx
    shr r13d, 16
    mov [rdx + r9], r13b
    mov r13d, ebx
    shr r13d, 8
    mov [rdx + r9 + 1], r13b
    add r9, 2
    jmp .bd_ok

.bd_pad2:
    cmp byte ptr [rdi + rcx + 3], 0x3D
    jne .bd_err
    lea r13, [rcx + 4]
    cmp r13, rsi
    jne .bd_err
    mov r13d, ebx
    shr r13d, 16
    mov [rdx + r9], r13b
    add r9, 1
.bd_ok:
    mov rax, r9
    pop r13
    pop r12
    pop rbx
    ret
.bd_empty:
    xor eax, eax
    pop r13
    pop r12
    pop rbx
    ret
.bd_err:
    mov rax, -1
    pop r13
    pop r12
    pop rbx
    ret

.b64_val:
    cmp al, 0x41            # 'A'..'Z'
    jb .bv_chk_num
    cmp al, 0x5A
    jbe .bv_upper
    cmp al, 0x61            # 'a'..'z'
    jb .bv_bad
    cmp al, 0x7A
    jbe .bv_lower
    jmp .bv_bad
.bv_upper:
    sub eax, 65
    ret
.bv_lower:
    sub eax, 71             # 'a' - 26
    ret
.bv_chk_num:
    cmp al, 0x2B            # '+'
    je .bv_plus
    cmp al, 0x2F            # '/'
    je .bv_slash
    cmp al, 0x30            # '0'..'9'
    jb .bv_bad
    cmp al, 0x39
    ja .bv_bad
    add eax, 4              # '0' -> 52
    ret
.bv_plus:
    mov eax, 62
    ret
.bv_slash:
    mov eax, 63
    ret
.bv_bad:
    mov eax, -1
    ret

.section .rodata
.align 4
sha256_k:
    .long 0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5
    .long 0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174
    .long 0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da
    .long 0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967
    .long 0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85
    .long 0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070
    .long 0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3
    .long 0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
hex_digits:
    .ascii "0123456789abcdef"
b64_alpha:
    .ascii "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

.text

# int64_t gs_ct_eq(const uint8_t *a, const uint8_t *b, uint64_t len)
# Constant-time equality comparison. Returns 1 if equal, 0 otherwise.
gs_ct_eq:
    xor eax, eax            # acc = 0
    xor ecx, ecx            # i = 0
.ct_loop:
    cmp rcx, rdx
    jae .ct_done
    mov r8b, byte ptr [rdi + rcx]
    xor r8b, byte ptr [rsi + rcx]
    or al, r8b
    inc rcx
    jmp .ct_loop
.ct_done:
    test al, al
    sete al
    movzx eax, al
    ret

# void gs_hmac_sha256(const uint8_t *key, uint64_t key_len,
#                     const uint8_t *msg, uint64_t msg_len,
#                     uint8_t out[32])
# RFC 2104 HMAC-SHA-256 (stack-only, zero heap). Supports key_len > 64 and
# msg_len up to 4096 bytes.
# For simplicity & strict bounds, returns nothing; caller guarantees msg_len <= 4096
# (if msg_len > 4096, zeroes out[32] to fail closed).
gs_hmac_sha256:
    push rbp
    push rbx
    push r12
    push r13
    push r14
    push r15
    sub rsp, 4288           # [0..63] k0, [64..127] ipad, [128..191] opad, [192..223] inner_h, [224..4287] tmp(4064?) -> use 4352
    # Wait: ensure space for 64 + 4096 = 4160 bytes starting at rsp+192
    add rsp, 4288
    sub rsp, 4416           # [0..63] k0, [64..127] opad, [128..159] inner_h, [160..4383] scratch (4224 B >= 64+4096)

    mov r12, rdi            # key
    mov r13, rsi            # key_len
    mov r14, rdx            # msg
    mov r15, rcx            # msg_len
    mov rbp, r8             # out

    # Fail-closed zero out[32] if msg_len > 4096
    cmp r15, 4096
    ja .hm_fail

    # Zero k0[64]
    xor eax, eax
    mov ecx, 8
    mov rdi, rsp
    rep stosq

    # k0 = (key_len > 64) ? sha256(key) : key
    cmp r13, 64
    ja .hm_hash_key
    mov rdi, rsp
    mov rsi, r12
    mov rcx, r13
    rep movsb
    jmp .hm_pads
.hm_hash_key:
    mov rdi, r12
    mov rsi, r13
    mov rdx, rsp
    call gs_sha256

.hm_pads:
    # scratch[0..63] = k0 ^ 0x36 (ipad); opad[0..63] = k0 ^ 0x5c
    xor ecx, ecx
.hm_pad_loop:
    cmp ecx, 64
    jae .hm_inner
    mov al, byte ptr [rsp + rcx]
    mov bl, al
    xor al, 0x36
    xor bl, 0x5c
    mov byte ptr [rsp + 160 + rcx], al
    mov byte ptr [rsp + 64 + rcx], bl
    inc ecx
    jmp .hm_pad_loop

.hm_inner:
    # scratch[64..64+msg_len-1] = msg
    lea rdi, [rsp + 224]
    mov rsi, r14
    mov rcx, r15
    rep movsb

    # inner_h = sha256(scratch, 64 + msg_len)
    lea rdi, [rsp + 160]
    lea rsi, [r15 + 64]
    lea rdx, [rsp + 128]
    call gs_sha256

    # Outer input at scratch[0..95]: opad[64] || inner_h[32]
    lea rdi, [rsp + 160]
    lea rsi, [rsp + 64]
    mov ecx, 8
    rep movsq
    lea rsi, [rsp + 128]
    mov ecx, 4
    rep movsq

    # out = sha256(scratch, 96)
    lea rdi, [rsp + 160]
    mov esi, 96
    mov rdx, rbp
    call gs_sha256
    jmp .hm_wipe

.hm_fail:
    xor eax, eax
    mov rdi, rbp
    mov ecx, 4
    rep stosq

.hm_wipe:
    # Wipe sensitive key/pad buffers on stack
    xor eax, eax
    mov rdi, rsp
    mov ecx, 32
    rep stosq
    add rsp, 4416
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    pop rbp
    ret
