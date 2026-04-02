import React from 'react';
import { useEmu1Store } from '../../state/useEmu1Store';

const OPCODE_NAMES: Record<number, string> = {
  0x0: 'LDA', 0x1: 'STO', 0x2: 'ADD', 0x3: 'SUB',
  0x4: 'JMP', 0x5: 'JGE', 0x6: 'JNE', 0x7: 'STP',
  0x8: 'CALL', 0x9: 'RET', 0xA: 'PUSH', 0xB: 'POP',
  0xC: 'LDR', 0xD: 'STR', 0xE: 'MOV PC', 0xF: 'MOV SP',
};

function executeStepsForOpcode(opcode: number): number {
  switch (opcode) {
    case 0x4: case 0x5: case 0x6: case 0x7: case 0xE: case 0xF: return 1;
    case 0x0: case 0x1: case 0x2: case 0x3: return 2;
    case 0x9: case 0xB: case 0xD: return 2; // RETURN, POP, STR (combined steps)
    case 0xA: case 0xC: return 3; // PUSH, LDR
    case 0x8: return 3; // CALL (combined E3+E4)
    default: return 1;
  }
}

const FETCH_MICROCODE = 'IR = mem\u2081\u2086[PC], PC = PC + 1';

// Per-opcode execute microcode, indexed by 0-based execute step
const EXECUTE_MICROCODE: Record<number, string[]> = {
  0x0: ['Din = mem\u2081\u2086[S]', 'ACC = Din'],
  0x1: ['Dout = ACC', 'mem\u2081\u2086[S] = Dout'],
  0x2: ['Din = mem\u2081\u2086[S]', 'ACC = ACC + Din'],
  0x3: ['Din = mem\u2081\u2086[S]', 'ACC = ACC \u2212 Din'],
  0x4: ['PC = S'],
  0x5: ['PC = S  (if ACC \u2265 0)'],
  0x6: ['PC = S  (if ACC \u2260 0)'],
  0x7: ['halt'],
  0x8: ['SP = SP \u2212 1', 'Dout = PC', 'mem\u2081\u2086[SP] = Dout, PC = S'],
  0x9: ['Din = mem\u2081\u2086[SP], SP = SP + 1', 'PC = Din'],
  0xA: ['SP = SP \u2212 1', 'Dout = ACC', 'mem\u2081\u2086[SP] = Dout'],
  0xB: ['Din = mem\u2081\u2086[SP], SP = SP + 1', 'ACC = Din'],
  0xC: ['Din = mem\u2081\u2086[S]', 'Din = mem\u2081\u2086[Din]', 'ACC = Din'],
  0xD: ['Din = mem\u2081\u2086[S], Dout = ACC', 'mem\u2081\u2086[Din] = Dout'],
  0xE: ['PC = ACC'],
  0xF: ['SP = ACC'],
};

export const MicroInstructionPanelMU1: React.FC = () => {
  const currentMicro = useEmu1Store((s) => s.currentMicro);

  if (!currentMicro) {
    return (
      <div className="p-3 text-md">
        <h2 className="font-semibold mb-3">Microinstruction</h2>
        <div className="flex items-center justify-center gap-3">
          <Circle label="Fetch" sub="µ0" active={false} dim={false} />
        </div>
      </div>
    );
  }

  const { phase, executeStep, instruction } = currentMicro;
  const opcode = instruction?.opcode ?? (currentMicro.registersBefore.IR >>> 12) & 0xF;
  const totalExec = executeStepsForOpcode(opcode);

  // Which step just completed: fetch=0, execute steps=1..N
  const completedStep = phase === 'fetch' ? 0 : executeStep + 1;

  const instrName = OPCODE_NAMES[opcode] ?? `0x${opcode.toString(16).toUpperCase()}`;

  const microcode = phase === 'fetch'
    ? FETCH_MICROCODE
    : (EXECUTE_MICROCODE[opcode]?.[executeStep] ?? '');

  return (
    <div className="p-3 text-md">
      <h2 className="font-semibold mb-1">Microinstruction</h2>
      {instruction && (
        <div className="text-xs text-gray-500 mb-2 text-center">{instrName}</div>
      )}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        {/* Fetch circle */}
        <Circle
          label="Fetch"
          sub="µ0"
          active={completedStep === 0}
          dim={false}
        />

        {/* Execute circles — one per execute step */}
        {Array.from({ length: totalExec }, (_, i) => (
          <React.Fragment key={i}>
            <Arrow />
            <Circle
              label={`E${i + 1}`}
              sub={`µ${i + 1}`}
              active={completedStep === i + 1}
              dim={false}
            />
          </React.Fragment>
        ))}
      </div>

      {/* Microcode for current step */}
      {microcode && (
        <div className="mt-3 mx-1 px-3 py-2 bg-gray-100 rounded font-mono text-xs text-gray-800 text-center">
          {microcode}
        </div>
      )}
    </div>
  );
};

const Circle: React.FC<{ label: string; sub: string; active: boolean; dim: boolean }> = ({
  label, sub, active, dim,
}) => (
  <div className={`flex flex-col items-center ${dim ? 'opacity-30' : active ? 'opacity-100' : 'opacity-40'}`}>
    <div className={`w-14 h-14 rounded-full border-2 flex items-center justify-center text-sm transition-all duration-200 ${
      active
        ? 'border-blue-500 bg-blue-50 text-blue-700 font-semibold'
        : 'border-gray-300 bg-gray-50 text-gray-500'
    }`}>
      {label}
    </div>
    <div className="text-xs mt-1 text-gray-600">{sub}</div>
  </div>
);

const Arrow: React.FC = () => (
  <svg width="16" height="24" viewBox="0 0 16 24" fill="none" className="text-gray-400 flex-shrink-0">
    <path d="M4 12L12 12M12 12L8 8M12 12L8 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);
