import { AluMode, MicroState, RegisterSet, Word } from './mu0-types';

export class MU0Emulator {
  private memory: Uint16Array;
  private regs: RegisterSet;
  private halted: boolean;
  private microCycle: number; // 0,1 = fetch; >=2 execute
  private decoded: { opcode: number; operand: number } | null;
  private atInstructionBoundary: boolean;

  constructor(memSize: number = 4096) {
    this.memory = new Uint16Array(memSize);
    this.regs = { PC: 0, ACC: 0, IR: 0 };
    this.halted = false;
    this.microCycle = 0;
    this.decoded = null;
    this.atInstructionBoundary = true; // Start at instruction boundary
  }

  public reset() {
    this.regs = { PC: 0, ACC: 0, IR: 0 };
    this.halted = false;
    this.memory.fill(0);
    this.microCycle = 0;
    this.decoded = null;
    this.atInstructionBoundary = true; // Reset to instruction boundary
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
    const a = addr & 0x0fff;
    this.memory[a] = value & 0xffff;
  }

  public stepMicro(): MicroState {
    const before = { ...this.regs };

    if (this.halted) {
      return {
        cycleIndex: this.microCycle,
        registersBefore: before,
        registersAfter: { ...this.regs },
        busValues: {},
        mem: {},
        signals: {},
        atInstructionBoundary: true,
      };
    }

    let busValues: { [busName: string]: Word } = {};
    let mem: MicroState['mem'] = {};
    let signals: MicroState['signals'] = {};

    // Full cycles: 0 = fetch, 1 = execute
    if (this.microCycle === 0) {
      // We're starting a new FETCH - this is an instruction boundary
      this.atInstructionBoundary = true;
      
      // FETCH cycle: Place PC on address, read instruction, increment PC
      const addr = this.regs.PC & 0x0fff;
      const instr = this.memory[addr];
      this.regs.IR = instr;
      
      // Calculate ALU output for PC increment (A+1)
      const aluOut = this.calculateAluOutput('A+1', this.regs.PC, 0);
      const oldPC = this.regs.PC;
      this.regs.PC = aluOut;
      
      busValues = {
        'A-Bus': oldPC,
        'Data-In-Bus': instr,
        'ALU-Out-Bus': aluOut
      };
      mem = { addr, read: true, value: instr };
      signals = { Asel: true, ALU: 'A+1', PC_out: true, MEMrq: true, RnW: true, IR_in: true, PC_in: true };
      
      // decode
      const opcode = (instr >>> 12) & 0xF;
      const operand = instr & 0x0FFF;
      this.decoded = { opcode, operand };
      this.microCycle = 1;
      
      // Keep atInstructionBoundary true during FETCH phase
      // It will be set to false when EXECUTE phase begins
    } else {
      // EXECUTE phase - we're no longer at instruction boundary
      this.atInstructionBoundary = false;
      
      // Execute phase depends on opcode
      if (!this.decoded) {
        // should not happen; restart fetch
        this.microCycle = 0;
      } else {
        const { opcode, operand } = this.decoded;
        switch (opcode) {
          case 0x0: // LDA S
            {
              const value = this.memory[operand & 0x0fff];
              this.regs.ACC = value;
              busValues = {
                'B-Bus': value,
                'Data-In-Bus': value,
                'ALU-Out-Bus': value
              };
              mem = { addr: operand, read: true, value };
              signals = { IR_out: true, Asel: false, Bsel: false, MEMrq: true, RnW: true, ALU: 'B', ACC_in: true };
              this.finishInstruction();
            }
            break;
          case 0x1: // STO S
            {
              const value = this.regs.ACC;
              this.memory[operand & 0x0fff] = value & 0xffff;
              busValues = {
                'A-Bus': this.regs.ACC,
              };
              mem = { addr: operand, write: true, value };
              signals = { IR_out: true, MEMrq: true, ACC_out: true, Asel: false, RnW: false };
              this.finishInstruction();
            }
            break;
          case 0x2: // ADD S
            {
              const value = this.memory[operand & 0x0fff];
              const res = (this.regs.ACC + value) & 0xffff;
              const oldACC = this.regs.ACC;
              this.regs.ACC = res;
              busValues = {
                'A-Bus': oldACC,
                'B-Bus': value,
                'Data-In-Bus': value,
                'ALU-Out-Bus': res
              };
              mem = { addr: operand, read: true, value };
              signals = { IR_out: true, MEMrq: true, RnW: true, Asel: false, Bsel: false, ACC_out: true, ALU: 'A+B', ACC_in: true };
              this.finishInstruction();
            }
            break;
          case 0x3: // SUB S
            {
              const value = this.memory[operand & 0x0fff];
              const res = (this.regs.ACC - value) & 0xffff;
              const oldACC = this.regs.ACC;
              this.regs.ACC = res;
              busValues = {
                'A-Bus': oldACC,
                'B-Bus': value,
                'Data-In-Bus': value,
                'ALU-Out-Bus': res
              };
              mem = { addr: operand, read: true, value };
              signals = { IR_out: true, MEMrq: true, RnW: true, Asel: false, Bsel: false, ACC_out: true, ALU: 'A-B', ACC_in: true };
              this.finishInstruction();
            }
            break;
          case 0x4: // JMP S
            this.regs.PC = operand & 0x0fff;
            busValues = {
              'B-Bus': operand & 0x0fff,
              'ALU-Out-Bus': operand & 0x0fff,
            };
            signals = { IR_out: true, PC_in: true, Bsel: true, ALU: 'B' };
            this.finishInstruction();
            break;
          case 0x5: // JGE S (ACC >= 0)
            {
              if ((this.regs.ACC & 0x8000) === 0) {
                this.regs.PC = operand & 0x0fff;
                busValues = {
                  'B-Bus': operand & 0x0fff,
              'ALU-Out-Bus': operand & 0x0fff,
                };
                signals = { IR_out: true, PC_in: true, Bsel: true, ALU: 'B' };
              } else {
                signals = {};
              }
              this.finishInstruction();
            }
            break;
          case 0x6: // JNE S (ACC != 0)
            if ((this.regs.ACC & 0xffff) !== 0) {
              this.regs.PC = operand & 0x0fff;
              busValues = {
                'B-Bus': operand & 0x0fff,
              'ALU-Out-Bus': operand & 0x0fff,
              };
              signals = { IR_out: true, PC_in: true, Bsel: true, ALU: 'B' };
            } else {
              signals = {};
            }
            this.finishInstruction();
            break;
          case 0x7: // STP
            this.halted = true;
            signals = {};
            this.finishInstruction();
            break;
          default:
            // Unknown: treat as NOP
            this.finishInstruction();
            break;
        }
      }
    }

    const after = { ...this.regs };
    
    const result: MicroState = {
      cycleIndex: this.microCycle,
      registersBefore: before,
      registersAfter: after,
      busValues,
      mem,
      signals,
      atInstructionBoundary: this.atInstructionBoundary,
    };
    return result;
  }

  private finishInstruction() {
    // Next call starts a new fetch
    this.microCycle = 0;
    this.decoded = null;
    // Don't set boundary flag here - it will be set when FETCH actually begins
    this.atInstructionBoundary = false;
  }

  private calculateAluOutput(mode: AluMode, a: number, b: number): number {
    switch (mode) {
      case 'A+1':
        return (a + 1) & 0xffff;
      case 'A+B':
        return (a + b) & 0xffff;
      case 'A-B':
        return (a - b) & 0xffff;
      case 'PASS':
        return a & 0xffff;
      case 'B':
        return b & 0xffff;
      default:
        return a & 0xffff;
    }
  }
}


