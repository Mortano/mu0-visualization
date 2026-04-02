import React from 'react';
import { useEmuStore } from '../../state/useEmuStore';

export const MicroInstructionPanel: React.FC = () => {
  const currentMicro = useEmuStore((s) => s.currentMicro);

  const getCurrentPhase = () => {
    if (!currentMicro) return null;
    // cycleIndex represents the NEXT microcycle, so we need to invert the logic
    return currentMicro.cycleIndex === 0 ? 'Execute' : 'Fetch';
  };

  const currentPhase = getCurrentPhase();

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

      {/* Current Phase Info */}
      {currentPhase && (
        <div className="mt-4 text-center">
          <div className="text-sm text-gray-600">
            Current Phase: <span className="font-semibold text-blue-600">{currentPhase}</span>
          </div>
          {currentMicro && (
            <div className="text-xs text-gray-500 mt-1">
              {/* Show the *old* microstep, not the next one. */}
              Microstep {currentMicro.cycleIndex === 0 ? 1 : 0}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
