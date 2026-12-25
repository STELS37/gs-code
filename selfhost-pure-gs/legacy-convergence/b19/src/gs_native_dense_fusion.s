.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_dense_fusion <is-ring-op <op>|is-scalar-type <t>|default-first-capture|default-clock-pos>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"
s_2:         .asciz "2\n"
s_1:         .asciz "1\n"

c_ring:      .asciz "is-ring-op"
c_scalar:    .asciz "is-scalar-type"
c_first:     .asciz "default-first-capture"
c_clock:     .asciz "default-clock-pos"

r_add:       .asciz "add"
r_sub:       .asciz "sub"
r_mul:       .asciz "mul"
r_neg:       .asciz "neg"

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
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_ring]
    call gs_cstr_eq
    test eax, eax
    jnz .do_ring

    mov rdi, r14
    lea rsi, [rip + c_scalar]
    call gs_cstr_eq
    test eax, eax
    jnz .do_scalar

    mov rdi, r14
    lea rsi, [rip + c_first]
    call gs_cstr_eq
    test eax, eax
    jnz .do_first

    mov rdi, r14
    lea rsi, [rip + c_clock]
    call gs_cstr_eq
    test eax, eax
    jnz .do_clock

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_first:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_2]
    jmp .ok_print

.do_clock:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_1]
    jmp .ok_print

.do_ring:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14
    lea rsi, [rip + r_add]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + r_sub]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + r_mul]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + r_neg]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    jmp .no

.do_scalar:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14
    lea rsi, [rip + t_int]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + t_bool]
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
