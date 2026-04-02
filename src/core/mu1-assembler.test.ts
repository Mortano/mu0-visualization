import { describe, it, expect } from 'vitest';
import { assemble } from './mu1-assembler';

function instr(op: number, addr: number = 0) {
  return ((op & 0xF) << 12) | (addr & 0x0FFF);
}

describe('MU1 assembler — basic encoding', () => {
  it('encodes all MU0-subset instructions', () => {
    const src = `LDA 10\nSTO 11\nADD 12\nSUB 13\nJMP 14\nJGE 15\nJNE 16\nSTP`;
    const { words, errors } = assemble(src);
    expect(errors).toHaveLength(0);
    expect(words).toEqual([
      instr(0x0, 10), instr(0x1, 11), instr(0x2, 12), instr(0x3, 13),
      instr(0x4, 14), instr(0x5, 15), instr(0x6, 16), instr(0x7, 0),
    ]);
  });

  it('encodes MU1-only instructions', () => {
    const src = `CALL 5\nRETURN\nPUSH\nPOP\nLDR 6\nSTR 7`;
    const { words, errors } = assemble(src);
    expect(errors).toHaveLength(0);
    expect(words).toEqual([
      instr(0x8, 5), instr(0x9, 0), instr(0xA, 0), instr(0xB, 0),
      instr(0xC, 6), instr(0xD, 7),
    ]);
  });

  it('encodes MOV PC and MOV SP', () => {
    const { words, errors } = assemble(`MOV PC\nMOV SP`);
    expect(errors).toHaveLength(0);
    expect(words).toEqual([instr(0xE, 0), instr(0xF, 0)]);
  });

  it('MOV with invalid register produces an error', () => {
    const { errors } = assemble(`MOV ACC`);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('DEFW encodes positive decimal values', () => {
    const { words, errors } = assemble(`DEFW 0\nDEFW 300\nDEFW 65535`);
    expect(errors).toHaveLength(0);
    expect(words).toEqual([0, 300, 65535]);
  });

  it('DEFW encodes negative numbers as 2s-complement', () => {
    const { words, errors } = assemble(`DEFW -1\nDEFW -32768\nDEFW -100`);
    expect(errors).toHaveLength(0);
    expect(words[0]).toBe(0xffff);
    expect(words[1]).toBe(0x8000);
    expect(words[2]).toBe((-100) & 0xffff);
  });

  it('DEFW encodes ASCII char literals', () => {
    const { words, errors } = assemble(`DEFW 'A'\nDEFW 'a'\nDEFW '0'`);
    expect(errors).toHaveLength(0);
    expect(words).toEqual([65, 97, 48]);
  });

  it('DEFW encodes char escape sequences', () => {
    const { words, errors } = assemble(`DEFW '\\n'\nDEFW '\\t'\nDEFW '\\\\'`);
    expect(errors).toHaveLength(0);
    expect(words).toEqual([0x0a, 0x09, 0x5c]);
  });

  it('DEFW encodes string literals as chars + null terminator', () => {
    const { words, errors } = assemble(`DEFW "hi"`);
    expect(errors).toHaveLength(0);
    expect(words).toEqual([104, 105, 0]); // 'h', 'i', NUL
  });

  it('DEFW string with escape sequences', () => {
    const { words, errors } = assemble(`DEFW "A\\nB"`);
    expect(errors).toHaveLength(0);
    expect(words).toEqual([65, 0x0a, 66, 0]);
  });

  it('DEFW string advances address by length+1 (label after string)', () => {
    // "ab" = 3 words (a, b, NUL) → Next: label at address 3
    const { words, errors, sourceMap } = assemble(`DEFW "ab"\nSTP`);
    expect(errors).toHaveLength(0);
    expect(words).toEqual([97, 98, 0, instr(0x7)]);
    expect(sourceMap[1].address).toBe(3); // STP is at address 3
  });

  it('DEFW rejects value > 65535', () => {
    const { errors } = assemble(`DEFW 123456789`);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].message).toMatch(/out of range/);
  });

  it('DEFW rejects value < -32768', () => {
    const { errors } = assemble(`DEFW -99999`);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].message).toMatch(/out of range/);
  });

  it('DEFW rejects malformed char literal', () => {
    const { errors } = assemble(`DEFW 'ab'`);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('DEFW string with semicolon in comment is not confused (comment outside string)', () => {
    const { words, errors } = assemble(`DEFW "ok" ; comment with ; semicolons`);
    expect(errors).toHaveLength(0);
    expect(words).toEqual([111, 107, 0]); // 'o', 'k', NUL
  });
});

describe('MU1 assembler — labels', () => {
  it('resolves label references in operands', () => {
    const src = `JMP Target\nSTP\nTarget: LDA 0`;
    const { words, errors } = assemble(src);
    expect(errors).toHaveLength(0);
    expect(words[0]).toBe(instr(0x4, 2)); // Target is at address 2
  });

  it('resolves label in DEFW', () => {
    const src = `Start: STP\nPtr: DEFW Start`;
    const { words, errors } = assemble(src);
    expect(errors).toHaveLength(0);
    expect(words[1]).toBe(0); // Start is at address 0
  });

  it('reports duplicate labels', () => {
    const { errors } = assemble(`Lbl: STP\nLbl: STP`);
    expect(errors.some(e => e.message.includes('Duplicate'))).toBe(true);
  });

  it('CALL with label resolves correctly', () => {
    const src = `CALL Sub\nSTP\nSub: RETURN`;
    const { words, errors } = assemble(src);
    expect(errors).toHaveLength(0);
    expect(words[0]).toBe(instr(0x8, 2)); // Sub at address 2
  });
});

describe('MU1 assembler — MU0 mode', () => {
  it('rejects MU1-only instructions in MU0 mode', () => {
    const { errors } = assemble(`CALL 5`, 'mu0');
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects MOV in MU0 mode', () => {
    const { errors } = assemble(`MOV PC`, 'mu0');
    expect(errors.length).toBeGreaterThan(0);
  });

  it('accepts MU0 instructions in MU0 mode', () => {
    const { words, errors } = assemble(`LDA 5\nSTO 6\nSTP`, 'mu0');
    expect(errors).toHaveLength(0);
    expect(words).toHaveLength(3);
  });
});

describe('MU1 assembler — error cases', () => {
  it('reports unknown opcode', () => {
    const { errors } = assemble(`FOO 5`);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('reports missing operand for LDA', () => {
    const { errors } = assemble(`LDA`);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('reports missing value for DEFW', () => {
    const { errors } = assemble(`DEFW`);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('builds correct sourceMap', () => {
    const src = `STP\nDEFW 1`;
    const { sourceMap } = assemble(src);
    expect(sourceMap[0]).toEqual({ line: 1, address: 0 });
    expect(sourceMap[1]).toEqual({ line: 2, address: 1 });
  });

  it('ignores comments and blank lines', () => {
    const src = `; comment\n\nSTP ; inline comment`;
    const { words, errors } = assemble(src);
    expect(errors).toHaveLength(0);
    expect(words).toHaveLength(1);
  });
});
