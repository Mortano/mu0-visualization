import { describe, it, expect, beforeEach } from 'vitest';
import { MU1Emulator } from './mu1-emulator';

const OPC = {
  LDA: 0x0, STO: 0x1, ADD: 0x2, SUB: 0x3,
  JMP: 0x4, JGE: 0x5, JNE: 0x6, STP: 0x7,
  CALL: 0x8, RETURN: 0x9, PUSH: 0xA, POP: 0xB,
  LDR: 0xC, STR: 0xD, MOV_PC: 0xE, MOV_SP: 0xF,
};

function instr(op: number, addr: number = 0) {
  return ((op & 0xF) << 12) | (addr & 0x0FFF);
}

/** Step until the next instruction boundary (microCycle returns to 0 after execute). */
function stepInstruction(em: MU1Emulator, guard = 20) {
  let seenExecute = false;
  for (let i = 0; i < guard; i++) {
    const m = em.stepMicro();
    if (m.phase === 'execute') seenExecute = true;
    if (seenExecute && m.cycleIndex === 0) break;
  }
}

describe('MU1Emulator — MU0-subset instructions', () => {
  let em: MU1Emulator;
  beforeEach(() => { em = new MU1Emulator(4096); em.reset(); });

  it('LDA loads value into ACC via Din (3 microsteps)', () => {
    const prog = new Array<number>(0x20).fill(0);
    prog[0] = instr(OPC.LDA, 0x10);
    prog[0x10] = 0x0042;
    em.loadProgram(prog, 0);
    stepInstruction(em);
    const r = em.getRegisters();
    expect(r.ACC).toBe(0x0042);
    expect(r.PC).toBe(1);
    expect(r.Din).toBe(0x0042);
  });

  it('STO writes ACC to memory via Dout (3 microsteps)', () => {
    const prog = new Array<number>(0x30).fill(0);
    prog[0] = instr(OPC.LDA, 0x20);
    prog[1] = instr(OPC.STO, 0x21);
    prog[0x20] = 0x00BB;
    em.loadProgram(prog, 0);
    stepInstruction(em); // LDA
    stepInstruction(em); // STO
    const slice = em.getMemorySlice(0x21, 1);
    expect(slice[0]).toBe(0x00BB);
    expect(em.getRegisters().PC).toBe(2);
  });

  it('ADD adds Din to ACC', () => {
    const prog = new Array<number>(0x40).fill(0);
    prog[0] = instr(OPC.LDA, 0x30);
    prog[1] = instr(OPC.ADD, 0x31);
    prog[0x30] = 5; prog[0x31] = 3;
    em.loadProgram(prog, 0);
    stepInstruction(em);
    stepInstruction(em);
    expect(em.getRegisters().ACC).toBe(8);
  });

  it('SUB subtracts with 16-bit wrap', () => {
    const prog = new Array<number>(0x40).fill(0);
    prog[0] = instr(OPC.LDA, 0x30);
    prog[1] = instr(OPC.SUB, 0x31);
    prog[0x30] = 2; prog[0x31] = 3;
    em.loadProgram(prog, 0);
    stepInstruction(em);
    stepInstruction(em);
    expect(em.getRegisters().ACC).toBe(0xFFFF);
  });

  it('JMP sets PC unconditionally', () => {
    const prog = new Array<number>(0x100).fill(0);
    prog[0] = instr(OPC.JMP, 0x050);
    em.loadProgram(prog, 0);
    stepInstruction(em);
    expect(em.getRegisters().PC).toBe(0x050);
  });

  it('JGE jumps when ACC >= 0 (signed positive)', () => {
    const prog = new Array<number>(0x110).fill(0);
    prog[0] = instr(OPC.LDA, 0x100); prog[1] = instr(OPC.JGE, 0x010);
    prog[0x100] = 1;
    em.loadProgram(prog, 0);
    stepInstruction(em); stepInstruction(em);
    expect(em.getRegisters().PC).toBe(0x010);
  });

  it('JGE does not jump when ACC < 0 (signed negative)', () => {
    const prog = new Array<number>(0x110).fill(0);
    prog[0] = instr(OPC.LDA, 0x100); prog[1] = instr(OPC.JGE, 0x010);
    prog[0x100] = 0xFFFF;
    em.loadProgram(prog, 0);
    stepInstruction(em); stepInstruction(em);
    expect(em.getRegisters().PC).toBe(2);
  });

  it('JNE jumps when ACC != 0', () => {
    const prog = new Array<number>(0x80).fill(0);
    prog[0] = instr(OPC.LDA, 0x70); prog[1] = instr(OPC.JNE, 0x020);
    prog[0x70] = 7;
    em.loadProgram(prog, 0);
    stepInstruction(em); stepInstruction(em);
    expect(em.getRegisters().PC).toBe(0x020);
  });

  it('JNE does not jump when ACC == 0', () => {
    const prog = new Array<number>(0x80).fill(0);
    prog[0] = instr(OPC.LDA, 0x70); prog[1] = instr(OPC.JNE, 0x020);
    prog[0x70] = 0;
    em.loadProgram(prog, 0);
    stepInstruction(em); stepInstruction(em);
    expect(em.getRegisters().PC).toBe(2);
  });

  it('STP halts', () => {
    const prog = new Array<number>(0x10).fill(0);
    prog[0] = instr(OPC.STP);
    em.loadProgram(prog, 0);
    stepInstruction(em);
    expect(em.isHalted()).toBe(true);
  });
});

