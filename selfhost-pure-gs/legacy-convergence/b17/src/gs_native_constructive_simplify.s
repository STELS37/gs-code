.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_constructive_simplify <max-env|max-path-visits|max-diff-nodes|opposite <op>|eval-int-cmp <op> <c>|gcd <a> <b>|ceil-div <a> <b>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_op:    .asciz "invalid-op\n"
s_err_int:   .asciz "invalid-int\n"
s_err_div0:  .asciz "division-by-zero\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"
s_32:        .asciz "32\n"
s_512:       .asciz "512\n"
s_16:        .asciz "16\n"

c_max_env:   .asciz "max-env"
c_max_pv:    .asciz "max-path-visits"
c_max_dn:    .asciz "max-diff-nodes"
c_opp:       .asciz "opposite"
c_eval_cmp:  .asciz "eval-int-cmp"
c_gcd:       .asciz "gcd"
c_cdiv:      .asciz "ceil-div"

op_eq:       .asciz "eq"
op_ne:       .asciz "ne"
op_lt:       .asciz "lt"
op_lte:      .asciz "lte"
op_gt:       .asciz "gt"
op_gte:      .asciz "gte"

r_eq:        .asciz "eq\n"
r_ne:        .asciz "ne\n"
r_lt:        .asciz "lt\n"
r_lte:       .asciz "lte\n"
r_gt:        .asciz "gt\n"
r_gte:       .asciz "gte\n"

.section .bss
out_buf:     .skip 64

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

# parse_i64(rdi=str) -> rax=val, edx=1 ok / 0 fail
parse_i64:
    mov al, [rdi]
    test al, al
    jz .pi_bad
    xor r8d, r8d
    cmp al, '-'
    jne .pi_pos
    mov r8d, 1
    inc rdi
    mov al, [rdi]
    test al, al
    jz .pi_bad
    jmp .pi_loop_init
.pi_pos:
    cmp al, '+'
    jne .pi_loop_init
    inc rdi
    mov al, [rdi]
    test al, al
    jz .pi_bad
.pi_loop_init:
    xor rax, rax
.pi_loop:
    movzx ecx, byte ptr [rdi]
    test ecx, ecx
    jz .pi_done
    sub ecx, '0'
    cmp ecx, 9
    ja .pi_bad
    imul rax, rax, 10
    jo .pi_bad
    add rax, rcx
    jo .pi_bad
    inc rdi
    jmp .pi_loop
.pi_done:
    test r8d, r8d
    jz .pi_ok
    neg rax
.pi_ok:
    mov edx, 1
    ret
.pi_bad:
    xor eax, eax
    xor edx, edx
    ret

# fmt_i64_nl(rdi=val) -> rsi=out_buf ptr
fmt_i64_nl:
    lea r9, [rip + out_buf + 62]
    mov byte ptr [r9 + 1], 0
    mov byte ptr [r9], 10
    mov rax, rdi
    xor r8d, r8d
    test rax, rax
    jns .fi_pos
    mov r8d, 1
    neg rax
.fi_pos:
    mov rcx, 10
.fi_loop:
    xor edx, edx
    div rcx
    add dl, '0'
    dec r9
    mov [r9], dl
    test rax, rax
    jnz .fi_loop
    test r8d, r8d
    jz .fi_ret
    dec r9
    mov byte ptr [r9], '-'
.fi_ret:
    mov rsi, r9
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_max_env]
    call gs_cstr_eq
    test eax, eax
    jnz .do_max_env

    mov rdi, r14
    lea rsi, [rip + c_max_pv]
    call gs_cstr_eq
    test eax, eax
    jnz .do_max_pv

    mov rdi, r14
    lea rsi, [rip + c_max_dn]
    call gs_cstr_eq
    test eax, eax
    jnz .do_max_dn

    mov rdi, r14
    lea rsi, [rip + c_opp]
    call gs_cstr_eq
    test eax, eax
    jnz .do_opp

    mov rdi, r14
    lea rsi, [rip + c_eval_cmp]
    call gs_cstr_eq
    test eax, eax
    jnz .do_eval_cmp

    mov rdi, r14
    lea rsi, [rip + c_gcd]
    call gs_cstr_eq
    test eax, eax
    jnz .do_gcd

    mov rdi, r14
    lea rsi, [rip + c_cdiv]
    call gs_cstr_eq
    test eax, eax
    jnz .do_cdiv

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_max_env:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_32]
    jmp .ok_print

.do_max_pv:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_512]
    jmp .ok_print

.do_max_dn:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_16]
    jmp .ok_print

