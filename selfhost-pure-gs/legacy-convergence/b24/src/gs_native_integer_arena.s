.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_integer_arena <error-prefix|cmp-code <op>|logic-code <op>|is-scalar <t>>\n"
s_err_cmd: .asciz "unknown-command\n"
s_err_op:  .asciz "unknown-op\n"
s_pref:    .asciz "GS integer arena: \n"
s_true:    .asciz "true\n"
s_false:   .asciz "false\n"
s_0: .asciz "0\n"
s_1: .asciz "1\n"
s_2: .asciz "2\n"
s_3: .asciz "3\n"
s_4: .asciz "4\n"
s_5: .asciz "5\n"

c_pref:    .asciz "error-prefix"
c_cmp:     .asciz "cmp-code"
c_logic:   .asciz "logic-code"
c_scalar:  .asciz "is-scalar"

o_eq:  .asciz "eq"
o_ne:  .asciz "ne"
o_lt:  .asciz "lt"
o_lte: .asciz "lte"
o_gt:  .asciz "gt"
o_gte: .asciz "gte"

o_and: .asciz "and"
o_or:  .asciz "or"
o_not: .asciz "not"

t_int:  .asciz "int"
t_bool: .asciz "bool"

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

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov rdi, [r13 + 8]; lea rsi, [rip + c_pref];   call gs_cstr_eq; test eax, eax; jnz .do_pref
    mov rdi, [r13 + 8]; lea rsi, [rip + c_cmp];    call gs_cstr_eq; test eax, eax; jnz .do_cmp
    mov rdi, [r13 + 8]; lea rsi, [rip + c_logic];  call gs_cstr_eq; test eax, eax; jnz .do_logic
    mov rdi, [r13 + 8]; lea rsi, [rip + c_scalar]; call gs_cstr_eq; test eax, eax; jnz .do_scalar

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_pref:
    cmp r12, 2; jne .usage
    lea rsi, [rip + s_pref]; jmp .ok_print

.do_cmp:
    cmp r12, 3; jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14; lea rsi, [rip + o_eq];  call gs_cstr_eq; test eax, eax; jnz .p0
    mov rdi, r14; lea rsi, [rip + o_ne];  call gs_cstr_eq; test eax, eax; jnz .p1
    mov rdi, r14; lea rsi, [rip + o_lt];  call gs_cstr_eq; test eax, eax; jnz .p2
    mov rdi, r14; lea rsi, [rip + o_lte]; call gs_cstr_eq; test eax, eax; jnz .p3
    mov rdi, r14; lea rsi, [rip + o_gt];  call gs_cstr_eq; test eax, eax; jnz .p4
    mov rdi, r14; lea rsi, [rip + o_gte]; call gs_cstr_eq; test eax, eax; jnz .p5
    jmp .bad_op

.do_logic:
    cmp r12, 3; jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14; lea rsi, [rip + o_and]; call gs_cstr_eq; test eax, eax; jnz .p0
    mov rdi, r14; lea rsi, [rip + o_or];  call gs_cstr_eq; test eax, eax; jnz .p1
    mov rdi, r14; lea rsi, [rip + o_not]; call gs_cstr_eq; test eax, eax; jnz .p2
    jmp .bad_op

.do_scalar:
    cmp r12, 3; jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14; lea rsi, [rip + t_int];  call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + t_bool]; call gs_cstr_eq; test eax, eax; jnz .yes
    jmp .no

.p0: lea rsi, [rip + s_0]; jmp .ok_print
.p1: lea rsi, [rip + s_1]; jmp .ok_print
.p2: lea rsi, [rip + s_2]; jmp .ok_print
.p3: lea rsi, [rip + s_3]; jmp .ok_print
.p4: lea rsi, [rip + s_4]; jmp .ok_print
.p5: lea rsi, [rip + s_5]; jmp .ok_print
.yes: lea rsi, [rip + s_true]; jmp .ok_print
.no:  lea rsi, [rip + s_false]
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

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
