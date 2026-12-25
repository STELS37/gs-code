.intel_syntax noprefix
.global _start

.section .rodata
s_usage:          .asciz "USAGE: gs_native_components <schema|binding-schema|slot <n>>\n"
s_err_cmd:        .asciz "unknown-command\n"
s_err_slot:       .asciz "invalid-slot\n"

c_schema:         .asciz "schema"
c_binding_schema: .asciz "binding-schema"
c_slot:           .asciz "slot"

v_schema:         .asciz "gs-code/native-component-v1\n"
v_binding_schema: .asciz "gs-code/native-component-bindings-v1\n"
s_dollar:         .asciz "$"
s_nl:             .asciz "\n"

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

is_digits:
    mov al, [rdi]
    test al, al
    jz .id_no
.id_l:
    mov al, [rdi]
    test al, al
    jz .id_yes
    cmp al, '0'
    jb .id_no
    cmp al, '9'
    ja .id_no
    inc rdi
    jmp .id_l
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
    lea rsi, [rip + c_schema]
    call gs_cstr_eq
    test rax, rax
    jnz .do_schema

    mov rdi, r14
    lea rsi, [rip + c_binding_schema]
    call gs_cstr_eq
    test rax, rax
    jnz .do_binding_schema

    mov rdi, r14
    lea rsi, [rip + c_slot]
    call gs_cstr_eq
    test rax, rax
    jnz .do_slot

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

.do_binding_schema:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_binding_schema]
    jmp .ok_print

.do_slot:
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]
    mov rdi, r15
    call is_digits
    test rax, rax
    jz .bad_slot
    mov edi, 1
    lea rsi, [rip + s_dollar]
    call print_fd
    mov edi, 1
    mov rsi, r15
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_slot:
    mov edi, 2
    lea rsi, [rip + s_err_slot]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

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
