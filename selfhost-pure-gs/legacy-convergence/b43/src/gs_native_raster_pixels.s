.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_raster_pixels.s
# Zero-libc x86-64 port of workspace layout & paint modes from src/native-raster-pixels.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_cfg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cfg
    mov %r15, %rdi; lea s_cm(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cm
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_cfg:  mov $1, %edi; lea s_cfg_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_cm:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_m0(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .ok1
    mov %r12, %rdi; lea s_m1(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .ok1
    mov %r12, %rdi; lea s_m2(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .ok1
    mov %r12, %rdi; lea s_m3(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .ok1
    mov %r12, %rdi; lea s_solid(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .ok1
    mov %r12, %rdi; lea s_table(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .ok1
    mov %r12, %rdi; lea s_ramp(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .ok1
    mov %r12, %rdi; lea s_phase(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .ok1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.ok1:
    mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_cfg:      .asciz "config"
s_cm:       .asciz "check-mode"
s_m0:       .asciz "0"
s_m1:       .asciz "1"
s_m2:       .asciz "2"
s_m3:       .asciz "3"
s_solid:    .asciz "solid"
s_table:    .asciz "table"
s_ramp:     .asciz "ramp"
s_phase:    .asciz "phase"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_cfg_out:  .asciz "workspace_bytes=65536 sample_count=4096 program_base=16384 cmd_capacity=256 cmd_words=7 table_start=1792 phase_start=6912 temp_start=12224\n"
s_info_out: .asciz "gs_native_raster_pixels cmds=info,config,check-mode\n"
s_unknown:  .asciz "error: unknown command\n"
