.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_fixed_projection <error-prefix|is-scalar <t>|default-leaf <t>|cache-limit>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_type:  .asciz "unsupported-type\n"
s_pref:      .asciz "GS fixed coordinates: \n"
s_cache:     .asciz "256\n"
s_zero:      .asciz "0\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_pref:      .asciz "error-prefix"
c_scalar:    .asciz "is-scalar"
c_def:       .asciz "default-leaf"
c_cache:     .asciz "cache-limit"

t_int:       .asciz "int"
t_bool:      .asciz "bool"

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
    lea rsi, [rip + c_pref]
    call gs_cstr_eq
    test eax, eax
    jnz .do_pref

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_scalar]
    call gs_cstr_eq
    test eax, eax
    jnz .do_scalar

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_def]
    call gs_cstr_eq
    test eax, eax
    jnz .do_def

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_cache]
    call gs_cstr_eq
    test eax, eax
    jnz .do_cache

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_pref:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_pref]
    jmp .ok_print

.do_cache:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_cache]
    jmp .ok_print

.do_scalar:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    lea rsi, [rip + t_int]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, [r13 + 16]
    lea rsi, [rip + t_bool]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    jmp .no

.do_def:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    lea rsi, [rip + t_int]
    call gs_cstr_eq
    test eax, eax
    jnz .def_int
    mov rdi, [r13 + 16]
    lea rsi, [rip + t_bool]
    call gs_cstr_eq
    test eax, eax
    jnz .no
    mov edi, 2
    lea rsi, [rip + s_err_type]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.def_int:
    lea rsi, [rip + s_zero]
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

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
