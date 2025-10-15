import React from 'react';
import Split from 'react-split';
import { Layout } from './app/components/Layout/Layout';
import { useEmuStore } from './app/state/useEmuStore';

export const App: React.FC = () => {
  const reset = useEmuStore((s) => s.reset);
  const stepMicro = useEmuStore((s) => s.stepMicro);
  const run = useEmuStore((s) => s.run);
  const pause = useEmuStore((s) => s.pause);
  const status = useEmuStore((s) => s.status);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Check if Monaco editor has focus - if so, don't handle shortcuts
      const activeElement = document.activeElement;
      const isMonacoEditor = activeElement?.closest('.monaco-editor') || 
                            activeElement?.closest('[data-uri]') ||
                            activeElement?.classList.contains('monaco-editor');
      
      if (isMonacoEditor) {
        return; // Don't handle shortcuts when editor has focus
      }

      // Global keyboard shortcuts
      if (e.key === 'F10') { 
        e.preventDefault(); 
        stepMicro(); 
      }
      else if (e.key === 'F5') { 
        e.preventDefault(); 
        if (status === 'running') {
          pause();
        } else {
          run();
        }
      }
      else if (e.shiftKey && (e.key === 'R' || e.key === 'r')) { 
        e.preventDefault(); 
        reset(); 
      }
      else if (e.key === 'Escape') { 
        e.preventDefault(); 
        pause(); 
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reset, stepMicro, run, pause, status]);

  return (
    <div className="h-full w-full min-h-0">
      <Layout />
    </div>
  );
};


