import { Word } from './mu1-types';

type AsmResult = {
  words: Word[];
  errors: { line: number; message: string }[];
  sourceMap: { line: number; address: number }[];
};

// Opcodes for all 16 MU1 instructions (MOV is handled specially)
const OPCODES: Record<string, number> = {
  LDA: 0x0, STO: 0x1, ADD: 0x2, SUB: 0x3,
  JMP: 0x4, JGE: 0x5, JNE: 0x6, STP: 0x7,
  CALL: 0x8, RETURN: 0x9, PUSH: 0xA, POP: 0xB,
  LDR: 0xC, STR: 0xD,
  // MOV PC → 0xE, MOV SP → 0xF (resolved from "MOV" + register token)
};

const MU0_MAX_OPCODE = 0x7;

// Instructions that take no address operand
const NO_OPERAND = new Set(['STP', 'RETURN', 'PUSH', 'POP']);

// ── DEFW value parsers ────────────────────────────────────────────────────────

/**
 * Strip a line comment (`;...`) while respecting string and char literals.
 */
function stripComment(line: string): string {
  let inString = false;
  let delim = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inString) {
      if (c === '\\') { i++; continue; } // skip escape sequence
      if (c === delim) inString = false;
    } else {
      if (c === '"' || c === "'") { inString = true; delim = c; }
      else if (c === ';') return line.slice(0, i);
    }
  }
  return line;
}

/**
 * Parse a string literal of the form `"..."` with basic escape sequences.
 * Returns the array of char codes, or null if the literal is malformed.
 */
function parseStringLiteral(s: string): number[] | null {
  if (!s.startsWith('"') || !s.endsWith('"') || s.length < 2) return null;
  const inner = s.slice(1, -1);
  const chars: number[] = [];
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '\\') {
      i++;
      switch (inner[i]) {
        case 'n':  chars.push(0x0A); break;
        case 't':  chars.push(0x09); break;
        case 'r':  chars.push(0x0D); break;
        case '0':  chars.push(0x00); break;
        case '\\': chars.push(0x5C); break;
        case "'":  chars.push(0x27); break;
        case '"':  chars.push(0x22); break;
        default:
          return null; // unknown escape
      }
    } else {
      chars.push(inner.charCodeAt(i));
    }
  }
  return chars;
}

/**
 * Parse a char literal of the form `'c'` or `'\n'` etc.
 * Returns the char code, or null if malformed.
 */
function parseCharLiteral(s: string): number | null {
  if (!s.startsWith("'") || !s.endsWith("'") || s.length < 3) return null;
  const inner = s.slice(1, -1);
  if (inner.startsWith('\\')) {
    if (inner.length !== 2) return null;
    switch (inner[1]) {
      case 'n':  return 0x0A;
      case 't':  return 0x09;
      case 'r':  return 0x0D;
      case '0':  return 0x00;
      case '\\': return 0x5C;
      case "'":  return 0x27;
      case '"':  return 0x22;
      default:   return null;
    }
  }
  if (inner.length !== 1) return null;
  return inner.charCodeAt(0);
}

/**
 * Parse a DEFW operand string and return the word(s) to emit, or an error string.
 * `labels` may be null during pass 1 (word count only).
 */
function parseDEFWOperand(
  operand: string,
  labels: Map<string, number> | null,
): { words: number[] } | { error: string } {
  // ── String literal ────────────────────────────────────────────────────────
  if (operand.startsWith('"')) {
    const chars = parseStringLiteral(operand);
    if (chars === null) return { error: `Malformed string literal: ${operand}` };
    return { words: [...chars, 0] }; // null-terminated
  }

  // ── Char literal ──────────────────────────────────────────────────────────
  if (operand.startsWith("'")) {
    const code = parseCharLiteral(operand);
    if (code === null) return { error: `Malformed character literal: ${operand}` };
    return { words: [code & 0xffff] };
  }

  // ── Negative integer ──────────────────────────────────────────────────────
  if (operand.startsWith('-')) {
    const n = parseInt(operand, 10);
    if (Number.isNaN(n)) return { error: `Invalid numeric value: ${operand}` };
    if (n < -32768) return { error: `Value ${operand} is out of range (minimum -32768)` };
    if (n > -1)     return { error: `Negative value ${operand} is not negative` };
    return { words: [n & 0xffff] }; // 2's complement
  }

  // ── Label reference ───────────────────────────────────────────────────────
  if (labels !== null && labels.has(operand)) {
    return { words: [labels.get(operand)! & 0xffff] };
  }

  // ── Positive integer ──────────────────────────────────────────────────────
  const n = parseInt(operand, 10);
  if (Number.isNaN(n)) {
    // Could be an unresolved label (pass 1), or truly unknown
    if (labels === null) return { words: [0] }; // pass 1: treat as 1-word placeholder
    return { error: `Invalid value or undefined label: ${operand}` };
  }
  if (n < 0)      return { error: `Value ${operand} is out of range (use minus sign for negatives)` };
  if (n > 0xffff) return { error: `Value ${operand} is out of range (maximum 65535)` };
  return { words: [n & 0xffff] };
}

