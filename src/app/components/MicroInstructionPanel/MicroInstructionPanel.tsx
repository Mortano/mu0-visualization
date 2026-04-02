import React from 'react';
import { useEmuStore } from '../../state/useEmuStore';

const FETCH_MICROCODE = 'IR = mem\u2081\u2086[PC], PC = PC + 1';

const EXECUTE_MICROCODE: Record<number, string> = {
  0x0: 'ACC = mem\u2081\u2086[S]',
  0x1: 'mem\u2081\u2086[S] = ACC',
  0x2: 'ACC = ACC + mem\u2081\u2086[S]',
  0x3: 'ACC = ACC \u2212 mem\u2081\u2086[S]',
  0x4: 'PC = S',
  0x5: 'PC = S  (if ACC \u2265 0)',
  0x6: 'PC = S  (if ACC \u2260 0)',
  0x7: 'halt',
};

export const MicroInstructionPanel: React.FC = () => {
  const currentMicro = useEmuStore((s) => s.currentMicro);

  // cycleIndex is the NEXT cycle; invert to get what just ran
  const currentPhase = !currentMicro ? null
    : currentMicro.cycleIndex === 0 ? 'Execute' : 'Fetch';

  const microcode = !currentMicro ? null
    : currentPhase === 'Fetch'
      ? FETCH_MICROCODE
      : EXECUTE_MICROCODE[(currentMicro.registersBefore.IR >>> 12) & 0xF] ?? '';

  return (
    <div className="p-3 text-md">
      <h2 className="font-semibold mb-3">Microinstruction</h2>

      <div className="flex items-center justify-center space-x-8">
        {/* Fetch Node */}
        <div className={`flex flex-col items-center ${currentPhase === 'Fetch' ? 'opacity-100' : 'opacity-40'}`}>
          <div className={`w-16 h-16 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
            currentPhase === 'Fetch'
              ? 'border-blue-500 bg-blue-50 text-blue-700 font-semibold'
              : 'border-gray-300 bg-gray-50 text-gray-500'
          }`}>
            Fetch
          </div>
          <div className="text-xs mt-1 text-gray-600">µ0</div>
        </div>

        {/* Arrow */}
        <div className="flex items-center">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-gray-400">
            <path d="M9 18L15 12L9 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>

        {/* Execute Node */}
        <div className={`flex flex-col items-center ${currentPhase === 'Execute' ? 'opacity-100' : 'opacity-40'}`}>
          <div className={`w-16 h-16 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
            currentPhase === 'Execute'
              ? 'border-blue-500 bg-blue-50 text-blue-700 font-semibold'
              : 'border-gray-300 bg-gray-50 text-gray-500'
          }`}>
            Execute
          </div>
          <div className="text-xs mt-1 text-gray-600">µ1</div>
        </div>
      </div>

      {/* Microcode for current step */}
      {microcode && (
        <div className="mt-4 mx-1 px-3 py-2 bg-gray-100 rounded font-mono text-xs text-gray-800 text-center">
          {microcode}
        </div>
      )}
    </div>
  );
};
