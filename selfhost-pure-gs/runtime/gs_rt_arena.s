.intel_syntax noprefix
.text

# Zero-libc Non-Allocating Bounded Arena Byte-Buffer & Slice Primitives
#
# Arena layout (24 bytes):
#   [+0]  uint8_t *base
#   [+8]  uint64_t cap
#   [+16] uint64_t pos

.global gs_arena_init
.global gs_arena_reset
.global gs_arena_alloc
.global gs_arena_append_bytes
.global gs_arena_append_u8
.global gs_arena_append_cstr
.global gs_arena_append_u64_dec
.global gs_arena_append_i64_dec
.global gs_arena_append_hex_u64
.global gs_mem_copy
.global gs_mem_zero
.global gs_mem_eq
.global gs_cstr_len
.global gs_cstr_eq
.global gs_slice_eq

# void gs_arena_init(Arena *a, uint8_t *base, uint64_t cap)
gs_arena_init:
    mov [rdi], rsi
    mov [rdi + 8], rdx
    mov qword ptr [rdi + 16], 0
    ret

# void gs_arena_reset(Arena *a)
gs_arena_reset:
    mov qword ptr [rdi + 16], 0
    ret

# void *gs_arena_alloc(Arena *a, uint64_t len, uint64_t align)
# Returns pointer or 0 on overflow/OOB. align must be power of 2 (0 treated as 1).
gs_arena_alloc:
    mov rax, [rdi + 16]     # pos
    test rdx, rdx
    jz .aa_no_align
    dec rdx
    add rax, rdx
    jc .aa_fail
    not rdx
    and rax, rdx            # aligned_pos
.aa_no_align:
    mov rcx, rax
    add rcx, rsi            # end_pos
    jc .aa_fail
    cmp rcx, [rdi + 8]      # <= cap ?
    ja .aa_fail
    mov [rdi + 16], rcx
    add rax, [rdi]          # base + aligned_pos
    ret
.aa_fail:
    xor eax, eax
    ret

# void gs_mem_copy(uint8_t *dst, const uint8_t *src, uint64_t len)
gs_mem_copy:
    test rdx, rdx
    jz .mc_done
    mov rcx, rdx
    rep movsb
.mc_done:
    ret

# int64_t gs_mem_eq(const uint8_t *a, const uint8_t *b, uint64_t len)
# Returns 1 if equal, 0 otherwise.
gs_mem_eq:
    test rdx, rdx
    jz .me_eq
    mov rcx, rdx
    repe cmpsb
    je .me_eq
    xor eax, eax
    ret
.me_eq:
    mov eax, 1
    ret

# uint64_t gs_cstr_len(const char *s)
gs_cstr_len:
    xor eax, eax
.cl_loop:
    cmp byte ptr [rdi + rax], 0
    je .cl_done
    inc rax
    jmp .cl_loop
.cl_done:
    ret

# int64_t gs_slice_eq(const uint8_t *a, uint64_t alen, const uint8_t *b, uint64_t blen)
# Returns 1 if equal, 0 otherwise.
gs_slice_eq:
    cmp rsi, rcx
    jne .se_no
    test rsi, rsi
    jz .se_yes
    mov rcx, rsi
    mov rsi, rdx
    repe cmpsb
    je .se_yes
.se_no:
    xor eax, eax
    ret
.se_yes:
    mov eax, 1
    ret

# int64_t gs_arena_append_bytes(Arena *a, const uint8_t *src, uint64_t len)
# Returns 0 on success, -1 on arena overflow.
gs_arena_append_bytes:
    mov rcx, [rdi + 16]     # pos
    mov rax, rcx
    add rax, rdx
    jc .ab_err
    cmp rax, [rdi + 8]      # <= cap ?
    ja .ab_err
    mov [rdi + 16], rax
    push rdi
    mov rdi, [rdi]
    add rdi, rcx            # dst = base + old_pos
    mov rcx, rdx
    rep movsb
    pop rdi
    xor eax, eax
    ret
