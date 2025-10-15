import { describe, it, expect, beforeEach } from 'vitest';
import { MU0Emulator } from './mu0-emulator';

const OPC = {
  LDA: 0x0,
  STO: 0x1,
  ADD: 0x2,
  SUB: 0x3,
  JMP: 0x4,
  JGE: 0x5,
  JNE: 0x6,
  STP: 0x7,
};

function instr(op: number, addr: number) {
  return ((op & 0xF) << 12) | (addr & 0x0FFF);
}

function stepInstruction(em: MU0Emulator, guard: number = 16) {
  // advance until microCycle resets to 0 after execute
  let lastCycle = -1;
  for (let i = 0; i < guard; i++) {
    const m = em.stepMicro();
    if (m.cycleIndex === 0 && lastCycle > 0) break;
    lastCycle = m.cycleIndex;
  }
}

describe('MU0Emulator LDA & STO', () => {
  let em: MU0Emulator;
  beforeEach(() => {
    em = new MU0Emulator(4096);
    em.reset();
  });

  it('LDA loads memory value into ACC and increments PC', () => {
    // memory[0] = LDA 0x0010, memory[0x10] = 0x0042
    const program = new Array<number>(0x20).fill(0);
    program[0] = instr(OPC.LDA, 0x0010);
    program[0x10] = 0x0042;
    em.loadProgram(program, 0);

    // fetch (2 micro) + execute (2 micro)
    stepInstruction(em);

    const regs = em.getRegisters();
    expect(regs.ACC).toBe(0x0042);
    expect(regs.PC).toBe(1);
  });

  it('STO writes ACC to memory[addr] and PC increments', () => {
    // Build a two-instruction program: LDA 0x0025; STO 0x0020
    const program = new Array<number>(0x40).fill(0);
    program[0] = instr(OPC.LDA, 0x0025);
    program[1] = instr(OPC.STO, 0x0020);
    program[0x25] = 0x00AA;
    em.loadProgram(program, 0);

    // Execute LDA
    stepInstruction(em);
    let regs = em.getRegisters();
    expect(regs.ACC).toBe(0x00AA);
    expect(regs.PC).toBe(1);

    // Execute STO
    stepInstruction(em);
    regs = em.getRegisters();
    expect(regs.ACC).toBe(0x00AA);
    expect(regs.PC).toBe(2);
    // Verify memory write
    const memSlice = (em as any).getMemorySlice ? (em as any).getMemorySlice(0x20, 1) : [];
    expect(memSlice[0]).toBe(0x00AA);
  });

  it('ADD adds memory value to ACC', () => {
    const program = new Array<number>(0x50).fill(0);
    program[0] = instr(OPC.LDA, 0x0030); // ACC <- 0x0005
    program[1] = instr(OPC.ADD, 0x0031); // ACC <- ACC + 0x0003 = 0x0008
    program[0x30] = 0x0005;
    program[0x31] = 0x0003;
    em.loadProgram(program, 0);

    stepInstruction(em);
    let regs = em.getRegisters();
    expect(regs.ACC).toBe(0x0005);
    expect(regs.PC).toBe(1);

    stepInstruction(em);
    regs = em.getRegisters();
    expect(regs.ACC).toBe(0x0008);
    expect(regs.PC).toBe(2);
  });

  it('SUB subtracts memory value from ACC (wraps 16-bit)', () => {
    const program = new Array<number>(0x60).fill(0);
    program[0] = instr(OPC.LDA, 0x0040); // ACC <- 0x0002
    program[1] = instr(OPC.SUB, 0x0041); // ACC <- 0x0002 - 0x0003 = 0xFFFF (wrap)
    program[0x40] = 0x0002;
    program[0x41] = 0x0003;
    em.loadProgram(program, 0);

    stepInstruction(em);
    let regs = em.getRegisters();
    expect(regs.ACC).toBe(0x0002);
    expect(regs.PC).toBe(1);

    stepInstruction(em);
    regs = em.getRegisters();
    expect(regs.ACC).toBe(0xFFFF);
    expect(regs.PC).toBe(2);
  });

  it('JMP sets PC to target address', () => {
    const program = new Array<number>(0x100).fill(0);
    program[0] = instr(OPC.JMP, 0x0050);
    em.loadProgram(program, 0);

    stepInstruction(em);
    const regs = em.getRegisters();
    expect(regs.PC).toBe(0x0050);
  });

  it('JGE jumps when ACC >= 0 (signed)', () => {
    const program = new Array<number>(0x120).fill(0);
    // LDA 0x0100 (0x0001), JGE 0x0010
    program[0] = instr(OPC.LDA, 0x0100);
    program[1] = instr(OPC.JGE, 0x0010);
    program[0x0100] = 0x0001; // positive
    em.loadProgram(program, 0);

    stepInstruction(em); // LDA
    stepInstruction(em); // JGE
    let regs = em.getRegisters();
    expect(regs.PC).toBe(0x0010);

    // Now test not jumping when negative
    em.reset();
    const program2 = new Array<number>(0x120).fill(0);
    program2[0] = instr(OPC.LDA, 0x0101);
    program2[1] = instr(OPC.JGE, 0x0010);
    program2[0x0101] = 0xFFFF; // -1 signed
    em.loadProgram(program2, 0);
    stepInstruction(em);
    stepInstruction(em);
    regs = em.getRegisters();
    expect(regs.PC).toBe(2); // fall-through
  });

  it('JNE jumps when ACC != 0', () => {
    const program = new Array<number>(0x80).fill(0);
    program[0] = instr(OPC.LDA, 0x0070);
    program[1] = instr(OPC.JNE, 0x0020);
    program[0x70] = 0x0001; // non-zero
    em.loadProgram(program, 0);
    stepInstruction(em);
    stepInstruction(em);
    let regs = em.getRegisters();
    expect(regs.PC).toBe(0x0020);

    // zero case
    em.reset();
    const program2 = new Array<number>(0x80).fill(0);
    program2[0] = instr(OPC.LDA, 0x0071);
    program2[1] = instr(OPC.JNE, 0x0020);
    program2[0x71] = 0x0000;
    em.loadProgram(program2, 0);
    stepInstruction(em);
    stepInstruction(em);
    regs = em.getRegisters();
    expect(regs.PC).toBe(2);
  });

  it('STP halts execution', () => {
    const program = new Array<number>(0x10).fill(0);
    program[0] = instr(OPC.STP, 0);
    em.loadProgram(program, 0);
    stepInstruction(em);
    expect(em.isHalted()).toBe(true);
  });
});


