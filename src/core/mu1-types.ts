export type Word = number; // 16-bit word

export type RegisterSet = {
  PC: Word;
  ACC: Word;
  SP: Word;   // effective 12-bit, stored as number
  IR: Word;
  Din: Word;
  Dout: Word;
};

export type Opcode =
  | 'LDA' | 'STO' | 'ADD' | 'SUB' | 'JMP' | 'JGE' | 'JNE' | 'STP'
  | 'CALL' | 'RETURN' | 'PUSH' | 'POP' | 'LDR' | 'STR' | 'MOV_PC' | 'MOV_SP';

export type AluMode = 'PASS_A' | 'PASS_B' | 'A+B' | 'A-B' | 'A+1' | 'A-1';

export type AddrSel = 'A' | 'B';

export type ControlSignals = {
  // Bus A output enables (at most one active per step)
  PC_out?: boolean;
  ACC_out?: boolean;
  SP_out?: boolean;
  // Bus B output enables (at most one active per step)
  IR_out?: boolean;
  Din_out?: boolean;
  // Address mux: 'A' = use Bus A, 'B' = use Bus B as memory address
  Addr_sel?: AddrSel;
  // ALU operation (undefined = ALU not active this step)
  ALU?: AluMode;
  // Bus C (ALU output) → register write enables
  PC_in?: boolean;
  ACC_in?: boolean;
  SP_in?: boolean;  // result masked to 12 bits on write
  // Other register writes
  Dout_in?: boolean; // Bus A → Dout directly (no ALU)
  IR_in?: boolean;   // memory data out → IR
  Din_in?: boolean;  // memory data out → Din
  // Memory control
  MEMrq?: boolean;
  RnW?: boolean;     // true = read, false = write
};

export type MicroInstruction = {
  signals: ControlSignals;
  annotate?: string;
};

export type MemActivity = {
  addr?: Word;
  read?: boolean;
  write?: boolean;
  value?: Word;
};

export type MicroState = {
  cycleIndex: number;        // NEXT microCycle (0 = next is fetch, 1+ = next is execute step N)
  phase: 'fetch' | 'execute'; // which phase JUST completed
  executeStep: number;       // 0-based step within execute that just ran (0 when phase='fetch')
  totalExecuteSteps: number; // total execute steps for current instruction
  instruction?: { opcode: number; operand: number };
  registersBefore: RegisterSet;
  registersAfter: RegisterSet;
  busValues: { [busName: string]: Word };
  mem: MemActivity;
  signals: ControlSignals;
  atInstructionBoundary?: boolean;
};
