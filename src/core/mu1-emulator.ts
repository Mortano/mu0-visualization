import { AluMode, MicroState, RegisterSet, Word } from './mu1-types';

export class MU1Emulator {
  private memory: Uint16Array;
  private regs: RegisterSet;
  private halted: boolean;
  private microCycle: number; // 0 = fetch, 1..N = execute step N
  private decoded: { opcode: number; operand: number } | null;
  private atInstructionBoundary: boolean;

  constructor(memSize: number = 4096) {
    this.memory = new Uint16Array(memSize);
    this.regs = { PC: 0, ACC: 0, SP: 0, IR: 0, Din: 0, Dout: 0 };
    this.halted = false;
    this.microCycle = 0;
    this.decoded = null;
    this.atInstructionBoundary = true;
  }

  public reset() {
    this.regs = { PC: 0, ACC: 0, SP: 0, IR: 0, Din: 0, Dout: 0 };
    this.halted = false;
    this.memory.fill(0);
    this.microCycle = 0;
    this.decoded = null;
    this.atInstructionBoundary = true;
  }

  public loadProgram(words: Word[], start: number = 0) {
    this.memory.set(words, start);
    this.regs.PC = start;
  }

  public isHalted(): boolean { return this.halted; }

  public getRegisters(): RegisterSet { return { ...this.regs }; }

  public getMemorySlice(from: number, len: number): number[] {
    return Array.from(this.memory.slice(from, from + len));
  }

