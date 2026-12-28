"""Run the built redrix RW image on an emulated CPU.

The image boots from its reset vector up to the point where the scheduler would
start. After that the caller plays the scheduler: it runs hooks, the chipset
task, host commands and console commands to completion, one at a time. Memory
mapped registers are plain memory, except for the few below that the firmware
waits for.

Addresses, bits and pins are those of the NPCX9 chip and of the board's wiring.
"""

import struct
from typing import NamedTuple

from elftools.elf.elffile import ELFFile
from unicorn import (
    UC_ARCH_ARM,
    UC_HOOK_INTR,
    UC_HOOK_MEM_READ,
    UC_HOOK_MEM_WRITE,
    UC_MODE_MCLASS,
    UC_MODE_THUMB,
    Uc,
)
from unicorn.arm_const import (
    UC_ARM_REG_LR,
    UC_ARM_REG_PC,
    UC_ARM_REG_R0,
    UC_ARM_REG_R1,
    UC_ARM_REG_SP,
    UC_CPU_ARM_CORTEX_M4,
)

GPIO = 0x40081000
PWM = 0x40080000
CLOCK = 0x400BA008  # counts down, 1 MHz
UART_BUFFER = 8192  # CONFIG_UART_TX_BUF_SIZE
SCRATCH = 0x20000000
RETURN = SCRATCH + 0x1000

# Registers that read with these bits cleared and set.
READS = {
    0x4000A140: (0, 0xFF),  # SLP_S4 and SLP_S5 are high, and valid
    0x4002001E: (0x80, 0),  # flash command done
    0x400D8006: (0x11, 0),  # watchdog: timer reset done, was not the reset cause
    0x400E0020: (0, 0xFF),  # UART sent everything
}

# Of task_ in core/cortex-m/task.c.
TASK_SIZE = 24
TASK_EVENTS = 4
TASK_EVENT_TIMER = 1 << 31

EC_MEMMAP_HOST_EVENTS = 0x34


class Pin(NamedTuple):
    """A pin as in the board's gpio.inc."""

    port: int
    bit: int


LID_OPEN = Pin(0xD, 2)
SLP_S3_L = Pin(0xA, 5)
SLP_S0IX_L = Pin(0xD, 5)
MKBP_INT_ODL = Pin(0xB, 0)
PCH_WAKE_ODL = Pin(0xC, 0)
KB_BL_EN = Pin(0x8, 6)
KEYBOARD_PWM = PWM + 3 * 0x2000


