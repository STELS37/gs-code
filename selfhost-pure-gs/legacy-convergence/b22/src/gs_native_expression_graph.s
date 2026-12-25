.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_expression_graph <schema|error-prefix|cycle-error|is-commutative-op <op>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_schema:    .asciz "gs-code/native-expression-dag-v1\n"
s_pref:      .asciz "GS invalid native expression graph\n"
s_cycle:     .asciz "GS expression graph cycle\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_schema:    .asciz "schema"
c_pref:      .asciz "error-prefix"
c_cycle:     .asciz "cycle-error"
c_comm:      .asciz "is-commutative-op"

o_plus:      .asciz "+"
o_mul:       .asciz "*"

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

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_schema]
    call gs_cstr_eq
    test eax, eax
    jnz .do_schema

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_pref]
    call gs_cstr_eq
    test eax, eax
    jnz .do_pref

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_cycle]
    call gs_cstr_eq
    test eax, eax
    jnz .do_cycle

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_comm]
    call gs_cstr_eq
    test eax, eax
    jnz .do_comm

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

.do_pref:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_pref]
    jmp .ok_print

.do_cycle:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_cycle]
    jmp .ok_print

.do_comm:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    lea rsi, [rip + o_plus]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, [r13 + 16]
    lea rsi, [rip + o_mul]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    jmp .no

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

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
