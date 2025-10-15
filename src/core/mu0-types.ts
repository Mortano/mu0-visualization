export type Word = number; // 16-bit word assumed

export type RegisterSet = {
  PC: Word;
  ACC: Word;
  IR: Word;
};

export type Opcode =
  | 'LDA'
  | 'STO'
  | 'ADD'
  | 'SUB'
  | 'JMP'
  | 'JGE'
  | 'JNE'
  | 'STP';

export type Instruction = {
  opcode: Opcode;
  operand?: Word; // address S when present
};

export type AluMode = 'PASS' | 'A+B' | 'A-B' | 'A+1' | 'B';

export type ControlSignals = {
  PC_out?: boolean;
  ACC_out?: boolean;
  IR_out?: boolean;
  PC_in?: boolean;
  ACC_in?: boolean;
  IR_in?: boolean;
  RnW?: boolean; // true = read, false = write
  MEMrq?: boolean; // memory request (address latch)
  ALU?: AluMode;
  Asel?: boolean;  // Multiplexer A selects left input (PC), right input (ACC)
  Bsel?: boolean;  // Multiplexer B selects left input (IR), right input (MEM)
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
  cycleIndex: number;
  instruction?: Instruction;
  registersBefore: RegisterSet;
  registersAfter: RegisterSet;
  busValues: { [busName: string]: Word }; // Map of bus names to values
  mem: MemActivity;
  signals: ControlSignals;
  atInstructionBoundary?: boolean; // true if this micro-step completed the instruction
};


