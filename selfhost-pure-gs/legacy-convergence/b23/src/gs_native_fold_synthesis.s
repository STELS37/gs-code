.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_fold_synthesis <schema|proof-id|basis-budget|compose-mult <x> <z>|apply-affine <a> <x> <y>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_num:   .asciz "invalid-number\n"
s_schema:    .asciz "gs-code/affine-fold-v1\n"
s_proof:     .asciz "exact-polynomial-ordered-affine-monoid-v1\n"
s_budget:    .asciz "100000\n"

c_schema:    .asciz "schema"
c_proof:     .asciz "proof-id"
c_budget:    .asciz "basis-budget"
c_cmul:      .asciz "compose-mult"
c_apply:     .asciz "apply-affine"

.section .bss
buf: .skip 64

.section .text

print_fd:
    push rbx
    push r12
    mov rbx, rdi
    mov r12, rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    mov rdi, rbx
    mov rsi, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

gs_cstr_eq:
.eq_l:
    mov al, [rdi]
    mov cl, [rsi]
    cmp al, cl
    jne .eq_no
    test al, al
    jz .eq_yes
    inc rdi
    inc rsi
    jmp .eq_l
.eq_yes:
    mov eax, 1
    ret
.eq_no:
    xor eax, eax
    ret

parse_i64:
    xor r9d, r9d
    movzx eax, byte ptr [rdi]
    test al, al
    jz .pi_bad
    cmp al, '-'
    jne .pi_start
    mov r9d, 1
    inc rdi
    movzx eax, byte ptr [rdi]
    test al, al
    jz .pi_bad
.pi_start:
    xor r8, r8
.pi_l:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .pi_done
    cmp al, '0'
    jb .pi_bad
    cmp al, '9'
    ja .pi_bad
    sub al, '0'
    movzx rcx, al
    imul r8, r8, 10
    add r8, rcx
    inc rdi
    jmp .pi_l
.pi_done:
    test r9d, r9d
    jz .pi_pos
    neg r8
.pi_pos:
    mov rax, r8
    mov edx, 1
    ret
.pi_bad:
    xor edx, edx
    ret

print_i64_nl:
    lea rsi, [rip + buf + 63]
    mov byte ptr [rsi], 0
    dec rsi
    mov byte ptr [rsi], 10
    mov rax, rdi
    xor r8d, r8d
    test rax, rax
    jns .pi_fmt_pos
    mov r8d, 1
    neg rax
.pi_fmt_pos:
    mov rcx, 10
    test rax, rax
    jnz .pi_fmt_l
    dec rsi
    mov byte ptr [rsi], '0'
    jmp .pi_fmt_sign
.pi_fmt_l:
    xor edx, edx
    div rcx
    add dl, '0'
    dec rsi
    mov [rsi], dl
    test rax, rax
    jnz .pi_fmt_l
.pi_fmt_sign:
    test r8d, r8d
    jz .pi_fmt_out
    dec rsi
    mov byte ptr [rsi], '-'
.pi_fmt_out:
    mov edi, 1
    call print_fd
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_schema]
    call gs_cstr_eq
    test eax, eax
    jnz .do_schema

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_proof]
    call gs_cstr_eq
    test eax, eax
    jnz .do_proof

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_budget]
    call gs_cstr_eq
    test eax, eax
    jnz .do_budget

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_cmul]
    call gs_cstr_eq
    test eax, eax
    jnz .do_cmul

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_apply]
    call gs_cstr_eq
    test eax, eax
    jnz .do_apply

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_schema:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_schema]
    jmp .ok_print

.do_proof:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_proof]
    jmp .ok_print

.do_budget:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_budget]
    jmp .ok_print

.do_cmul:
    cmp r12, 4
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_num
    mov r14, rax
    mov rdi, [r13 + 24]
    call parse_i64
    test edx, edx
    jz .bad_num
    imul rax, r14
    mov rdi, rax
    call print_i64_nl
    xor edi, edi
    call gs_sys_exit_group

.do_apply:
    cmp r12, 5
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_num
    mov r14, rax
    mov rdi, [r13 + 24]
    call parse_i64
    test edx, edx
    jz .bad_num
    mov r15, rax
    mov rdi, [r13 + 32]
    call parse_i64
    test edx, edx
    jz .bad_num
    imul r15, r14
    add r15, rax
    mov rdi, r15
    call print_i64_nl
    xor edi, edi
    call gs_sys_exit_group

.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_num:
    mov edi, 2
    lea rsi, [rip + s_err_num]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
