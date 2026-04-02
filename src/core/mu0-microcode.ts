import { MicroInstruction, Opcode } from './mu0-types';

// Placeholder microcode sequences — not used by the emulator (which hardcodes
// its control signals directly in MU0Emulator.stepMicro). Kept here for
// reference / future use.
export function microcodeFor(op: Opcode): MicroInstruction[] {
  switch (op) {
    case 'LDA':
      return [
        { signals: { IR_out: true, MEMrq: true, RnW: true } },
        { signals: { ACC_in: true } },
      ];
    case 'STO':
      return [
        { signals: { ACC_out: true, MEMrq: true } },
        { signals: { IR_out: true, MEMrq: true, RnW: false } },
      ];
    case 'ADD':
      return [
        { signals: { IR_out: true, MEMrq: true, RnW: true } },
        { signals: { ACC_out: true, ALU: 'A+B', ACC_in: true } },
      ];
    case 'SUB':
      return [
        { signals: { IR_out: true, MEMrq: true, RnW: true } },
        { signals: { ACC_out: true, ALU: 'A-B', ACC_in: true } },
      ];
    case 'JMP':
      return [
        { signals: { IR_out: true, PC_in: true, ALU: 'B' } },
      ];
    case 'JGE':
      return [
        { signals: { IR_out: true, PC_in: true, ALU: 'B' } },
      ];
    case 'JNE':
      return [
        { signals: { IR_out: true, PC_in: true, ALU: 'B' } },
      ];
    case 'STP':
      return [
        { signals: {} },
      ];
  }
}
