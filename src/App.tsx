import React from 'react';
import { HashRouter, Routes, Route, Navigate, NavLink } from 'react-router-dom';
import { Layout } from './app/components/Layout/Layout';
import { LayoutMU1 } from './app/components/Layout/LayoutMU1';
import { useEmuStore } from './app/state/useEmuStore';
import { useEmu1Store } from './app/state/useEmu1Store';

const MU0Page: React.FC = () => {
  const reset     = useEmuStore((s) => s.reset);
  const stepMicro = useEmuStore((s) => s.stepMicro);
  const run       = useEmuStore((s) => s.run);
  const pause     = useEmuStore((s) => s.pause);
  const status    = useEmuStore((s) => s.status);
  useKeyboardShortcuts(reset, stepMicro, run, pause, status);
  return <Layout />;
};

const MU1Page: React.FC = () => {
  const reset     = useEmu1Store((s) => s.reset);
  const stepMicro = useEmu1Store((s) => s.stepMicro);
  const run       = useEmu1Store((s) => s.run);
  const pause     = useEmu1Store((s) => s.pause);
  const status    = useEmu1Store((s) => s.status);
  useKeyboardShortcuts(reset, stepMicro, run, pause, status);
  return <LayoutMU1 />;
};

function useKeyboardShortcuts(
  reset: () => void,
  stepMicro: () => void,
  run: () => void,
  pause: () => void,
  status: string,
) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const active = document.activeElement;
      if (active?.closest('.monaco-editor') || active?.closest('[data-uri]')) return;
      if (e.key === 'F10') { e.preventDefault(); stepMicro(); }
      else if (e.key === 'F5') { e.preventDefault(); status === 'running' ? pause() : run(); }
      else if (e.shiftKey && (e.key === 'R' || e.key === 'r')) { e.preventDefault(); reset(); }
      else if (e.key === 'Escape') { e.preventDefault(); pause(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reset, stepMicro, run, pause, status]);
}

export const App: React.FC = () => {
  return (
    <HashRouter>
      <div className="h-full w-full min-h-0 flex flex-col">
        {/* Processor selector nav */}
        <nav className="flex gap-0 border-b border-gray-300 bg-white text-sm shrink-0">
          <NavLink
            to="/mu0"
            className={({ isActive }) =>
              `px-5 py-2 font-medium border-b-2 transition-colors ${
                isActive
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`
            }
          >
            MU0
          </NavLink>
          <NavLink
            to="/mu1"
            className={({ isActive }) =>
              `px-5 py-2 font-medium border-b-2 transition-colors ${
                isActive
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`
            }
          >
            MU1
          </NavLink>
        </nav>

        <div className="flex-1 min-h-0">
          <Routes>
            <Route path="/mu0" element={<MU0Page />} />
            <Route path="/mu1" element={<MU1Page />} />
            <Route path="*" element={<Navigate to="/mu0" replace />} />
          </Routes>
        </div>
      </div>
    </HashRouter>
  );
};
