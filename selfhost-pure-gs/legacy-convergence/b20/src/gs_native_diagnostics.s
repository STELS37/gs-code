.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_diagnostics <type-alias <name>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_alias: .asciz "unknown-alias\n"
r_text:      .asciz "text\n"
r_int:       .asciz "int\n"
r_bool:      .asciz "bool\n"
r_ints:      .asciz "ints\n"

c_alias:     .asciz "type-alias"

a_string:    .asciz "string"
a_str:       .asciz "str"
a_String:    .asciz "String"
a_number:    .asciz "number"
a_integer:   .asciz "integer"
a_Integer:   .asciz "Integer"
a_i64:       .asciz "i64"
a_i32:       .asciz "i32"
a_u64:       .asciz "u64"
a_u32:       .asciz "u32"
a_bigint:    .asciz "bigint"
a_BigInt:    .asciz "BigInt"
a_boolean:   .asciz "boolean"
a_Boolean:   .asciz "Boolean"
a_intarr:    .asciz "int[]"
a_intslist:  .asciz "ints_list"
a_array:     .asciz "array"
a_list:      .asciz "list"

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

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_alias]
    call gs_cstr_eq
    test eax, eax
    jz .bad_cmd

    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]

    # text aliases
    mov rdi, r14
    lea rsi, [rip + a_string]
    call gs_cstr_eq
    test eax, eax
    jnz .out_text
    mov rdi, r14
    lea rsi, [rip + a_str]
    call gs_cstr_eq
    test eax, eax
    jnz .out_text
    mov rdi, r14
    lea rsi, [rip + a_String]
    call gs_cstr_eq
    test eax, eax
    jnz .out_text

    # int aliases
    mov rdi, r14
    lea rsi, [rip + a_number]
    call gs_cstr_eq
    test eax, eax
    jnz .out_int
    mov rdi, r14
    lea rsi, [rip + a_integer]
    call gs_cstr_eq
    test eax, eax
    jnz .out_int
    mov rdi, r14
    lea rsi, [rip + a_Integer]
    call gs_cstr_eq
    test eax, eax
    jnz .out_int
    mov rdi, r14
    lea rsi, [rip + a_i64]
    call gs_cstr_eq
    test eax, eax
    jnz .out_int
    mov rdi, r14
    lea rsi, [rip + a_i32]
    call gs_cstr_eq
    test eax, eax
    jnz .out_int
    mov rdi, r14
    lea rsi, [rip + a_u64]
    call gs_cstr_eq
    test eax, eax
    jnz .out_int
    mov rdi, r14
    lea rsi, [rip + a_u32]
    call gs_cstr_eq
    test eax, eax
    jnz .out_int
    mov rdi, r14
    lea rsi, [rip + a_bigint]
    call gs_cstr_eq
    test eax, eax
    jnz .out_int
    mov rdi, r14
    lea rsi, [rip + a_BigInt]
    call gs_cstr_eq
    test eax, eax
    jnz .out_int

    # bool aliases
    mov rdi, r14
    lea rsi, [rip + a_boolean]
    call gs_cstr_eq
    test eax, eax
    jnz .out_bool
    mov rdi, r14
    lea rsi, [rip + a_Boolean]
    call gs_cstr_eq
    test eax, eax
    jnz .out_bool

    # ints aliases
    mov rdi, r14
    lea rsi, [rip + a_intarr]
    call gs_cstr_eq
    test eax, eax
    jnz .out_ints
    mov rdi, r14
    lea rsi, [rip + a_intslist]
    call gs_cstr_eq
    test eax, eax
    jnz .out_ints
    mov rdi, r14
    lea rsi, [rip + a_array]
    call gs_cstr_eq
    test eax, eax
    jnz .out_ints
    mov rdi, r14
    lea rsi, [rip + a_list]
    call gs_cstr_eq
    test eax, eax
    jnz .out_ints

    mov edi, 2
    lea rsi, [rip + s_err_alias]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.out_text:
    lea rsi, [rip + r_text]
    jmp .ok_print
.out_int:
    lea rsi, [rip + r_int]
    jmp .ok_print
.out_bool:
    lea rsi, [rip + r_bool]
    jmp .ok_print
.out_ints:
    lea rsi, [rip + r_ints]
.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_cmd:
    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
