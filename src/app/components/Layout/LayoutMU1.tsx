import React from 'react';
import Split from 'react-split';
import { GraphViewMU1 } from '../GraphView/GraphViewMU1';
import { RegsMemPanelMU1 } from '../RegsMemPanel/RegsMemPanelMU1';
import { MicroInstructionPanelMU1 } from '../MicroInstructionPanel/MicroInstructionPanelMU1';
import { AsmEditor } from '../AsmEditor/AsmEditor';
import { ControlBar } from '../ControlBar/ControlBar';
import { useEmu1Store } from '../../state/useEmu1Store';

const MU1_SAMPLE = `; MU1 sample: push two values, add them via stack
        LDA Val1      ; ACC = 5
        PUSH          ; push 5 onto stack
        LDA Val2      ; ACC = 3
        PUSH          ; push 3 onto stack

        POP           ; ACC = 3, SP++
        STO Tmp       ; save 3
        POP           ; ACC = 5, SP++
        ADD Tmp       ; ACC = 8
        STO Result    ; store result
        STP

Val1:   DEFW 5
Val2:   DEFW 3
Tmp:    DEFW 0
Result: DEFW 0`;

export const LayoutMU1: React.FC = () => {
  const reset           = useEmu1Store((s) => s.reset);
  const stepMicro       = useEmu1Store((s) => s.stepMicro);
  const assembleAndLoad = useEmu1Store((s) => s.assembleAndLoad);
  const run             = useEmu1Store((s) => s.run);
  const pause           = useEmu1Store((s) => s.pause);
  const setSpeed        = useEmu1Store((s) => s.setSpeed);
  const speedMs         = useEmu1Store((s) => s.speedMs);
  const status          = useEmu1Store((s) => s.status);
  const setSource       = useEmu1Store((s) => s.setSource);
  const diagnostics     = useEmu1Store((s) => s.diagnostics);
  const sourceMap       = useEmu1Store((s) => s.sourceMap);
  const instructionStartPc = useEmu1Store((s) => s.instructionStartPc);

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
            <GraphViewMU1 />
          </div>
          <div className="h-full overflow-auto border-l border-r border-gray-200">
            <div className="h-full flex flex-col">
              <div className="flex-1 overflow-auto">
                <RegsMemPanelMU1 />
              </div>
              <div className="border-t border-gray-200">
                <MicroInstructionPanelMU1 />
              </div>
            </div>
          </div>
          <div className="h-full overflow-hidden">
            <AsmEditor
              setSource={setSource}
              diagnostics={diagnostics}
              sourceMap={sourceMap}
              instructionStartPc={instructionStartPc}
              initialSample={MU1_SAMPLE}
            />
          </div>
        </Split>
      </div>
    </div>
  );
};
