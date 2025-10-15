import { describe, it, expect, beforeEach } from 'vitest';
import { useEmuStore } from './useEmuStore';

const SAMPLE_PROGRAM = `; MU0 sample with labels and data
Start:  LDA Number1    ; Load first number
        ADD Number2    ; Add second number
        STO Result     ; Store result
        STP            ; Stop

; Data definitions
Number1: DEFW 10       ; First number
Number2: DEFW 11       ; Second number
Result:  DEFW 0        ; Result storage`;

describe('Instruction Highlighting Behavior', () => {
  beforeEach(() => {
    // Reset the store state before each test
    const store = useEmuStore.getState();
    store.reset();
  });

  it('should have no highlighted instruction after assembleAndLoad', () => {
    const store = useEmuStore.getState();
    
    // Set the source and assemble
    store.setSource(SAMPLE_PROGRAM);
    store.assembleAndLoad();
    
    // After assembleAndLoad, instructionStartPc should be 0 (pointing to first instruction)
    // but there should be no currentMicro, so no highlighting should occur
    const state = useEmuStore.getState();
    expect(state.currentMicro).toBeUndefined();
    expect(state.instructionStartPc).toBe(0);
    expect(state.sourceMap).toHaveLength(7); // 4 instruction lines + 3 data definitions
  });

  it('should highlight line 2 after first stepMicro (FETCH phase)', () => {
    const store = useEmuStore.getState();
    
    // Set up the program
    store.setSource(SAMPLE_PROGRAM);
    store.assembleAndLoad();
    
    // First stepMicro should be FETCH phase
    store.stepMicro();
    
    // Get fresh state
    const state = useEmuStore.getState();
    
    // Should have currentMicro with FETCH phase
    expect(state.currentMicro).toBeDefined();
    expect(state.currentMicro?.cycleIndex).toBe(1); // After FETCH, cycleIndex is 1
    expect(state.currentMicro?.atInstructionBoundary).toBe(true); // Still at boundary during FETCH
    
    // instructionStartPc should point to the first instruction (line 2)
    expect(state.instructionStartPc).toBe(0);
    
    // Verify the source map - line 2 should correspond to address 0
    const line2Mapping = state.sourceMap.find(mapping => mapping.line === 2);
    expect(line2Mapping).toBeDefined();
    expect(line2Mapping?.address).toBe(0);
  });

  it('should NOT change highlighted line after second stepMicro (EXECUTE phase)', () => {
    const store = useEmuStore.getState();
    
    // Set up the program
    store.setSource(SAMPLE_PROGRAM);
    store.assembleAndLoad();
    
    // First stepMicro - FETCH phase
    store.stepMicro();
    const firstState = useEmuStore.getState();
    const firstInstructionStartPc = firstState.instructionStartPc;
    
    // Second stepMicro - EXECUTE phase
    store.stepMicro();
    
    // Get fresh state
    const secondState = useEmuStore.getState();
    
    // instructionStartPc should NOT change during EXECUTE phase
    expect(secondState.instructionStartPc).toBe(firstInstructionStartPc);
    expect(secondState.currentMicro?.cycleIndex).toBe(0); // Back to 0 for next instruction
    expect(secondState.currentMicro?.atInstructionBoundary).toBe(false); // No longer at boundary during EXECUTE
  });

  it('should highlight line 3 after third stepMicro (new FETCH phase)', () => {
    const store = useEmuStore.getState();
    
    // Set up the program
    store.setSource(SAMPLE_PROGRAM);
    store.assembleAndLoad();
    
    // First instruction: LDA Number1 (2 microsteps)
    store.stepMicro(); // FETCH
    store.stepMicro(); // EXECUTE
    
    // Third stepMicro - FETCH phase for second instruction
    store.stepMicro();
    
    // Get fresh state
    const state = useEmuStore.getState();
    
    // instructionStartPc should now point to the second instruction (line 3)
    expect(state.instructionStartPc).toBe(1);
    
    // Verify the source map - line 3 should correspond to address 1
    const line3Mapping = state.sourceMap.find(mapping => mapping.line === 3);
    expect(line3Mapping).toBeDefined();
    expect(line3Mapping?.address).toBe(1);
  });

  it('should highlight line 4 after fifth stepMicro (third instruction)', () => {
    const store = useEmuStore.getState();
    
    // Set up the program
    store.setSource(SAMPLE_PROGRAM);
    store.assembleAndLoad();
    
    // First instruction: LDA Number1 (2 microsteps)
    store.stepMicro(); // FETCH
    store.stepMicro(); // EXECUTE
    
    // Second instruction: ADD Number2 (2 microsteps)
    store.stepMicro(); // FETCH
    store.stepMicro(); // EXECUTE
    
    // Fifth stepMicro - FETCH phase for third instruction
    store.stepMicro();
    
    // Get fresh state
    const state = useEmuStore.getState();
    
    // instructionStartPc should now point to the third instruction (line 4)
    expect(state.instructionStartPc).toBe(2);
    
    // Verify the source map - line 4 should correspond to address 2
    const line4Mapping = state.sourceMap.find(mapping => mapping.line === 4);
    expect(line4Mapping).toBeDefined();
    expect(line4Mapping?.address).toBe(2);
  });

  it('should highlight line 5 after seventh stepMicro (fourth instruction)', () => {
    const store = useEmuStore.getState();
    
    // Set up the program
    store.setSource(SAMPLE_PROGRAM);
    store.assembleAndLoad();
    
    // Execute first three instructions (6 microsteps total)
    for (let i = 0; i < 6; i++) {
      store.stepMicro();
    }
    
    // Seventh stepMicro - FETCH phase for fourth instruction
    store.stepMicro();
    
    // Get fresh state
    const state = useEmuStore.getState();
    
    // instructionStartPc should now point to the fourth instruction (line 5)
    expect(state.instructionStartPc).toBe(3);
    
    // Verify the source map - line 5 should correspond to address 3
    const line5Mapping = state.sourceMap.find(mapping => mapping.line === 5);
    expect(line5Mapping).toBeDefined();
    expect(line5Mapping?.address).toBe(3);
  });

  it('should reset highlighting correctly on reset', () => {
    const store = useEmuStore.getState();
    
    // Set up the program and execute some steps
    store.setSource(SAMPLE_PROGRAM);
    store.assembleAndLoad();
    store.stepMicro();
    store.stepMicro();
    
    // Get fresh state
    const state1 = useEmuStore.getState();
    
    // Should have some state
    expect(state1.currentMicro).toBeDefined();
    expect(state1.instructionStartPc).toBe(0);
    
    // Reset
    store.reset();
    
    // Get fresh state
    const state2 = useEmuStore.getState();
    
    // Should be back to initial state
    expect(state2.currentMicro).toBeUndefined();
    expect(state2.instructionStartPc).toBe(0);
  });
});