.ab_err:
    mov rax, -1
    ret

# int64_t gs_arena_append_u8(Arena *a, uint8_t ch)
# Returns 0 on success, -1 on arena overflow.
gs_arena_append_u8:
    mov rcx, [rdi + 16]
    cmp rcx, [rdi + 8]
    jae .au_err
    mov rax, [rdi]
    mov [rax + rcx], sil
    inc rcx
    mov [rdi + 16], rcx
    xor eax, eax
    ret
.au_err:
    mov rax, -1
    ret

# int64_t gs_arena_append_cstr(Arena *a, const char *s)
gs_arena_append_cstr:
    push rdi
    push rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    pop rsi
    pop rdi
    jmp gs_arena_append_bytes

# int64_t gs_arena_append_u64_dec(Arena *a, uint64_t val)
# Returns 0 on success, -1 on arena overflow.
gs_arena_append_u64_dec:
    sub rsp, 32
    mov rax, rsi
    lea r8, [rsp + 32]      # end ptr
    mov r9, r8
    mov r10d, 10
    test rax, rax
    jnz .u64_loop
    dec r8
    mov byte ptr [r8], 48   # '0'
    jmp .u64_emit
.u64_loop:
    test rax, rax
    jz .u64_emit
    xor edx, edx
    div r10
    add dl, 48
    dec r8
    mov [r8], dl
    jmp .u64_loop
.u64_emit:
    mov rsi, r8
    mov rdx, r9
    sub rdx, r8
    call gs_arena_append_bytes
    add rsp, 32
    ret

# int64_t gs_arena_append_i64_dec(Arena *a, int64_t val)
# Handles INT64_MIN safely via unsigned negation.
gs_arena_append_i64_dec:
    test rsi, rsi
    jns gs_arena_append_u64_dec
    push rdi
    push rsi
    mov sil, 45             # '-'
    call gs_arena_append_u8
    pop rsi
    pop rdi
    test rax, rax
    js .i64_err
    neg rsi                 # wraps INT64_MIN -> 2^63 unsigned
    jmp gs_arena_append_u64_dec
.i64_err:
    ret

# void gs_mem_zero(uint8_t *dst, uint64_t len)
gs_mem_zero:
    test rsi, rsi
    jz .mz_done
    mov rcx, rsi
    xor eax, eax
    rep stosb
.mz_done:
    ret

# int64_t gs_cstr_eq(const char *a, const char *b)
# Returns 1 if equal, 0 otherwise.
gs_cstr_eq:
    xor ecx, ecx
.ce_loop:
    mov al, byte ptr [rdi + rcx]
    mov dl, byte ptr [rsi + rcx]
    cmp al, dl
    jne .ce_no
    test al, al
    jz .ce_yes
    inc rcx
    jmp .ce_loop
.ce_no:
    xor eax, eax
    ret
.ce_yes:
    mov eax, 1
    ret

# int64_t gs_arena_append_hex_u64(Arena *a, uint64_t val)
# Appends lowercase hex representation (no 0x prefix, minimal digits, "0" for 0).
# Returns 0 on success, -1 on arena overflow.
gs_arena_append_hex_u64:
    sub rsp, 32
    mov rax, rsi
    lea r8, [rsp + 32]
    mov r9, r8
    test rax, rax
    jnz .hx_loop
    dec r8
    mov byte ptr [r8], 48   # '0'
    jmp .hx_emit
.hx_loop:
    test rax, rax
    jz .hx_emit
    mov rcx, rax
    and ecx, 15
    cmp cl, 10
    jb .hx_digit
    add cl, 87              # 'a' - 10
    jmp .hx_store
.hx_digit:
    add cl, 48              # '0'
.hx_store:
    dec r8
    mov [r8], cl
    shr rax, 4
    jmp .hx_loop
.hx_emit:
    mov rsi, r8
    mov rdx, r9
    sub rdx, r8
    call gs_arena_append_bytes
    add rsp, 32
    ret