  public setMemory(addr: number, value: number) {
    this.memory[addr & 0x0fff] = value & 0xffff;
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private executeStepsForOpcode(opcode: number): number {
    switch (opcode) {
      case 0x4: case 0x5: case 0x6: case 0x7: case 0xE: case 0xF: return 1;
      case 0x0: case 0x1: case 0x2: case 0x3: return 2;
      case 0x9: case 0xA: case 0xB: case 0xC: case 0xD: return 3;
      case 0x8: return 4;
      default: return 1;
    }
  }

  private alu(mode: AluMode, a: number, b: number): number {
    switch (mode) {
      case 'PASS_A': return a & 0xffff;
      case 'PASS_B': return b & 0xffff;
      case 'A+B':    return (a + b) & 0xffff;
      case 'A-B':    return (a - b) & 0xffff;
      case 'A+1':    return (a + 1) & 0xffff;
      case 'A-1':    return (a - 1) & 0xffff;
    }
  }

  private finishInstruction() {
    this.microCycle = 0;
    this.decoded = null;
    this.atInstructionBoundary = false;
  }

  // ── Main step ──────────────────────────────────────────────────────────────

  public stepMicro(): MicroState {
    const before = { ...this.regs };
    const prevCycle = this.microCycle;

    if (this.halted) {
      return {
        cycleIndex: 0,
        phase: 'execute',
        executeStep: 0,
        totalExecuteSteps: 1,
        registersBefore: before,
        registersAfter: { ...this.regs },
        busValues: {},
        mem: {},
        signals: {},
        atInstructionBoundary: true,
      };
    }

    let busValues: { [k: string]: Word } = {};
    let mem: MicroState['mem'] = {};
    let signals: MicroState['signals'] = {};
    let totalExecuteSteps = 0;

    // ── FETCH ──────────────────────────────────────────────────────────────
    if (this.microCycle === 0) {
      this.atInstructionBoundary = true;

      const addr = this.regs.PC & 0x0fff;
      const instr = this.memory[addr];
      this.regs.IR = instr;

      const oldPC = this.regs.PC;
      const newPC = this.alu('A+1', oldPC, 0);
      this.regs.PC = newPC;

      const opcode  = (instr >>> 12) & 0xF;
      const operand = instr & 0x0FFF;
      this.decoded = { opcode, operand };
      totalExecuteSteps = this.executeStepsForOpcode(opcode);

      busValues = { 'A-Bus': oldPC, 'C-Bus': newPC };
      mem     = { addr, read: true, value: instr };
      signals = { PC_out: true, Addr_sel: 'A', ALU: 'A+1', PC_in: true, IR_in: true, MEMrq: true, RnW: true };

      this.microCycle = 1;

    // ── EXECUTE ────────────────────────────────────────────────────────────
    } else {
      this.atInstructionBoundary = false;
      const { opcode, operand } = this.decoded!;
      const step = this.microCycle - 1; // 0-based
      totalExecuteSteps = this.executeStepsForOpcode(opcode);

      switch (opcode) {

        // ── LDA S: E1 Din←[S], E2 ACC←Din ──────────────────────────────
        case 0x0:
          if (step === 0) {
            const value = this.memory[operand & 0x0fff];
            this.regs.Din = value;
            busValues = { 'B-Bus': operand, 'Addr-Bus': operand };
            mem     = { addr: operand, read: true, value };
            signals = { IR_out: true, Addr_sel: 'B', Din_in: true, MEMrq: true, RnW: true };
            this.microCycle = 2;
          } else {
            const val = this.regs.Din;
            this.regs.ACC = val;
            busValues = { 'B-Bus': val, 'C-Bus': val };
            signals = { Din_out: true, ALU: 'PASS_B', ACC_in: true };
            this.finishInstruction();
          }
          break;

        // ── STO S: E1 Dout←ACC, E2 [S]←Dout ────────────────────────────
        case 0x1:
          if (step === 0) {
            const val = this.regs.ACC;
            this.regs.Dout = val;
            busValues = { 'A-Bus': val };
            signals = { ACC_out: true, Dout_in: true };
            this.microCycle = 2;
          } else {
            const val = this.regs.Dout;
            this.memory[operand & 0x0fff] = val & 0xffff;
            busValues = { 'B-Bus': operand, 'Addr-Bus': operand };
            mem     = { addr: operand, write: true, value: val };
            signals = { IR_out: true, Addr_sel: 'B', MEMrq: true, RnW: false };
            this.finishInstruction();
          }
          break;

        // ── ADD S: E1 Din←[S], E2 ACC←ACC+Din ───────────────────────────
        case 0x2:
          if (step === 0) {
            const value = this.memory[operand & 0x0fff];
            this.regs.Din = value;
            busValues = { 'B-Bus': operand, 'Addr-Bus': operand };
            mem     = { addr: operand, read: true, value };
            signals = { IR_out: true, Addr_sel: 'B', Din_in: true, MEMrq: true, RnW: true };
            this.microCycle = 2;
          } else {
            const a = this.regs.ACC;
            const b = this.regs.Din;
            const res = this.alu('A+B', a, b);
            this.regs.ACC = res;
            busValues = { 'A-Bus': a, 'B-Bus': b, 'C-Bus': res };
            signals = { ACC_out: true, Din_out: true, ALU: 'A+B', ACC_in: true };
            this.finishInstruction();
          }
          break;

        // ── SUB S: E1 Din←[S], E2 ACC←ACC-Din ───────────────────────────
        case 0x3:
          if (step === 0) {
            const value = this.memory[operand & 0x0fff];
            this.regs.Din = value;
            busValues = { 'B-Bus': operand, 'Addr-Bus': operand };
            mem     = { addr: operand, read: true, value };
            signals = { IR_out: true, Addr_sel: 'B', Din_in: true, MEMrq: true, RnW: true };
            this.microCycle = 2;
          } else {
            const a = this.regs.ACC;
            const b = this.regs.Din;
            const res = this.alu('A-B', a, b);
            this.regs.ACC = res;
            busValues = { 'A-Bus': a, 'B-Bus': b, 'C-Bus': res };
            signals = { ACC_out: true, Din_out: true, ALU: 'A-B', ACC_in: true };
            this.finishInstruction();
          }
          break;

        // ── JMP S: E1 PC←S ──────────────────────────────────────────────
        case 0x4: {
          const dest = operand & 0x0fff;
          this.regs.PC = dest;
          busValues = { 'B-Bus': dest, 'C-Bus': dest };
          signals = { IR_out: true, ALU: 'PASS_B', PC_in: true };
          this.finishInstruction();
          break;
        }

        // ── JGE S: E1 PC←S if ACC>=0 (signed) ──────────────────────────
        case 0x5:
          if ((this.regs.ACC & 0x8000) === 0) {
            const dest = operand & 0x0fff;
            this.regs.PC = dest;
            busValues = { 'B-Bus': dest, 'C-Bus': dest };
            signals = { IR_out: true, ALU: 'PASS_B', PC_in: true };
          } else {
            signals = {};
          }
          this.finishInstruction();
          break;

        // ── JNE S: E1 PC←S if ACC!=0 ────────────────────────────────────
        case 0x6:
          if ((this.regs.ACC & 0xffff) !== 0) {
            const dest = operand & 0x0fff;
            this.regs.PC = dest;
            busValues = { 'B-Bus': dest, 'C-Bus': dest };
            signals = { IR_out: true, ALU: 'PASS_B', PC_in: true };
          } else {
            signals = {};
          }
          this.finishInstruction();
          break;

        // ── STP: halt ────────────────────────────────────────────────────
        case 0x7:
          this.halted = true;
          signals = {};
          this.finishInstruction();
          break;

        // ── CALL S: E1 SP←SP-1, E2 Dout←PC, E3 [SP]←Dout, E4 PC←S ─────
        case 0x8:
          if (step === 0) {
            const oldSP = this.regs.SP;
            const newSP = this.alu('A-1', oldSP, 0) & 0x0fff;
            this.regs.SP = newSP;
            busValues = { 'A-Bus': oldSP, 'C-Bus': newSP };
            signals = { SP_out: true, ALU: 'A-1', SP_in: true };
            this.microCycle = 2;
          } else if (step === 1) {
            const retAddr = this.regs.PC;
            this.regs.Dout = retAddr;
            busValues = { 'A-Bus': retAddr };
            signals = { PC_out: true, Dout_in: true };
            this.microCycle = 3;
          } else if (step === 2) {
            const addr = this.regs.SP & 0x0fff;
            this.memory[addr] = this.regs.Dout & 0xffff;
            busValues = { 'A-Bus': this.regs.SP, 'Addr-Bus': this.regs.SP };
            mem     = { addr, write: true, value: this.regs.Dout };
            signals = { SP_out: true, Addr_sel: 'A', MEMrq: true, RnW: false };
            this.microCycle = 4;
          } else {
            const dest = operand & 0x0fff;
            this.regs.PC = dest;
            busValues = { 'B-Bus': dest, 'C-Bus': dest };
            signals = { IR_out: true, ALU: 'PASS_B', PC_in: true };
            this.finishInstruction();
          }
          break;

        // ── RETURN: E1 Din←[SP], E2 PC←Din, E3 SP←SP+1 ─────────────────
        case 0x9:
          if (step === 0) {
            const addr = this.regs.SP & 0x0fff;
            const value = this.memory[addr];
            this.regs.Din = value;
            busValues = { 'A-Bus': this.regs.SP, 'Addr-Bus': this.regs.SP };
            mem     = { addr, read: true, value };
            signals = { SP_out: true, Addr_sel: 'A', Din_in: true, MEMrq: true, RnW: true };
            this.microCycle = 2;
          } else if (step === 1) {
            const retAddr = this.regs.Din;
            this.regs.PC = retAddr;
            busValues = { 'B-Bus': retAddr, 'C-Bus': retAddr };
            signals = { Din_out: true, ALU: 'PASS_B', PC_in: true };
            this.microCycle = 3;
          } else {
            const oldSP = this.regs.SP;
            const newSP = this.alu('A+1', oldSP, 0) & 0x0fff;
            this.regs.SP = newSP;
            busValues = { 'A-Bus': oldSP, 'C-Bus': newSP };
            signals = { SP_out: true, ALU: 'A+1', SP_in: true };
            this.finishInstruction();
          }
          break;

        // ── PUSH: E1 SP←SP-1, E2 Dout←ACC, E3 [SP]←Dout ────────────────
        case 0xA:
          if (step === 0) {
            const oldSP = this.regs.SP;
            const newSP = this.alu('A-1', oldSP, 0) & 0x0fff;
            this.regs.SP = newSP;
            busValues = { 'A-Bus': oldSP, 'C-Bus': newSP };
            signals = { SP_out: true, ALU: 'A-1', SP_in: true };
            this.microCycle = 2;
          } else if (step === 1) {
            const val = this.regs.ACC;
            this.regs.Dout = val;
            busValues = { 'A-Bus': val };
            signals = { ACC_out: true, Dout_in: true };
            this.microCycle = 3;
          } else {
            const addr = this.regs.SP & 0x0fff;
            this.memory[addr] = this.regs.Dout & 0xffff;
            busValues = { 'A-Bus': this.regs.SP, 'Addr-Bus': this.regs.SP };
            mem     = { addr, write: true, value: this.regs.Dout };
            signals = { SP_out: true, Addr_sel: 'A', MEMrq: true, RnW: false };
            this.finishInstruction();
          }
          break;

        // ── POP: E1 Din←[SP], E2 ACC←Din, E3 SP←SP+1 ───────────────────
        case 0xB:
          if (step === 0) {
            const addr = this.regs.SP & 0x0fff;
            const value = this.memory[addr];
            this.regs.Din = value;
            busValues = { 'A-Bus': this.regs.SP, 'Addr-Bus': this.regs.SP };
            mem     = { addr, read: true, value };
            signals = { SP_out: true, Addr_sel: 'A', Din_in: true, MEMrq: true, RnW: true };
            this.microCycle = 2;
          } else if (step === 1) {
            const val = this.regs.Din;
            this.regs.ACC = val;
            busValues = { 'B-Bus': val, 'C-Bus': val };
            signals = { Din_out: true, ALU: 'PASS_B', ACC_in: true };
            this.microCycle = 3;
          } else {
            const oldSP = this.regs.SP;
            const newSP = this.alu('A+1', oldSP, 0) & 0x0fff;
            this.regs.SP = newSP;
            busValues = { 'A-Bus': oldSP, 'C-Bus': newSP };
            signals = { SP_out: true, ALU: 'A+1', SP_in: true };
            this.finishInstruction();
          }
          break;

        // ── LDR S: E1 Din←[S], E2 Din←[Din], E3 ACC←Din ────────────────
        case 0xC:
          if (step === 0) {
            const value = this.memory[operand & 0x0fff];
            this.regs.Din = value;
            busValues = { 'B-Bus': operand, 'Addr-Bus': operand };
            mem     = { addr: operand, read: true, value };
            signals = { IR_out: true, Addr_sel: 'B', Din_in: true, MEMrq: true, RnW: true };
            this.microCycle = 2;
          } else if (step === 1) {
            const ptrAddr = this.regs.Din & 0x0fff;
            const value   = this.memory[ptrAddr];
            const oldDin  = this.regs.Din;
            this.regs.Din = value;
            busValues = { 'B-Bus': oldDin, 'Addr-Bus': ptrAddr };
            mem     = { addr: ptrAddr, read: true, value };
            signals = { Din_out: true, Addr_sel: 'B', Din_in: true, MEMrq: true, RnW: true };
            this.microCycle = 3;
          } else {
            const val = this.regs.Din;
            this.regs.ACC = val;
            busValues = { 'B-Bus': val, 'C-Bus': val };
            signals = { Din_out: true, ALU: 'PASS_B', ACC_in: true };
            this.finishInstruction();
          }
          break;

        // ── STR S: E1 Din←[S], E2 Dout←ACC, E3 [Din]←Dout ─────────────
        case 0xD:
          if (step === 0) {
            const value = this.memory[operand & 0x0fff];
            this.regs.Din = value;
            busValues = { 'B-Bus': operand, 'Addr-Bus': operand };
            mem     = { addr: operand, read: true, value };
            signals = { IR_out: true, Addr_sel: 'B', Din_in: true, MEMrq: true, RnW: true };
            this.microCycle = 2;
          } else if (step === 1) {
            const val = this.regs.ACC;
            this.regs.Dout = val;
            busValues = { 'A-Bus': val };
            signals = { ACC_out: true, Dout_in: true };
            this.microCycle = 3;
          } else {
            const destAddr = this.regs.Din & 0x0fff;
            this.memory[destAddr] = this.regs.Dout & 0xffff;
            busValues = { 'B-Bus': this.regs.Din, 'Addr-Bus': this.regs.Din };
            mem     = { addr: destAddr, write: true, value: this.regs.Dout };
            signals = { Din_out: true, Addr_sel: 'B', MEMrq: true, RnW: false };
            this.finishInstruction();
          }
          break;

        // ── MOV PC: E1 PC←ACC ────────────────────────────────────────────
        case 0xE: {
          const val = this.regs.ACC & 0xffff;
          this.regs.PC = val;
          busValues = { 'A-Bus': val, 'C-Bus': val };
          signals = { ACC_out: true, ALU: 'PASS_A', PC_in: true };
          this.finishInstruction();
          break;
        }

        // ── MOV SP: E1 SP←ACC ────────────────────────────────────────────
        case 0xF: {
          const val = this.regs.ACC & 0x0fff;
          this.regs.SP = val;
          busValues = { 'A-Bus': this.regs.ACC, 'C-Bus': val };
          signals = { ACC_out: true, ALU: 'PASS_A', SP_in: true };
          this.finishInstruction();
          break;
        }

        default:
          this.finishInstruction();
          break;
      }
    }

    const after = { ...this.regs };
    const phase = prevCycle === 0 ? 'fetch' : 'execute';
    const executeStep = prevCycle === 0 ? 0 : prevCycle - 1;

    return {
      cycleIndex: this.microCycle,
      phase,
      executeStep,
      totalExecuteSteps,
      instruction: this.decoded ?? (prevCycle > 0 ? { opcode: (before.IR >>> 12) & 0xF, operand: before.IR & 0x0FFF } : undefined),
      registersBefore: before,
      registersAfter: after,
      busValues,
      mem,
      signals,
      atInstructionBoundary: this.atInstructionBoundary,
    };
  }
}
