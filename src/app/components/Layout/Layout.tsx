import React from 'react';
import Split from 'react-split';
import { GraphView } from '../GraphView/GraphView';
import { RegsMemPanel } from '../RegsMemPanel/RegsMemPanel';
import { MicroInstructionPanel } from '../MicroInstructionPanel/MicroInstructionPanel';
import { AsmEditor } from '../AsmEditor/AsmEditor';
import { ControlBar } from '../ControlBar/ControlBar';
import { useEmuStore } from '../../state/useEmuStore';

const MU0_SAMPLE = `; MU0 sample with labels and data
Start:  LDA Number1    ; Load first number
        ADD Number2    ; Add second number
        STO Result     ; Store result
        STP            ; Stop

; Data definitions
Number1: DEFW 10       ; First number
Number2: DEFW 11       ; Second number
Result:  DEFW 0        ; Result storage`;

export const Layout: React.FC = () => {
  const reset           = useEmuStore((s) => s.reset);
  const stepMicro       = useEmuStore((s) => s.stepMicro);
  const assembleAndLoad = useEmuStore((s) => s.assembleAndLoad);
  const run             = useEmuStore((s) => s.run);
  const pause           = useEmuStore((s) => s.pause);
  const setSpeed        = useEmuStore((s) => s.setSpeed);
  const speedMs         = useEmuStore((s) => s.speedMs);
  const status          = useEmuStore((s) => s.status);
  const setSource       = useEmuStore((s) => s.setSource);
  const diagnostics     = useEmuStore((s) => s.diagnostics);
  const sourceMap       = useEmuStore((s) => s.sourceMap);
  const instructionStartPc = useEmuStore((s) => s.instructionStartPc);

  return (
    <div className="h-full w-full flex flex-col">
      <div className="border-b border-gray-200">
        <ControlBar
          reset={reset}
          stepMicro={stepMicro}
          assembleAndLoad={assembleAndLoad}
          run={run}
          pause={pause}
          setSpeed={setSpeed}
          speedMs={speedMs}
          status={status}
        />
      </div>
      <div className="flex-1 min-h-0">
        <Split className="split" sizes={[40, 25, 35]} minSize={200} gutterSize={6}>
          <div className="h-full overflow-hidden">
            <GraphView />
          </div>
          <div className="h-full overflow-auto border-l border-r border-gray-200">
            <div className="h-full flex flex-col">
              <div className="flex-1 overflow-auto">
                <RegsMemPanel />
              </div>
              <div className="border-t border-gray-200">
                <MicroInstructionPanel />
              </div>
            </div>
          </div>
          <div className="h-full overflow-hidden">
            <AsmEditor
              setSource={setSource}
              diagnostics={diagnostics}
              sourceMap={sourceMap}
              instructionStartPc={instructionStartPc}
              initialSample={MU0_SAMPLE}
            />
          </div>
        </Split>
      </div>
    </div>
  );
};
