import { Instruction, Opcode, Word } from './mu0-types';

type AsmResult = {
  words: Word[];
  errors: { line: number; message: string }[];
  sourceMap: { line: number; address: number }[]; // Maps source line to memory address
};

const OPCODES: Record<Opcode, number> = {
  LDA: 0x0,
  STO: 0x1,
  ADD: 0x2,
  SUB: 0x3,
  JMP: 0x4,
  JGE: 0x5,
  JNE: 0x6,
  STP: 0x7,
};

const DIRECTIVES = ['DEFW'];

export function assemble(source: string): AsmResult {
  const lines = source.split(/\r?\n/);
  const errors: AsmResult['errors'] = [];
  const words: Word[] = [];
  const sourceMap: AsmResult['sourceMap'] = [];
  
  // First pass: collect labels and their addresses
  const labels = new Map<string, number>();
  let currentAddress = 0;
  
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.replace(/;.*/, '').trim();
    if (!line) continue;
    
    // Check for label definition
    const labelMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:/);
    if (labelMatch) {
      const labelName = labelMatch[1];
      if (labels.has(labelName)) {
        errors.push({ line: i + 1, message: `Duplicate label: ${labelName}` });
      } else {
        labels.set(labelName, currentAddress);
      }
    }
    
    // Parse the instruction/directive
    const parts = line.split(/\s+/);
    let mnemonic: string;
    let startIndex = 0;
    
    // Skip label if present
    if (labelMatch) {
      startIndex = 1;
    }
    
    if (startIndex >= parts.length) {
      // Line only has a label, no instruction
      continue;
    }
    
    mnemonic = parts[startIndex].toUpperCase();
    
    if (mnemonic === 'DEFW') {
      // DEFW directive - count as one word
      currentAddress++;
    } else if (mnemonic in OPCODES) {
      // Regular instruction - count as one word
      currentAddress++;
    } else {
      errors.push({ line: i + 1, message: `Unknown opcode or directive: ${mnemonic}` });
    }
  }
  
  // Second pass: assemble instructions and resolve labels
  currentAddress = 0;
  
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.replace(/;.*/, '').trim();
    if (!line) continue;
    
    // Check for label definition
    const labelMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:/);
    const parts = line.split(/\s+/);
    let mnemonic: string;
    let startIndex = 0;
    
    // Skip label if present
    if (labelMatch) {
      startIndex = 1;
    }
    
    if (startIndex >= parts.length) {
      // Line only has a label, no instruction
      continue;
    }
    
    mnemonic = parts[startIndex].toUpperCase();
    
    if (mnemonic === 'DEFW') {
      // DEFW directive
      if (parts.length < startIndex + 2) {
        errors.push({ line: i + 1, message: `Missing value for DEFW` });
        continue;
      }
      
      const valueStr = parts[startIndex + 1];
      let value: number;
      
      // Check if it's a label reference
      if (labels.has(valueStr)) {
        value = labels.get(valueStr)!;
      } else {
        // Parse as number
        value = parseInt(valueStr, 10);
        if (Number.isNaN(value) || value < 0 || value > 0xffff) {
          errors.push({ line: i + 1, message: `Invalid value or undefined label: ${valueStr}` });
          continue;
        }
      }
      
      words.push(value & 0xffff);
      sourceMap.push({ line: i + 1, address: currentAddress });
      currentAddress++;
      
    } else if (mnemonic in OPCODES) {
      // Regular instruction
      let operand = 0;
      
      if (mnemonic !== 'STP') {
        if (parts.length < startIndex + 2) {
          errors.push({ line: i + 1, message: `Missing operand for ${mnemonic}` });
          continue;
        }
        
        const operandStr = parts[startIndex + 1];
        
        // Check if it's a label reference
        if (labels.has(operandStr)) {
          operand = labels.get(operandStr)!;
        } else {
          // Parse as number
          operand = parseInt(operandStr, 10);
          if (Number.isNaN(operand) || operand < 0 || operand > 0xffff) {
            errors.push({ line: i + 1, message: `Invalid address or undefined label: ${operandStr}` });
            continue;
          }
        }
      }
      
      const word = ((OPCODES[mnemonic as Opcode] & 0xF) << 12) | (operand & 0x0FFF);
      words.push(word);
      sourceMap.push({ line: i + 1, address: currentAddress });
      currentAddress++;
    }
  }

  return { words, errors, sourceMap };
}


