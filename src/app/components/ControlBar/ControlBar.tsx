import React, { useState } from 'react';

export type ControlBarProps = {
  reset: () => void;
  stepMicro: () => void;
  assembleAndLoad: () => void;
  run: () => void;
  pause: () => void;
  setSpeed: (ms: number) => void;
  speedMs: number;
  status: 'idle' | 'running' | 'stopped';
};

export const ControlBar: React.FC<ControlBarProps> = ({
  reset, stepMicro, assembleAndLoad, run, pause, setSpeed, speedMs, status,
}) => {
  const [pressedButton, setPressedButton] = useState<string | null>(null);

  const handleButtonClick = (action: () => void, buttonName: string) => {
    setPressedButton(buttonName);
    action();
    setTimeout(() => setPressedButton(null), 150);
  };

  const buttonClasses = "px-3 py-1 border rounded transition-all duration-150 ease-in-out transform hover:scale-105 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50";
  const pressedClasses = "scale-95 shadow-inner bg-gray-200";
  const activeClasses = status === 'running' ? "bg-green-100 border-green-300 text-green-800" : "";

  return (
    <div className="flex items-center gap-2 p-2 bg-gray-50">
      <button
        className={`${buttonClasses} ${pressedButton === 'assemble' ? pressedClasses : ''}`}
        onClick={() => handleButtonClick(assembleAndLoad, 'assemble')}
      >
        Assemble & Load
      </button>
      <button
        className={`${buttonClasses} ${pressedButton === 'reset' ? pressedClasses : ''}`}
        onClick={() => handleButtonClick(reset, 'reset')}
      >
        Reset
      </button>
      <button
        className={`${buttonClasses} ${pressedButton === 'stepMicro' ? pressedClasses : ''}`}
        onClick={() => handleButtonClick(stepMicro, 'stepMicro')}
      >
        Step µ
      </button>
      <button
        className={`${buttonClasses} ${pressedButton === 'run' ? pressedClasses : ''} ${activeClasses}`}
        onClick={() => handleButtonClick(run, 'run')}
      >
        Run
      </button>
      <button
        className={`${buttonClasses} ${pressedButton === 'pause' ? pressedClasses : ''}`}
        onClick={() => handleButtonClick(pause, 'pause')}
      >
        Pause
      </button>
      <div className="ml-4 flex items-center gap-2">
        <label className="text-sm">Speed (ms)</label>
        <input
          type="range"
          min={20}
          max={1000}
          value={speedMs}
          onChange={(e) => setSpeed(parseInt(e.target.value, 10))}
          className="focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50"
        />
        <span className="text-xs w-12 text-right">{speedMs}</span>
      </div>
    </div>
  );
};
