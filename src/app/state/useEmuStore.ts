import { create } from 'zustand';
import { assemble } from '../../core/mu0-assembler';
import { MU0Emulator } from '../../core/mu0-emulator';
import { MicroState, RegisterSet } from '../../core/mu0-types';

type EmuState = {
  regs: RegisterSet;
  memorySlice: number[];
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

const emulator = new MU0Emulator(4096);
let runTimer: number | null = null;

export const useEmuStore = create<EmuState>((set, get) => ({
  regs: emulator.getRegisters(),
  memorySlice: emulator.getMemorySlice(0, 64),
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
    const res = assemble(source);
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
        instructionStartPc: regs.PC, // Set to current PC at start
        memoryBase: base, 
        memorySlice: emulator.getMemorySlice(base, 64), 
        status: 'idle',
        currentMicro: undefined, // Clear any active highlights
        sourceMap: res.sourceMap // Ensure sourceMap is preserved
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
      instructionStartPc: regs.PC, // Set to current PC at start
      memorySlice: emulator.getMemorySlice(base, 64), 
      status: 'idle', 
      currentMicro: undefined 
    });
  },
  stepMicro: () => {
    const { pc: currentPc } = get(); // Capture PC before stepMicro
    const micro = emulator.stepMicro();
    const regs = emulator.getRegisters();
    const base = get().memoryBase;
    
    // Update instructionStartPc only when we're at an instruction boundary
    // This happens when we finish an instruction and are about to start a new one
    if (micro.atInstructionBoundary) {
      // We're at the boundary, update instructionStartPc to the PC of the instruction about to be fetched
      set({ 
        currentMicro: micro, 
        regs, 
        pc: regs.PC, 
        ir: regs.IR, 
        instructionStartPc: currentPc, // Use the PC BEFORE stepMicro was called
        memorySlice: emulator.getMemorySlice(base, 64) 
      });
    } else {
      // Continue with current instruction, keep instructionStartPc unchanged
      set({ 
        currentMicro: micro, 
        regs, 
        pc: regs.PC, 
        ir: regs.IR, 
        memorySlice: emulator.getMemorySlice(base, 64) 
      });
    }
  },
  setSpeed: (ms) => set({ speedMs: Math.max(20, ms) }),
  run: () => {
    const { speedMs } = get();
    if (runTimer !== null) return;
    set({ status: 'running' });
    runTimer = window.setInterval(() => {
      const { pc: currentPc } = get(); // Capture PC before stepMicro
      const m = emulator.stepMicro();
      const regs = emulator.getRegisters();
      const base = get().memoryBase;
      
      // Update instructionStartPc only when we're at an instruction boundary
      if (m.atInstructionBoundary) {
        set({ 
          currentMicro: m, 
          regs, 
          pc: regs.PC, 
          ir: regs.IR, 
          instructionStartPc: currentPc, // Use the PC BEFORE stepMicro was called
          memorySlice: emulator.getMemorySlice(base, 64) 
        });
      } else {
        set({ 
          currentMicro: m, 
          regs, 
          pc: regs.PC, 
          ir: regs.IR, 
          memorySlice: emulator.getMemorySlice(base, 64) 
        });
      }
      
      if (emulator.isHalted()) {
        if (runTimer !== null) {
          clearInterval(runTimer);
          runTimer = null;
        }
        set({ status: 'stopped' });
      }
    }, speedMs);
  },
  pause: () => {
    if (runTimer !== null) {
      clearInterval(runTimer);
      runTimer = null;
    }
    set({ status: 'idle' });
  },
  writeMemory: (addr, value) => {
    emulator.setMemory(addr, value);
    const base = get().memoryBase;
    set({ memorySlice: emulator.getMemorySlice(base, 64) });
  },
  setMemoryBase: (addr) => {
    const a = Math.max(0, Math.min(4096 - 64, addr & 0x0fff));
    set({ memoryBase: a, memorySlice: emulator.getMemorySlice(a, 64) });
  },
  pagePrev: () => {
    const base = get().memoryBase;
    const a = Math.max(0, base - 64);
    set({ memoryBase: a, memorySlice: emulator.getMemorySlice(a, 64) });
  },
  pageNext: () => {
    const base = get().memoryBase;
    const a = Math.min(4096 - 64, base + 64);
    set({ memoryBase: a, memorySlice: emulator.getMemorySlice(a, 64) });
  },
}));


