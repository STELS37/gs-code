.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_curve <eps|unit|affine-den|abs <n>|round <n> <d>|same <x1> <y1> <x2> <y2>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_int:   .asciz "invalid-int\n"
s_err_div0:  .asciz "division-by-zero\n"
s_eps:       .asciz "31\n"
s_unit:      .asciz "2048\n"
s_aden:      .asciz "2097152\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_eps:       .asciz "eps"
c_unit:      .asciz "unit"
c_aden:      .asciz "affine-den"
c_abs:       .asciz "abs"
c_round:     .asciz "round"
c_same:      .asciz "same"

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
    jmp .pi_init
.pi_pos:
    cmp al, '+'
    jne .pi_init
    inc rdi
    mov al, [rdi]
    test al, al
    jz .pi_bad
.pi_init:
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
    lea rsi, [rip + c_eps]
    call gs_cstr_eq
    test eax, eax
    jnz .do_eps

    mov rdi, r14
    lea rsi, [rip + c_unit]
    call gs_cstr_eq
    test eax, eax
    jnz .do_unit

    mov rdi, r14
    lea rsi, [rip + c_aden]
    call gs_cstr_eq
    test eax, eax
    jnz .do_aden

    mov rdi, r14
    lea rsi, [rip + c_abs]
    call gs_cstr_eq
    test eax, eax
    jnz .do_abs

    mov rdi, r14
    lea rsi, [rip + c_round]
    call gs_cstr_eq
    test eax, eax
    jnz .do_round

    mov rdi, r14
    lea rsi, [rip + c_same]
    call gs_cstr_eq
    test eax, eax
    jnz .do_same

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_eps:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_eps]
    jmp .ok_print

.do_unit:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_unit]
    jmp .ok_print

.do_aden:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_aden]
    jmp .ok_print

.do_abs:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    test rax, rax
    jns 1f
    neg rax
1:  mov rdi, rax
    call fmt_i64_nl
    jmp .ok_print

.do_round:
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
    # half = d / 2 (trunc toward 0)
    mov rax, r15
    cqo
    mov rcx, 2
    idiv rcx
    mov rbx, rax
    cmp r14, 0
    jl .rnd_neg
    mov rax, r14
    add rax, rbx
    cqo
    idiv r15
    jmp .rnd_out
.rnd_neg:
    mov rax, r14
    neg rax
    add rax, rbx
    cqo
    idiv r15
    neg rax
.rnd_out:
    mov rdi, rax
    call fmt_i64_nl
    jmp .ok_print

.do_same:
    cmp r12, 6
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
    mov rdi, [r13 + 32]
    call parse_i64
    test edx, edx
    jz .bad_int
    cmp rax, r14
    jne .no
    mov rdi, [r13 + 40]
    call parse_i64
    test edx, edx
    jz .bad_int
    cmp rax, r15
    jne .no
    jmp .yes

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
