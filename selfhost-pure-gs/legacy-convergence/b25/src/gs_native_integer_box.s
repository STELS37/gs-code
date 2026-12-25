.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_integer_box <flip-op <op>|is-box-op <op>|clamp-min <a> <b>|clamp-max <a> <b>>\n"
s_err_cmd: .asciz "unknown-command\n"
s_err_op:  .asciz "unknown-op\n"
s_err_num: .asciz "invalid-number\n"
s_true:    .asciz "true\n"
s_false:   .asciz "false\n"

s_lt:  .asciz "lt\n"
s_lte: .asciz "lte\n"
s_gt:  .asciz "gt\n"
s_gte: .asciz "gte\n"
s_eq:  .asciz "eq\n"

c_flip: .asciz "flip-op"
c_isop: .asciz "is-box-op"
c_min:  .asciz "clamp-min"
c_max:  .asciz "clamp-max"

o_lt:  .asciz "lt"
o_lte: .asciz "lte"
o_gt:  .asciz "gt"
o_gte: .asciz "gte"
o_eq:  .asciz "eq"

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
    jns .pf_pos
    mov r8d, 1
    neg rax
.pf_pos:
    mov rcx, 10
    test rax, rax
    jnz .pf_l
    dec rsi
    mov byte ptr [rsi], '0'
    jmp .pf_sign
.pf_l:
    xor edx, edx
    div rcx
    add dl, '0'
    dec rsi
    mov [rsi], dl
    test rax, rax
    jnz .pf_l
.pf_sign:
    test r8d, r8d
    jz .pf_out
    dec rsi
    mov byte ptr [rsi], '-'
.pf_out:
    mov edi, 1
    call print_fd
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov rdi, [r13 + 8]; lea rsi, [rip + c_flip]; call gs_cstr_eq; test eax, eax; jnz .do_flip
    mov rdi, [r13 + 8]; lea rsi, [rip + c_isop]; call gs_cstr_eq; test eax, eax; jnz .do_isop
    mov rdi, [r13 + 8]; lea rsi, [rip + c_min];  call gs_cstr_eq; test eax, eax; jnz .do_min
    mov rdi, [r13 + 8]; lea rsi, [rip + c_max];  call gs_cstr_eq; test eax, eax; jnz .do_max

    mov edi, 2; lea rsi, [rip + s_err_cmd]; call print_fd; mov edi, 2; call gs_sys_exit_group

.do_flip:
    cmp r12, 3; jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14; lea rsi, [rip + o_lt];  call gs_cstr_eq; test eax, eax; jnz .p_gt
    mov rdi, r14; lea rsi, [rip + o_lte]; call gs_cstr_eq; test eax, eax; jnz .p_gte
    mov rdi, r14; lea rsi, [rip + o_gt];  call gs_cstr_eq; test eax, eax; jnz .p_lt
    mov rdi, r14; lea rsi, [rip + o_gte]; call gs_cstr_eq; test eax, eax; jnz .p_lte
    mov rdi, r14; lea rsi, [rip + o_eq];  call gs_cstr_eq; test eax, eax; jnz .p_eq
    mov edi, 2; lea rsi, [rip + s_err_op]; call print_fd; mov edi, 2; call gs_sys_exit_group

.do_isop:
    cmp r12, 3; jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14; lea rsi, [rip + o_lt];  call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + o_lte]; call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + o_gt];  call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + o_gte]; call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + o_eq];  call gs_cstr_eq; test eax, eax; jnz .yes
    jmp .no

.do_min:
    cmp r12, 4; jne .usage
    mov rdi, [r13 + 16]; call parse_i64; test edx, edx; jz .bad_num; mov r14, rax
    mov rdi, [r13 + 24]; call parse_i64; test edx, edx; jz .bad_num
    cmp r14, rax
    cmovl rax, r14
    mov rdi, rax; call print_i64_nl
    xor edi, edi; call gs_sys_exit_group

.do_max:
    cmp r12, 4; jne .usage
    mov rdi, [r13 + 16]; call parse_i64; test edx, edx; jz .bad_num; mov r14, rax
    mov rdi, [r13 + 24]; call parse_i64; test edx, edx; jz .bad_num
    cmp r14, rax
    cmovg rax, r14
    mov rdi, rax; call print_i64_nl
    xor edi, edi; call gs_sys_exit_group

.p_lt:  lea rsi, [rip + s_lt];  jmp .ok_print
.p_lte: lea rsi, [rip + s_lte]; jmp .ok_print
.p_gt:  lea rsi, [rip + s_gt];  jmp .ok_print
.p_gte: lea rsi, [rip + s_gte]; jmp .ok_print
.p_eq:  lea rsi, [rip + s_eq];  jmp .ok_print
.yes:   lea rsi, [rip + s_true]; jmp .ok_print
.no:    lea rsi, [rip + s_false]
.ok_print:
    mov edi, 1; call print_fd; xor edi, edi; call gs_sys_exit_group
.bad_num:
    mov edi, 2; lea rsi, [rip + s_err_num]; call print_fd; mov edi, 2; call gs_sys_exit_group
.usage:
    mov edi, 2; lea rsi, [rip + s_usage]; call print_fd; mov edi, 2; call gs_sys_exit_group
