.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_http_shapes <schema|types|kinds|check-type <t>|check-role <r>>\n"
s_err_cmd:    .asciz "unknown-command\n"

c_schema:     .asciz "schema"
c_types:      .asciz "types"
c_kinds:      .asciz "kinds"
c_check_type: .asciz "check-type"
c_check_role: .asciz "check-role"

v_schema:     .asciz "gs-code/http-shapes-v1\n"
v_types:      .asciz "string\nnumber\nboolean\nnull\nunknown\n"
v_kinds:      .asciz "expected\nobserved\n"
v_expected:   .asciz "expected\n"
v_observed:   .asciz "observed\n"
v_one:        .asciz "1\n"
v_zero:       .asciz "0\n"

t_string:     .asciz "string"
t_number:     .asciz "number"
t_boolean:    .asciz "boolean"
t_null:       .asciz "null"
t_unknown:    .asciz "unknown"
r_consume:    .asciz "consume"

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

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_schema]
    call gs_cstr_eq
    test rax, rax
    jnz .do_schema

    mov rdi, r14
    lea rsi, [rip + c_types]
    call gs_cstr_eq
    test rax, rax
    jnz .do_types

    mov rdi, r14
    lea rsi, [rip + c_kinds]
    call gs_cstr_eq
    test rax, rax
    jnz .do_kinds

    mov rdi, r14
    lea rsi, [rip + c_check_type]
    call gs_cstr_eq
    test rax, rax
    jnz .do_check_type

    mov rdi, r14
    lea rsi, [rip + c_check_role]
    call gs_cstr_eq
    test rax, rax
    jnz .do_check_role

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_schema:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_schema]
    jmp .ok_print
.do_types:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_types]
    jmp .ok_print
.do_kinds:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_kinds]
    jmp .ok_print

.do_check_type:
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]

    mov rdi, r15
    lea rsi, [rip + t_string]
    call gs_cstr_eq
    test rax, rax
    jnz .type_yes

    mov rdi, r15
    lea rsi, [rip + t_number]
    call gs_cstr_eq
    test rax, rax
    jnz .type_yes

    mov rdi, r15
    lea rsi, [rip + t_boolean]
    call gs_cstr_eq
    test rax, rax
    jnz .type_yes

    mov rdi, r15
    lea rsi, [rip + t_null]
    call gs_cstr_eq
    test rax, rax
    jnz .type_yes

    mov rdi, r15
    lea rsi, [rip + t_unknown]
    call gs_cstr_eq
    test rax, rax
    jnz .type_yes

    lea rsi, [rip + v_zero]
    jmp .ok_print
.type_yes:
    lea rsi, [rip + v_one]
    jmp .ok_print

.do_check_role:
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]
    mov rdi, r15
    lea rsi, [rip + r_consume]
    call gs_cstr_eq
    test rax, rax
    jnz .role_exp
    lea rsi, [rip + v_observed]
    jmp .ok_print
.role_exp:
    lea rsi, [rip + v_expected]
    jmp .ok_print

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