.do_opp:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]

    mov rdi, r14
    lea rsi, [rip + op_eq]
    call gs_cstr_eq
    test eax, eax
    jz 1f
    lea rsi, [rip + r_ne]
    jmp .ok_print
1:  mov rdi, r14
    lea rsi, [rip + op_ne]
    call gs_cstr_eq
    test eax, eax
    jz 2f
    lea rsi, [rip + r_eq]
    jmp .ok_print
2:  mov rdi, r14
    lea rsi, [rip + op_lt]
    call gs_cstr_eq
    test eax, eax
    jz 3f
    lea rsi, [rip + r_gte]
    jmp .ok_print
3:  mov rdi, r14
    lea rsi, [rip + op_lte]
    call gs_cstr_eq
    test eax, eax
    jz 4f
    lea rsi, [rip + r_gt]
    jmp .ok_print
4:  mov rdi, r14
    lea rsi, [rip + op_gt]
    call gs_cstr_eq
    test eax, eax
    jz 5f
    lea rsi, [rip + r_lte]
    jmp .ok_print
5:  mov rdi, r14
    lea rsi, [rip + op_gte]
    call gs_cstr_eq
    test eax, eax
    jz .bad_op
    lea rsi, [rip + r_lt]
    jmp .ok_print

.do_eval_cmp:
    cmp r12, 4
    jne .usage
    mov rdi, [r13 + 24]
    call parse_i64
    test edx, edx
    jz .bad_int
    mov r15, rax
    mov r14, [r13 + 16]

    mov rdi, r14
    lea rsi, [rip + op_eq]
    call gs_cstr_eq
    test eax, eax
    jz 1f
    test r15, r15
    jz .yes
    jmp .no
1:  mov rdi, r14
    lea rsi, [rip + op_ne]
    call gs_cstr_eq
    test eax, eax
    jz 2f
    test r15, r15
    jnz .yes
    jmp .no
2:  mov rdi, r14
    lea rsi, [rip + op_lt]
    call gs_cstr_eq
    test eax, eax
    jz 3f
    test r15, r15
    js .yes
    jmp .no
3:  mov rdi, r14
    lea rsi, [rip + op_lte]
    call gs_cstr_eq
    test eax, eax
    jz 4f
    cmp r15, 0
    jle .yes
    jmp .no
4:  mov rdi, r14
    lea rsi, [rip + op_gt]
    call gs_cstr_eq
    test eax, eax
    jz 5f
    cmp r15, 0
    jg .yes
    jmp .no
5:  mov rdi, r14
    lea rsi, [rip + op_gte]
    call gs_cstr_eq
    test eax, eax
    jz .bad_op
    cmp r15, 0
    jge .yes
    jmp .no

.do_gcd:
    cmp r12, 4
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    test rax, rax
    jns 1f
    neg rax
1:  mov r14, rax
    mov rdi, [r13 + 24]
    call parse_i64
    test edx, edx
    jz .bad_int
    test rax, rax
    jns 2f
    neg rax
2:  mov r15, rax
.gcd_loop:
    test r15, r15
    jz .gcd_done
    mov rax, r14
    xor edx, edx
    div r15
    mov r14, r15
    mov r15, rdx
    jmp .gcd_loop
.gcd_done:
    mov rdi, r14
    call fmt_i64_nl
    jmp .ok_print

.do_cdiv:
    cmp r12, 4
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    mov r14, rax
    mov rdi, [r13 + 24]
    call parse_i64
    test edx, edx
    jz .bad_int
    mov r15, rax
    test r15, r15
    jz .div0
    # ceilDiv(a, b) for b > 0: q = trunc(a/b); if rem > 0 then q + 1
    mov rax, r14
    cqo
    idiv r15
    cmp r15, 0
    jg .cdiv_pos_b
    # normalize if b < 0: same sign remainder means ceil goes up
    test rdx, rdx
    jns .cdiv_done
    inc rax
    jmp .cdiv_done
.cdiv_pos_b:
    test rdx, rdx
    jle .cdiv_done
    inc rax
.cdiv_done:
    mov rdi, rax
    call fmt_i64_nl
    jmp .ok_print

.yes:
    lea rsi, [rip + s_true]
    jmp .ok_print
.no:
    lea rsi, [rip + s_false]
.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_op:
    mov edi, 2
    lea rsi, [rip + s_err_op]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.bad_int:
    mov edi, 2
    lea rsi, [rip + s_err_int]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.div0:
    mov edi, 2
    lea rsi, [rip + s_err_div0]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