class Firmware:
    def __init__(self, path):
        with open(path, "rb") as file:
            elf = ELFFile(file)
            self.entry = elf["e_entry"]
            self.symbols = {
                s.name: s["st_value"]
                for s in elf.get_section_by_name(".symtab").iter_symbols()
            }
            image = [
                (s["p_paddr"], s.data())
                for s in elf.iter_segments()
                if s["p_type"] == "PT_LOAD" and s["p_filesz"]
            ]
        self.cpu = Uc(UC_ARCH_ARM, UC_MODE_THUMB | UC_MODE_MCLASS)
        self.cpu.ctl_set_cpu_model(UC_CPU_ARM_CORTEX_M4)
        for base, size in (
            (0x10000000, 0x200000),  # program memory
            (SCRATCH, 0x2000),
            (0x20080000, 0x80000),  # data memory
            (0x40000000, 0x200000),  # chip registers
            (0x64000000, 0x100000),  # flash
            (0xE0000000, 0x100000),  # core registers
        ):
            self.cpu.mem_map(base, size)
        for address, data in image:
            self.cpu.mem_write(address, data)
        for port in range(16):
            register = GPIO + port * 0x2000
            self.write(register + 1, "B", 0xFF)
            self.cpu.hook_add(
                UC_HOOK_MEM_WRITE, self._output, port, begin=register, end=register
            )
        self.falls = set()  # output pins that went from high to low
        self.write(0xE000ED90, "I", 8 << 8)  # the MPU has 8 regions
        self.write(0x4000A141, "B", 2)  # the register has virtual wire index 2
        # The boot ROM: a table of functions that do nothing.
        self.cpu.mem_map(0, 0x1000)
        self.cpu.mem_write(0, struct.pack("<I", 0x801) * 0x200 + b"\x70\x47")
        self.reads = 0
        self.time = 0
        self.console = ""
        self.blocked = False
        self.cpu.hook_add(UC_HOOK_MEM_READ, self._clock, begin=CLOCK, end=CLOCK)
        for address in READS:
            self.cpu.hook_add(
                UC_HOOK_MEM_READ, self._register, begin=address, end=address
            )
        head = self.symbols["tx_buf_head"]
        self.cpu.hook_add(UC_HOOK_MEM_READ, self._uart, begin=head, end=head)
        self.cpu.hook_add(UC_HOOK_INTR, self._svc)
        self.scheduler = self.symbols["__task_start"]
        self._run(self.entry, self.scheduler)
        self._become_task()

    def read(self, address, kind):
        size = struct.calcsize("<" + kind)
        return struct.unpack("<" + kind, self.cpu.mem_read(address, size))[0]

    def write(self, address, kind, value):
        self.cpu.mem_write(address, struct.pack("<" + kind, value))

    def _clock(self, _cpu, _access, _address, _size, _value, _data):
        # The driver reads until it gets the same value twice.
        self.reads += 1
        self.time += 10 * (self.reads % 4 == 0)
        self.write(CLOCK, "I", 0xFFFFFFFF - self.time)

    def _register(self, _cpu, _access, address, _size, _value, _data):
        clear, set_ = READS[address]
        self.write(address, "B", self.read(address, "B") & ~clear | set_)

    def _output(self, _cpu, _access, address, _size, value, port):
        falling = self.read(address, "B") & ~value
        self.falls |= {Pin(port, bit) for bit in range(8) if falling >> bit & 1}

    def _uart(self, _cpu, _access, head, _size, _value, _data):
        """The UART sends the console's output at once."""
        tail = self.symbols["tx_buf_tail"]
        start, end = self.read(tail, "I"), self.read(head, "I")
        text = self.cpu.mem_read(self.symbols["tx_buf"], UART_BUFFER)
        text = text[start:end] if start <= end else text[start:] + text[:end]
        self.console += text.decode(errors="replace")
        self.write(tail, "I", end)

    def _svc(self, cpu, _number, _data):
        """A task gives up the CPU. If it waits with a timeout, that expires."""
        if not cpu.reg_read(UC_ARM_REG_R0):
            return
        if self.read(self.symbols["timer_running"], "I"):
            self.time += 1000
            events = self.read(self.symbols["current_task"], "I") + TASK_EVENTS
            self.write(events, "I", self.read(events, "I") | TASK_EVENT_TIMER)
        else:
            self.blocked = True
            cpu.emu_stop()

    def _run(self, address, until):
        self.blocked = False
        self.cpu.emu_start(address | 1, until & ~1, timeout=20_000_000)
        pc = self.cpu.reg_read(UC_ARM_REG_PC)
        if pc != until & ~1 and not self.blocked:
            near = max((a, name) for name, a in self.symbols.items() if a <= pc)[1]
            raise RuntimeError(f"the firmware is stuck near {near}")

    def call(self, function, *args, until=RETURN, waits=False):
        """Call a function. Only a task may wait for something without a timeout."""
        self.cpu.reg_write(UC_ARM_REG_SP, self.symbols["stack_end"])
        self.cpu.reg_write(UC_ARM_REG_LR, RETURN | 1)
        for register, value in zip((UC_ARM_REG_R0, UC_ARM_REG_R1), args):
            self.cpu.reg_write(register, value)
        self._run(function, until)
        if self.blocked and not waits:
            raise RuntimeError(f"the function at {function:#x} waits forever")
        return self.cpu.reg_read(UC_ARM_REG_R0)

    def table(self, name, row):
        """The rows of one of the linker's tables."""
        start, end = self.symbols[name], self.symbols[name + "_end"]
        return list(struct.iter_unpack(row, self.cpu.mem_read(start, end - start)))

    def _become_task(self):
        # The first task after the idle task.
        task = self.symbols["tasks"] + TASK_SIZE
        self.write(self.symbols["current_task"], "I", task)

    def sysjump(self):
        """Jump to the image's own start, like an update from RO to RW does."""
        # Before the scheduler starts, a jump does not wait for the USB-PD tasks.
        self.write(self.symbols["start_called"], "I", 0)
        self.command("sysjump", hex(self.entry), until=self.scheduler)
        self._become_task()

    def hooks(self, name):
        # A stable sort, like hook_notify().
        rows = self.table("__hooks_" + name, "<Ii")
        for routine, _priority in sorted(rows, key=lambda row: row[1]):
            self.call(routine)

    def deferred(self):
        """Run the deferred calls that are due within a second."""
        self.time += 1_000_000
        until = self.symbols["__deferred_until"]
        for index, (routine,) in enumerate(self.table("__deferred_funcs", "<I")):
            if 0 < self.read(until + 8 * index, "Q") <= self.time:
                self.write(until + 8 * index, "Q", 0)
                self.call(routine)

    def set_pin(self, pin, level):
        """Drive an input pin and run its interrupt handler."""
        port = GPIO + pin.port * 0x2000 + 1
        levels = self.read(port, "B") & ~(1 << pin.bit) | level << pin.bit
        self.write(port, "B", levels)
        signal = 0
        while True:
            row = self.symbols["gpio_list"] + 16 * signal  # struct gpio_info
            if (self.read(row + 4, "I"), self.read(row + 8, "I")) == (
                pin.port,
                1 << pin.bit,
            ):
                break
            signal += 1
        handler = self.symbols["gpio_irq_handlers"] + 4 * signal
        self.call(self.read(handler, "I"), signal)
        self.deferred()

    def output(self, pin):
        return self.read(GPIO + pin.port * 0x2000, "B") >> pin.bit & 1

    def light(self):
        """The keyboard backlight's brightness in percent."""
        _prescaler, cycle, control, duty = struct.unpack(
            "<HHBxH", self.cpu.mem_read(KEYBOARD_PWM, 8)
        )
        on = self.output(KB_BL_EN) and control & 0x80 and duty <= cycle
        return round(100 * duty / cycle) if on else 0

    def host_events(self):
        """The pending host events, where the AP reads them."""
        return self.read(self.symbols["shm_memmap"] + EC_MEMMAP_HOST_EVENTS, "Q")

    def chipset(self):
        """Let the power sequencing settle, and return the power state."""
        self.call(self.symbols["chipset_task"], waits=True)
        self.deferred()
        self.console = ""
        self.command("powerinfo")
        return self.console.split(" = ")[1].split(",")[0]

    def command(self, *words, until=RETURN):
        """Run a console command."""
        pointers = []
        text = SCRATCH + 0x100
        for word in words:
            pointers.append(text)
            self.cpu.mem_write(text, word.encode() + b"\0")
            text += len(word) + 1
        self.cpu.mem_write(SCRATCH, struct.pack(f"<{len(words)}I", *pointers))
        for name, handler, _args, _help in self.table("__cmds", "<4I"):
            if self.cpu.mem_read(name, len(words[0]) + 1) == words[0].encode() + b"\0":
                return self.call(handler, len(words), SCRATCH, until=until)
        raise RuntimeError(f"the console has no command {words[0]}")

    def host(self, command, params=b"", version=0):
        """Run a host command. Returns its status and response."""
        self.cpu.mem_write(SCRATCH + 0x100, params + bytes(0x200))
        response = SCRATCH + 0x200
        # struct host_cmd_handler_args
        args = struct.pack("<IHBx", 0, command, version)
        args += struct.pack("<IHxx", SCRATCH + 0x100, len(params))
        args += struct.pack("<IHHH", response, 0x100, 0, 0)
        self.cpu.mem_write(SCRATCH, args)
        for handler, number, _versions in self.table("__hcmds", "<IiI"):
            if number == command:
                status = self.call(handler, SCRATCH) & 0xFFFF
                size = self.read(SCRATCH + 22, "H")
                return status, bytes(self.cpu.mem_read(response, size))
        raise RuntimeError(f"the firmware has no host command {command:#x}")
