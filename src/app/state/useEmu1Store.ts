import { create } from 'zustand';
import { assemble } from '../../core/mu1-assembler';
import { MU1Emulator } from '../../core/mu1-emulator';
import { MicroState, RegisterSet } from '../../core/mu1-types';

// Top 64 words of the 12-bit address space used for the stack view
const STACK_VIEW_BASE = 0x0FC0;
const STACK_VIEW_LEN  = 64;

type Emu1State = {
  regs: RegisterSet;
  memorySlice: number[];
  stackMemory: number[];   // memory[0xFC0..0xFFF], displayed inverted in UI
  memoryBase: number;
  pc: number;
  ir: number;
  status: 'idle' | 'running' | 'stopped';
  instructionStartPc: number;
  source: string;
  diagnostics: { line: number; message: string }[];
  sourceMap: { line: number; address: number }[];
  currentMicro?: MicroState;
  speedMs: number;
  // actions
  setSource: (src: string) => void;
  assembleAndLoad: () => void;
  reset: () => void;
  stepMicro: () => void;
  setSpeed: (ms: number) => void;
  run: () => void;
  pause: () => void;
  writeMemory: (addr: number, value: number) => void;
  setMemoryBase: (addr: number) => void;
  pagePrev: () => void;
  pageNext: () => void;
};

const emulator = new MU1Emulator(4096);
let runTimer: number | null = null;

function snapshotMemory(base: number) {
  return {
    memorySlice: emulator.getMemorySlice(base, 64),
    stackMemory: emulator.getMemorySlice(STACK_VIEW_BASE, STACK_VIEW_LEN),
  };
}

export const useEmu1Store = create<Emu1State>((set, get) => ({
  regs: emulator.getRegisters(),
  ...snapshotMemory(0),
  memoryBase: 0,
  pc: 0,
  ir: 0,
  status: 'idle',
  instructionStartPc: 0,
  source: '',
  diagnostics: [],
  sourceMap: [],
  currentMicro: undefined,
  speedMs: 200,

  setSource: (src) => set({ source: src }),

  assembleAndLoad: () => {
    const { source } = get();
    const res = assemble(source, 'mu1');
    set({ diagnostics: res.errors, sourceMap: res.sourceMap });
    if (res.errors.length === 0) {
      emulator.reset();
      emulator.loadProgram(res.words, 0);
      const regs = emulator.getRegisters();
      const base = 0;
      set({
        regs,
        pc: regs.PC,
        ir: regs.IR,
        instructionStartPc: regs.PC,
        memoryBase: base,
        ...snapshotMemory(base),
        status: 'idle',
        currentMicro: undefined,
        sourceMap: res.sourceMap,
      });
    }
  },

  reset: () => {
    emulator.reset();
    const regs = emulator.getRegisters();
    const base = get().memoryBase;
    set({
      regs,
      pc: regs.PC,
      ir: regs.IR,
      instructionStartPc: regs.PC,
      ...snapshotMemory(base),
      status: 'idle',
      currentMicro: undefined,
    });
  },

  stepMicro: () => {
    const { pc: currentPc } = get();
    const micro = emulator.stepMicro();
    const regs  = emulator.getRegisters();
    const base  = get().memoryBase;

    if (micro.atInstructionBoundary) {
      set({
        currentMicro: micro,
        regs,
        pc: regs.PC,
        ir: regs.IR,
        instructionStartPc: currentPc,
        ...snapshotMemory(base),
      });
    } else {
      set({
        currentMicro: micro,
        regs,
        pc: regs.PC,
        ir: regs.IR,
        ...snapshotMemory(base),
      });
    }
  },

  setSpeed: (ms) => set({ speedMs: Math.max(20, ms) }),

  run: () => {
    if (runTimer !== null) return;
    const { speedMs } = get();
    set({ status: 'running' });
    runTimer = window.setInterval(() => {
      const { pc: currentPc } = get();
      const micro = emulator.stepMicro();
      const regs  = emulator.getRegisters();
      const base  = get().memoryBase;

      if (micro.atInstructionBoundary) {
        set({ currentMicro: micro, regs, pc: regs.PC, ir: regs.IR,
              instructionStartPc: currentPc, ...snapshotMemory(base) });
      } else {
        set({ currentMicro: micro, regs, pc: regs.PC, ir: regs.IR,
              ...snapshotMemory(base) });
      }

      if (emulator.isHalted()) {
        clearInterval(runTimer!);
        runTimer = null;
        set({ status: 'stopped' });
      }
    }, speedMs);
  },

  pause: () => {
    if (runTimer !== null) { clearInterval(runTimer); runTimer = null; }
    set({ status: 'idle' });
  },

  writeMemory: (addr, value) => {
    emulator.setMemory(addr, value);
    const base = get().memoryBase;
    set(snapshotMemory(base));
  },

  setMemoryBase: (addr) => {
    const a = Math.max(0, Math.min(4096 - 64, addr & 0x0fff));
    set({ memoryBase: a, ...snapshotMemory(a) });
  },

  pagePrev: () => {
    const base = get().memoryBase;
    const a = Math.max(0, base - 64);
    set({ memoryBase: a, ...snapshotMemory(a) });
  },

  pageNext: () => {
    const base = get().memoryBase;
    const a = Math.min(4096 - 64, base + 64);
    set({ memoryBase: a, ...snapshotMemory(a) });
  },
}));
