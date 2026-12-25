.intel_syntax noprefix
.text

# Zero-libc Pure x86-64 Safe Path Validation/Join & Bounded Strict i64 Formatting/Parsing
# SysV AMD64 ABI: args in rdi, rsi, rdx, rcx, r8, r9; return in rax.

.global gs_path_is_safe_rel
.global gs_path_join
.global gs_fmt_i64
.global gs_parse_i64_strict

# int64_t gs_path_is_safe_rel(const uint8_t *p, uint64_t len)
# Returns 1 if safe relative path, 0 otherwise.
# Rejects: NULL, empty, leading '/', NUL, control chars (< 0x20 or 0x7F), and ".." segments.
gs_path_is_safe_rel:
    test rdi, rdi
    jz .pisr_no
    test rsi, rsi
    jz .pisr_no
    cmp byte ptr [rdi], '/'
    je .pisr_no

    xor ecx, ecx            # i = 0
    xor r8d, r8d            # seg_start = 0
.pisr_loop:
    cmp rcx, rsi
    jae .pisr_end_seg

    movzx eax, byte ptr [rdi + rcx]
    cmp al, 0x20            # rejects 0x00..0x1F (incl. NUL)
    jb .pisr_no
    cmp al, 0x7f
    je .pisr_no

    cmp al, '/'
    jne .pisr_next

    # Segment is [r8, rcx)
    mov r9, rcx
    sub r9, r8
    cmp r9, 2
    jne .pisr_after_seg
    cmp byte ptr [rdi + r8], '.'
    jne .pisr_after_seg
    cmp byte ptr [rdi + r8 + 1], '.'
    je .pisr_no

.pisr_after_seg:
    lea r8, [rcx + 1]
.pisr_next:
    inc rcx
    jmp .pisr_loop

.pisr_end_seg:
    # Final segment [r8, rsi)
    mov r9, rsi
    sub r9, r8
    cmp r9, 2
    jne .pisr_yes
    cmp byte ptr [rdi + r8], '.'
    jne .pisr_yes
    cmp byte ptr [rdi + r8 + 1], '.'
    je .pisr_no

.pisr_yes:
    mov eax, 1
    ret
.pisr_no:
    xor eax, eax
    ret

# int64_t gs_path_join(const uint8_t *base, uint64_t base_len,
#                      const uint8_t *rel, uint64_t rel_len,
#                      uint8_t *out, uint64_t cap)
# Safely joins base + '/' + rel into out[0..cap-1].
# Returns total byte count on success, -1 on invalid path/NULL, -5 on cap overflow.
gs_path_join:
    push rbx
    push r12
    push r13
    push r14
    push r15

    mov r12, rdi            # base
    mov r13, rsi            # base_len
    mov r14, rdx            # rel
    mov r15, rcx            # rel_len
    mov rbx, r8             # out
    mov r10, r9             # cap

    test rbx, rbx
    jz .pj_err
    test r13, r13
    jz .pj_chk_rel
    test r12, r12
    jz .pj_err

.pj_chk_rel:
    mov rdi, r14
    mov rsi, r15
    push r10
    call gs_path_is_safe_rel
    pop r10
    test rax, rax
    jz .pj_err

    # Strip trailing '/' from base (keep at least 1 byte if base is all '/')
.pj_strip:
    cmp r13, 1
    jbe .pj_sep
    cmp byte ptr [r12 + r13 - 1], '/'
    jne .pj_sep
    dec r13
    jmp .pj_strip

.pj_sep:
    xor r8d, r8d
    test r13, r13
    jz .pj_chk_cap
    cmp byte ptr [r12 + r13 - 1], '/'
    je .pj_chk_cap
    mov r8d, 1

.pj_chk_cap:
    cmp r13, r10
    ja .pj_ovf
    mov rax, r10
    sub rax, r13
    cmp r8, rax
    ja .pj_ovf
    sub rax, r8
    cmp r15, rax
    ja .pj_ovf

    xor r9d, r9d
    test r13, r13
    jz .pj_maybe_sep
    mov rdi, rbx
    mov rsi, r12
    mov rcx, r13
    rep movsb
    mov r9, r13

.pj_maybe_sep:
    test r8, r8
    jz .pj_copy_rel
    mov byte ptr [rbx + r9], '/'
    inc r9

.pj_copy_rel:
    lea rdi, [rbx + r9]
    mov rsi, r14
    mov rcx, r15
    rep movsb
    add r9, r15

    mov rax, r9
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

.pj_ovf:
    mov rax, -5
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

.pj_err:
    mov rax, -1
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