// ── Assembler ─────────────────────────────────────────────────────────────────

/**
 * Assemble MU1 (or MU0) source code.
 *
 * @param source  Assembly source text
 * @param target  'mu1' (default) accepts all 16 opcodes;
 *                'mu0' rejects opcodes 8–15 with an error
 */
export function assemble(source: string, target: 'mu0' | 'mu1' = 'mu1'): AsmResult {
  const lines = source.split(/\r?\n/);
  const errors: AsmResult['errors'] = [];
  const words: Word[] = [];
  const sourceMap: AsmResult['sourceMap'] = [];

  // ── First pass: collect label addresses ──────────────────────────────────
  const labels = new Map<string, number>();
  let currentAddress = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = stripComment(lines[i]).trim();
    if (!line) continue;

    const labelMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:/);
    if (labelMatch) {
      const name = labelMatch[1];
      if (labels.has(name)) {
        errors.push({ line: i + 1, message: `Duplicate label: ${name}` });
      } else {
        labels.set(name, currentAddress);
      }
    }

    // Extract mnemonic and operand remainder
    let remainder = line;
    if (labelMatch) remainder = line.slice(labelMatch[0].length).trim();
    if (!remainder) continue; // label-only line

    const spaceIdx = remainder.search(/\s/);
    const mnemonic = (spaceIdx === -1 ? remainder : remainder.slice(0, spaceIdx)).toUpperCase();
    const operand  = spaceIdx === -1 ? '' : remainder.slice(spaceIdx + 1).trim();

    if (mnemonic === 'DEFW') {
      if (!operand) {
        currentAddress++; // error reported in pass 2
      } else {
        const result = parseDEFWOperand(operand, null);
        currentAddress += 'error' in result ? 1 : result.words.length;
      }
    } else if (mnemonic === 'MOV') {
      if (target === 'mu0') {
        errors.push({ line: i + 1, message: `Instruction MOV is not supported in MU0 mode` });
      }
      currentAddress++;
    } else if (mnemonic in OPCODES) {
      if (target === 'mu0' && OPCODES[mnemonic] > MU0_MAX_OPCODE) {
        errors.push({ line: i + 1, message: `Instruction ${mnemonic} is not supported in MU0 mode` });
      }
      currentAddress++;
    } else {
      errors.push({ line: i + 1, message: `Unknown opcode or directive: ${mnemonic}` });
    }
  }

  // ── Second pass: emit words ───────────────────────────────────────────────
  currentAddress = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = stripComment(lines[i]).trim();
    if (!line) continue;

    const labelMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:/);

    let remainder = line;
    if (labelMatch) remainder = line.slice(labelMatch[0].length).trim();
    if (!remainder) continue;

    const spaceIdx = remainder.search(/\s/);
    const mnemonic = (spaceIdx === -1 ? remainder : remainder.slice(0, spaceIdx)).toUpperCase();
    const operand  = spaceIdx === -1 ? '' : remainder.slice(spaceIdx + 1).trim();

    if (mnemonic === 'DEFW') {
      if (!operand) {
        errors.push({ line: i + 1, message: `Missing value for DEFW` });
        currentAddress++;
        continue;
      }
      const result = parseDEFWOperand(operand, labels);
      if ('error' in result) {
        errors.push({ line: i + 1, message: result.error });
        currentAddress++;
        continue;
      }
      sourceMap.push({ line: i + 1, address: currentAddress });
      for (const w of result.words) {
        words.push(w & 0xffff);
        currentAddress++;
      }

    } else if (mnemonic === 'MOV') {
      if (target === 'mu0') { currentAddress++; continue; }
      const regToken = operand.toUpperCase();
      let opcode: number;
      if (regToken === 'PC') {
        opcode = 0xE;
      } else if (regToken === 'SP') {
        opcode = 0xF;
      } else {
        errors.push({ line: i + 1, message: `MOV requires PC or SP as operand, got: ${operand || '(nothing)'}` });
        currentAddress++;
        continue;
      }
      words.push((opcode << 12) | 0);
      sourceMap.push({ line: i + 1, address: currentAddress });
      currentAddress++;

    } else if (mnemonic in OPCODES) {
      if (target === 'mu0' && OPCODES[mnemonic] > MU0_MAX_OPCODE) {
        currentAddress++; continue;
      }

      let instrOperand = 0;
      if (!NO_OPERAND.has(mnemonic)) {
        if (!operand) {
          errors.push({ line: i + 1, message: `Missing operand for ${mnemonic}` });
          continue;
        }
        if (labels.has(operand)) {
          instrOperand = labels.get(operand)!;
        } else {
          instrOperand = parseInt(operand, 10);
          if (Number.isNaN(instrOperand) || instrOperand < 0 || instrOperand > 0x0fff) {
            errors.push({ line: i + 1, message: `Invalid address or undefined label: ${operand}` });
            continue;
          }
        }
      }

      words.push(((OPCODES[mnemonic] & 0xF) << 12) | (instrOperand & 0x0FFF));
      sourceMap.push({ line: i + 1, address: currentAddress });
      currentAddress++;
    }
  }

  return { words, errors, sourceMap };
}
