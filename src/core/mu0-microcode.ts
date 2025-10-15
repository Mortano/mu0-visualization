import { MicroInstruction, Opcode } from './mu0-types';

export function microcodeFor(op: Opcode): MicroInstruction[] {
  // Placeholder sequences; real micro-steps to be filled when emulator is implemented
  switch (op) {
    case 'LDA':
      return [
        { signals: { IR_out: true, Amux_A: true, MEM_addr_latch: true, MEM_read: true } },
        { signals: { ACC_in: true } },
      ];
    case 'STO':
      return [
        { signals: { PC_out: true, MEM_addr_latch: true } },
        { signals: { MEM_data_latch: true } },
        { signals: { MEM_write: true } },
      ];
    case 'ADD':
      return [
        { signals: { PC_out: true, MEM_addr_latch: true } },
        { signals: { MEM_read: true, ALU: 'ADD' } },
        { signals: { ACC_in: true } },
      ];
    case 'SUB':
      return [
        { signals: { PC_out: true, MEM_addr_latch: true } },
        { signals: { MEM_read: true, ALU: 'SUB' } },
        { signals: { ACC_in: true } },
      ];
    case 'JMP':
      return [
        { signals: { IR_out: true, PC_in: true } },
      ];
    case 'JGE':
      return [
        { signals: {} },
      ];
    case 'JNE':
      return [
        { signals: {} },
      ];
    case 'STP':
      return [
        { signals: {} },
      ];
  }
}


