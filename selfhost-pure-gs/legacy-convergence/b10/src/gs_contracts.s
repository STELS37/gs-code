.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_contracts <types|max-depth|is-id <s>|is-type <s>>\n"
s_err_cmd:    .asciz "unknown-command\n"

c_types:      .asciz "types"
c_max_depth:  .asciz "max-depth"
c_is_id:      .asciz "is-id"
c_is_type:    .asciz "is-type"

v_types:      .asciz "int\nbool\nstring\n"
v_max_depth:  .asciz "128\n"
v_one:        .asciz "1\n"
v_zero:       .asciz "0\n"

t_int:        .asciz "int"
t_bool:       .asciz "bool"
t_string:     .asciz "string"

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

# Matches /^[A-Za-z_][A-Za-z0-9_.-]*$/
is_id:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .id_no
    cmp al, '_'
    je .id_rest
    cmp al, 'A'
    jb .id_no
    cmp al, 'Z'
    jbe .id_rest
    cmp al, 'a'
    jb .id_no
    cmp al, 'z'
    ja .id_no
.id_rest:
    inc rdi
    movzx eax, byte ptr [rdi]
    test al, al
    jz .id_yes
    cmp al, '_'
    je .id_rest
    cmp al, '.'
    je .id_rest
    cmp al, '-'
    je .id_rest
    cmp al, '0'
    jb .id_no
    cmp al, '9'
    jbe .id_rest
    cmp al, 'A'
    jb .id_no
    cmp al, 'Z'
    jbe .id_rest
    cmp al, 'a'
    jb .id_no
    cmp al, 'z'
    ja .id_no
    jmp .id_rest
.id_yes:
    mov eax, 1
    ret
.id_no:
    xor eax, eax
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_types]
    call gs_cstr_eq
    test rax, rax
    jnz .do_types

    mov rdi, r14
    lea rsi, [rip + c_max_depth]
    call gs_cstr_eq
    test rax, rax
    jnz .do_max_depth

    mov rdi, r14
    lea rsi, [rip + c_is_id]
    call gs_cstr_eq
    test rax, rax
    jnz .do_is_id

    mov rdi, r14
    lea rsi, [rip + c_is_type]
    call gs_cstr_eq
    test rax, rax
    jnz .do_is_type

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_types:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_types]
    jmp .ok_print
.do_max_depth:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_max_depth]
    jmp .ok_print

.do_is_id:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call is_id
    test rax, rax
    jnz .print_one
    lea rsi, [rip + v_zero]
    jmp .ok_print

.do_is_type:
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]

    mov rdi, r15
    lea rsi, [rip + t_int]
    call gs_cstr_eq
    test rax, rax
    jnz .print_one

    mov rdi, r15
    lea rsi, [rip + t_bool]
    call gs_cstr_eq
    test rax, rax
    jnz .print_one

    mov rdi, r15
    lea rsi, [rip + t_string]
    call gs_cstr_eq
    test rax, rax
    jnz .print_one

    lea rsi, [rip + v_zero]
    jmp .ok_print

.print_one:
    lea rsi, [rip + v_one]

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
