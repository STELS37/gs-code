.intel_syntax noprefix
.global _start

.section .rodata
s_usage:    .asciz "USAGE: gs_native_tensor_backend <backends|flags|is-linear <name>>\n"
s_err_unk:  .asciz "ERROR: GS unknown tensor backend\n"
s_cmd_bk:   .asciz "backends"
s_cmd_fl:   .asciz "flags"
s_cmd_lin:  .asciz "is-linear"
s_yes:      .asciz "YES\n"
s_no:       .asciz "NO\n"

s_backends:
    .ascii "auto\n"
    .ascii "js\n"
    .ascii "wasm-simd\n"
    .ascii "cpu-scalar\n"
    .ascii "cpu-avx2\n"
    .ascii "cpu-avx512\n"
    .asciz "wasm-hybrid\n"

s_flags:
    .ascii "-std=c11\n"
    .ascii "-O3\n"
    .ascii "-fPIC\n"
    .ascii "-shared\n"
    .ascii "-fno-fast-math\n"
    .ascii "-ffp-contract=off\n"
    .ascii "-fno-tree-vectorize\n"
    .ascii "-fexcess-precision=standard\n"
    .asciz "-fopenmp\n"

b_auto:   .asciz "auto"
b_js:     .asciz "js"
b_wsimd:  .asciz "wasm-simd"
b_cscal:  .asciz "cpu-scalar"
b_cavx2:  .asciz "cpu-avx2"
b_cavx5:  .asciz "cpu-avx512"
b_whyb:   .asciz "wasm-hybrid"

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

eq_cstr:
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
    lea rsi, [rip + s_cmd_bk]
    call eq_cstr
    test eax, eax
    jz .chk_fl
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_backends]
    jmp .ok

.chk_fl:
    mov rdi, r14
    lea rsi, [rip + s_cmd_fl]
    call eq_cstr
    test eax, eax
    jz .chk_lin
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_flags]
    jmp .ok

.chk_lin:
    mov rdi, r14
    lea rsi, [rip + s_cmd_lin]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jne .usage

    mov r15, [r13 + 16]

    mov rdi, r15
    lea rsi, [rip + b_wsimd]
    call eq_cstr
    test eax, eax
    jnz .ret_yes

    mov rdi, r15
    lea rsi, [rip + b_whyb]
    call eq_cstr
    test eax, eax
    jnz .ret_yes

    mov rdi, r15
    lea rsi, [rip + b_auto]
    call eq_cstr
    test eax, eax
    jnz .ret_no

    mov rdi, r15
    lea rsi, [rip + b_js]
    call eq_cstr
    test eax, eax
    jnz .ret_no

    mov rdi, r15
    lea rsi, [rip + b_cscal]
    call eq_cstr
    test eax, eax
    jnz .ret_no

    mov rdi, r15
    lea rsi, [rip + b_cavx2]
    call eq_cstr
    test eax, eax
    jnz .ret_no

    mov rdi, r15
    lea rsi, [rip + b_cavx5]
    call eq_cstr
    test eax, eax
    jnz .ret_no

    mov edi, 2
    lea rsi, [rip + s_err_unk]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.ret_yes:
    lea rsi, [rip + s_yes]
    jmp .ok
.ret_no:
    lea rsi, [rip + s_no]

.ok:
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