describe('MU1Emulator — stack instructions', () => {
  let em: MU1Emulator;
  beforeEach(() => { em = new MU1Emulator(4096); em.reset(); });

  it('PUSH decrements SP (wraps 12-bit) then writes to memory', () => {
    // SP starts at 0; first push → SP = 0x0FFF
    const prog = new Array<number>(0x20).fill(0);
    prog[0] = instr(OPC.LDA, 0x10);
    prog[1] = instr(OPC.PUSH);
    prog[0x10] = 0x1234;
    em.loadProgram(prog, 0);
    stepInstruction(em); // LDA
    stepInstruction(em); // PUSH
    const r = em.getRegisters();
    expect(r.SP).toBe(0x0FFF);
    expect(em.getMemorySlice(0x0FFF, 1)[0]).toBe(0x1234);
  });

  it('POP reads from [SP] into ACC then increments SP', () => {
    const prog = new Array<number>(0x20).fill(0);
    prog[0] = instr(OPC.LDA, 0x10);
    prog[1] = instr(OPC.PUSH);
    prog[2] = instr(OPC.POP);
    prog[0x10] = 0xABCD;
    em.loadProgram(prog, 0);
    stepInstruction(em); // LDA
    stepInstruction(em); // PUSH → SP=0x0FFF, mem[0x0FFF]=0xABCD
    // Overwrite ACC so we know POP actually sets it
    const prePop = em.getRegisters().SP;
    stepInstruction(em); // POP
    const r = em.getRegisters();
    expect(r.ACC).toBe(0xABCD);
    expect(r.SP).toBe((prePop + 1) & 0x0FFF);
  });

  it('PUSH/POP are inverse operations', () => {
    const prog = new Array<number>(0x20).fill(0);
    prog[0] = instr(OPC.LDA, 0x10);
    prog[1] = instr(OPC.PUSH);
    prog[2] = instr(OPC.LDA, 0x11); // clobber ACC
    prog[3] = instr(OPC.POP);
    prog[0x10] = 42; prog[0x11] = 99;
    em.loadProgram(prog, 0);
    stepInstruction(em); stepInstruction(em);
    stepInstruction(em); stepInstruction(em);
    expect(em.getRegisters().ACC).toBe(42);
    expect(em.getRegisters().SP).toBe(0); // back to 0
  });

  it('CALL pushes return address and jumps; RETURN comes back', () => {
    // Layout: 0=CALL 3, 1=STP(not reached before return), 2=STP(final),  3=RETURN
    const prog = new Array<number>(0x10).fill(0);
    prog[0] = instr(OPC.CALL, 3);
    prog[1] = instr(OPC.STP);   // unreachable before return
    prog[2] = instr(OPC.STP);   // final halt
    prog[3] = instr(OPC.RETURN);
    em.loadProgram(prog, 0);
    stepInstruction(em); // CALL: SP→0x0FFF, mem[0x0FFF]=1 (return addr), PC=3
    const r1 = em.getRegisters();
    expect(r1.PC).toBe(3);
    expect(r1.SP).toBe(0x0FFF);
    expect(em.getMemorySlice(0x0FFF, 1)[0]).toBe(1);

    stepInstruction(em); // RETURN: PC←1, SP→0
    const r2 = em.getRegisters();
    expect(r2.PC).toBe(1);
    expect(r2.SP).toBe(0);
  });
});

