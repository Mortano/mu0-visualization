import React from 'react';
import Split from 'react-split';
import { GraphView } from '../GraphView/GraphView';
import { RegsMemPanel } from '../RegsMemPanel/RegsMemPanel';
import { AsmEditor } from '../AsmEditor/AsmEditor';
import { ControlBar } from '../ControlBar/ControlBar';

export const Layout: React.FC = () => {
  return (
    <div className="h-full w-full flex flex-col">
      <div className="border-b border-gray-200">
        <ControlBar />
      </div>
      <div className="flex-1 min-h-0">
        <Split className="split" sizes={[40, 25, 35]} minSize={200} gutterSize={6}>
          <div className="h-full overflow-hidden">
            <GraphView />
          </div>
          <div className="h-full overflow-auto border-l border-r border-gray-200">
            <RegsMemPanel />
          </div>
          <div className="h-full overflow-hidden">
            <AsmEditor />
          </div>
        </Split>
      </div>
    </div>
  );
};