# int64_t gs_fmt_i64(int64_t v, uint8_t *out, uint64_t cap)
# Formats signed 64-bit integer v as decimal ASCII (handles INT64_MIN/INT64_MAX).
# Returns byte count (1..20) on success, -5 if out==NULL or cap too small.
gs_fmt_i64:
    test rsi, rsi
    jz .fi_ovf_no_stack

    sub rsp, 32             # reverse digit scratch [rsp..rsp+23]
    mov r11, rdx            # save cap
    mov r10, rsi            # save out ptr
    xor r8d, r8d            # neg = 0
    mov rax, rdi
    test rax, rax
    jns .fi_mag_ok
    mov r8d, 1
    neg rax                 # INT64_MIN -> 0x8000000000000000 (unsigned)
.fi_mag_ok:
    xor ecx, ecx            # digit count
    mov r9d, 10
.fi_div_loop:
    xor edx, edx
    div r9
    add dl, '0'
    mov [rsp + rcx], dl
    inc rcx
    test rax, rax
    jnz .fi_div_loop

    # total = rcx + r8
    lea rax, [rcx + r8]
    cmp rax, r11
    ja .fi_ovf

    xor edi, edi            # out idx
    test r8, r8
    jz .fi_rev
    mov byte ptr [r10], '-'
    inc edi
.fi_rev:
    mov rsi, rcx
.fi_rev_loop:
    dec rsi
    mov dl, [rsp + rsi]
    mov [r10 + rdi], dl
    inc edi
    test rsi, rsi
    jnz .fi_rev_loop

    add rsp, 32
    ret                     # rax already holds total byte count

.fi_ovf:
    add rsp, 32
.fi_ovf_no_stack:
    mov rax, -5
    ret

# int64_t gs_parse_i64_strict(const uint8_t *s, uint64_t len, int64_t *out)
# Strict signed 64-bit decimal parser: optional leading '-', no '+', no whitespace,
# no leading zeros (except "0"), rejects "-0", rejects overflow outside [INT64_MIN, INT64_MAX].
# Returns 0 on success, -1 on any error.
gs_parse_i64_strict:
    test rdi, rdi
    jz .pi_err
    test rdx, rdx
    jz .pi_err
    test rsi, rsi
    jz .pi_err

    xor ecx, ecx            # i = 0
    xor r8d, r8d            # neg = 0
    cmp byte ptr [rdi], '-'
    jne .pi_after_sign
    mov r8d, 1
    inc rcx
    cmp rcx, rsi
    jae .pi_err             # just "-"

.pi_after_sign:
    # First digit check
    movzx eax, byte ptr [rdi + rcx]
    sub eax, '0'
    cmp eax, 9
    ja .pi_err

    # Leading zero rule
    test eax, eax
    jnz .pi_start_acc
    # Starts with '0': must be only digit and not negative
    test r8d, r8d
    jnz .pi_err             # "-0" or "-0..."
    lea r9, [rcx + 1]
    cmp r9, rsi
    jne .pi_err             # "0..." with trailing digits
    mov qword ptr [rdx], 0
    xor eax, eax
    ret

.pi_start_acc:
    # limit = neg ? 0x8000000000000000 : 0x7FFFFFFFFFFFFFFF
    mov r10, 0x7fffffffffffffff
    test r8d, r8d
    jz .pi_lim_ok
    inc r10                 # 0x8000000000000000
.pi_lim_ok:
    mov r9, rax             # acc = first digit
    inc rcx
    mov r11, 1844674407370955161  # UINT64_MAX / 10 (safe pre-mul check)
    # Tighter pre-mul check: limit_div10 = r10 / 10, limit_mod10 = r10 % 10
    # For INT64_MAX: 922337203685477580, rem 7
    # For |INT64_MIN|: 922337203685477580, rem 8
    mov r11, 922337203685477580

.pi_loop:
    cmp rcx, rsi
    jae .pi_done
    movzx eax, byte ptr [rdi + rcx]
    sub eax, '0'
    cmp eax, 9
    ja .pi_err

    cmp r9, r11
    ja .pi_err
    jb .pi_mul_add
    # r9 == 922337203685477580: allow <= 7 (pos) or <= 8 (neg)
    test r8d, r8d
    jz .pi_chk_pos_last
    cmp eax, 8
    ja .pi_err
    jmp .pi_mul_add
.pi_chk_pos_last:
    cmp eax, 7
    ja .pi_err

.pi_mul_add:
    imul r9, r9, 10
    add r9, rax
    inc rcx
    jmp .pi_loop

.pi_done:
    test r8d, r8d
    jz .pi_store
    neg r9
.pi_store:
    mov [rdx], r9
    xor eax, eax
    ret

.pi_err:
    mov rax, -1
    ret