describe('MU1Emulator — pointer instructions', () => {
  let em: MU1Emulator;
  beforeEach(() => { em = new MU1Emulator(4096); em.reset(); });

  it('LDR loads value via pointer (double indirection)', () => {
    // mem[5]=pointer(0x10), mem[0x10]=0xBEEF
    // LDR 5 → ACC = mem[mem[5]] = mem[0x10] = 0xBEEF
    const prog = new Array<number>(0x20).fill(0);
    prog[0] = instr(OPC.LDR, 5);
    prog[5] = 0x10;
    prog[0x10] = 0xBEEF;
    em.loadProgram(prog, 0);
    stepInstruction(em);
    expect(em.getRegisters().ACC).toBe(0xBEEF);
  });

  it('STR stores ACC via pointer', () => {
    // mem[5]=pointer(0x20), store ACC at mem[0x20]
    const prog = new Array<number>(0x30).fill(0);
    prog[0] = instr(OPC.LDA, 0x25); // ACC = 0xCAFE
    prog[1] = instr(OPC.STR, 5);
    prog[5] = 0x20;
    prog[0x25] = 0xCAFE;
    em.loadProgram(prog, 0);
    stepInstruction(em);
    stepInstruction(em);
    expect(em.getMemorySlice(0x20, 1)[0]).toBe(0xCAFE);
  });
});

describe('MU1Emulator — MOV instructions', () => {
  let em: MU1Emulator;
  beforeEach(() => { em = new MU1Emulator(4096); em.reset(); });

  it('MOV PC sets PC from ACC', () => {
    const prog = new Array<number>(0x10).fill(0);
    prog[0] = instr(OPC.LDA, 0x0F); // ACC = 0x0055
    prog[1] = instr(OPC.MOV_PC);
    prog[0x0F] = 0x0055;
    em.loadProgram(prog, 0);
    stepInstruction(em);
    stepInstruction(em);
    expect(em.getRegisters().PC).toBe(0x0055);
  });

  it('MOV SP sets SP from ACC (12-bit)', () => {
    const prog = new Array<number>(0x10).fill(0);
    prog[0] = instr(OPC.LDA, 0x0F); // ACC = 0x0100
    prog[1] = instr(OPC.MOV_SP);
    prog[0x0F] = 0x0100;
    em.loadProgram(prog, 0);
    stepInstruction(em);
    stepInstruction(em);
    expect(em.getRegisters().SP).toBe(0x0100);
  });
});

describe('MU1Emulator — microstep counts', () => {
  let em: MU1Emulator;
  beforeEach(() => { em = new MU1Emulator(4096); em.reset(); });

  function countMicrostepsForInstruction(opcode: number, extra: Record<number, number> = {}): number {
    const prog = new Array<number>(0x20).fill(0);
    prog[0] = instr(opcode, 0x10);
    Object.entries(extra).forEach(([a, v]) => { prog[parseInt(a)] = v; });
    em.reset();
    em.loadProgram(prog, 0);
    let count = 0;
    let seenExecute = false;
    for (let i = 0; i < 20; i++) {
      const m = em.stepMicro();
      count++;
      if (m.phase === 'execute') seenExecute = true;
      if (seenExecute && m.cycleIndex === 0) break;
    }
    return count;
  }

  it('JMP/JGE/JNE/STP/MOV_PC/MOV_SP take 2 microsteps', () => {
    for (const op of [OPC.JMP, OPC.JGE, OPC.JNE, OPC.STP, OPC.MOV_PC, OPC.MOV_SP]) {
      expect(countMicrostepsForInstruction(op)).toBe(2);
    }
  });

  it('LDA/STO/ADD/SUB take 3 microsteps', () => {
    for (const op of [OPC.LDA, OPC.STO, OPC.ADD, OPC.SUB]) {
      expect(countMicrostepsForInstruction(op, { 0x10: 1 })).toBe(3);
    }
  });

  it('RETURN/PUSH/POP take 4 microsteps', () => {
    for (const op of [OPC.RETURN, OPC.PUSH, OPC.POP]) {
      expect(countMicrostepsForInstruction(op)).toBe(4);
    }
  });

  it('LDR/STR take 4 microsteps', () => {
    for (const op of [OPC.LDR, OPC.STR]) {
      expect(countMicrostepsForInstruction(op, { 0x10: 0x11, 0x11: 5 })).toBe(4);
    }
  });

  it('CALL takes 5 microsteps', () => {
    expect(countMicrostepsForInstruction(OPC.CALL)).toBe(5);
  });
});
