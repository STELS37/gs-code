.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_tensor_dispatch <schema|cpu-modes|formats|objectives|omp-env>\n"
s_cmd_sch: .asciz "schema"
s_cmd_cpu: .asciz "cpu-modes"
s_cmd_fmt: .asciz "formats"
s_cmd_obj: .asciz "objectives"
s_cmd_omp: .asciz "omp-env"

s_sch:
    .asciz "gs-code/native-tensor-dispatch-v1\n"

s_cpu:
    .ascii "cpu-scalar\n"
    .ascii "cpu-avx2\n"
    .asciz "cpu-avx512\n"

s_fmt:
    .ascii "fp16\n"
    .ascii "bf16\n"
    .ascii "int8\n"
    .ascii "int4\n"
    .ascii "ggml-f32\n"
    .ascii "ggml-f16\n"
    .ascii "ggml-q8_0\n"
    .ascii "ggml-q4_k\n"
    .ascii "ggml-iq4_nl\n"
    .asciz "ggml-bf16\n"

s_obj:
    .ascii "latency\n"
    .asciz "cpu-time\n"

s_omp:
    .ascii "OMP_DYNAMIC\n"
    .ascii "OMP_THREAD_LIMIT\n"
    .ascii "OMP_PROC_BIND\n"
    .ascii "OMP_PLACES\n"
    .ascii "OMP_WAIT_POLICY\n"
    .ascii "GOMP_SPINCOUNT\n"
    .asciz "GOMP_CPU_AFFINITY\n"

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
    jne .usage

    mov r14, [r13 + 8]
    mov rdi, r14
    lea rsi, [rip + s_cmd_sch]
    call eq_cstr
    test eax, eax
    jz .chk_cpu
    lea rsi, [rip + s_sch]
    jmp .ok

.chk_cpu:
    mov rdi, r14
    lea rsi, [rip + s_cmd_cpu]
    call eq_cstr
    test eax, eax
    jz .chk_fmt
    lea rsi, [rip + s_cpu]
    jmp .ok

.chk_fmt:
    mov rdi, r14
    lea rsi, [rip + s_cmd_fmt]
    call eq_cstr
    test eax, eax
    jz .chk_obj
    lea rsi, [rip + s_fmt]
    jmp .ok

.chk_obj:
    mov rdi, r14
    lea rsi, [rip + s_cmd_obj]
    call eq_cstr
    test eax, eax
    jz .chk_omp
    lea rsi, [rip + s_obj]
    jmp .ok

.chk_omp:
    mov rdi, r14
    lea rsi, [rip + s_cmd_omp]
    call eq_cstr
    test eax, eax
    jz .usage
    lea rsi, [rip + s_omp]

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
