import React, { useState } from 'react';
import { useEmu1Store } from '../../state/useEmu1Store';

const STACK_VIEW_BASE = 0x0FC0;
const STACK_VIEW_LEN  = 64;

const hex      = (v: number, digits = 4) => `0x${v.toString(16).padStart(digits, '0').toUpperCase()}`;
const parseHex = (s: string): number => {
  const n = parseInt(s.trim().replace(/^0x/i, ''), 16);
  return (Number.isNaN(n) ? 0 : n) & 0xffff;
};
const toSigned = (v: number) => v >= 0x8000 ? v - 0x10000 : v;
const toBinary = (v: number) => v.toString(2).padStart(16, '0');

const AdvancedToggle: React.FC<{ value: boolean; onChange: (v: boolean) => void }> = ({ value, onChange }) => (
  <button
    className={`px-2 py-1 border rounded text-xs ${value ? 'bg-blue-500 text-white border-blue-500' : 'bg-white hover:bg-gray-50'}`}
    onClick={() => onChange(!value)}
  >
    Advanced
  </button>
);

const MemTableHead: React.FC<{ advanced: boolean }> = ({ advanced }) => (
  <thead className="bg-gray-100 sticky top-0">
    <tr>
      <th className="px-2 py-1 text-left font-semibold whitespace-nowrap min-w-[5.5rem]">Address</th>
      <th className="px-2 py-1 text-left font-semibold whitespace-nowrap min-w-[5.5rem]">Value<sub>16</sub></th>
      {advanced && <>
        <th className="px-2 py-1 text-left font-semibold whitespace-nowrap min-w-[4.5rem]">Unsigned</th>
        <th className="px-2 py-1 text-left font-semibold whitespace-nowrap min-w-[4.5rem]">Signed</th>
        <th className="px-2 py-1 text-left font-semibold whitespace-nowrap min-w-[10rem]">Value<sub>2</sub></th>
      </>}
    </tr>
  </thead>
);

export const RegsMemPanelMU1: React.FC = () => {
  const regs        = useEmu1Store((s) => s.regs);
  const mem         = useEmu1Store((s) => s.memorySlice);
  const stackMem    = useEmu1Store((s) => s.stackMemory);
  const writeMemory = useEmu1Store((s) => s.writeMemory);
  const base        = useEmu1Store((s) => s.memoryBase);
  const setBase     = useEmu1Store((s) => s.setMemoryBase);
  const pagePrev    = useEmu1Store((s) => s.pagePrev);
  const pageNext    = useEmu1Store((s) => s.pageNext);

  const [activeTab, setActiveTab] = useState<'memory' | 'stack'>('memory');
  const [advanced,  setAdvanced]  = useState(false);

  return (
    <div className="p-3 text-md">
      {/* Registers — always hex */}
      <h2 className="font-semibold mb-2">Registers</h2>
      <div className="font-mono text-sm mb-3 grid grid-cols-2 gap-x-4 gap-y-1">
        {(['PC', 'ACC', 'SP', 'IR', 'Din', 'Dout'] as const).map((name) => (
          <div key={name} className="flex gap-2">
            <span className="text-gray-500 w-10">{name}</span>
            <span>{hex(regs[name])}</span>
          </div>
        ))}
      </div>

      {/* Tab bar */}
      <div className="flex border-b mb-2">
        {(['memory', 'stack'] as const).map((tab) => (
          <button
            key={tab}
            className={`px-3 py-1 text-sm capitalize ${activeTab === tab ? 'border-b-2 border-blue-500 text-blue-600 font-semibold' : 'text-gray-500 hover:text-gray-700'}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'memory' && (
        <>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-sm">
              <button className="px-2 py-1 border rounded" onClick={pagePrev}>-0x40</button>
              <div className="flex items-center gap-1">
                <span>Base</span>
                <input
                  className="w-20 bg-transparent outline-none border-b border-dashed focus:border-blue-400"
                  value={base.toString(16).padStart(4, '0')}
                  onChange={(e) => { const v = parseInt(e.target.value, 16); if (!Number.isNaN(v)) setBase(v); }}
                />
              </div>
              <button className="px-2 py-1 border rounded" onClick={pageNext}>+0x40</button>
            </div>
            <AdvancedToggle value={advanced} onChange={setAdvanced} />
          </div>
          <div className="h-72 overflow-auto border rounded">
            <table className="w-full text-sm">
              <MemTableHead advanced={advanced} />
              <tbody className="font-mono">
                {mem.map((v, i) => (
                  <tr key={i} className="odd:bg-gray-50">
                    <td className="px-2 py-1 whitespace-nowrap">{hex(base + i)}</td>
                    <td className="px-2 py-1">
                      <input
                        key={`${base + i}:${v}`}
                        className="w-full bg-transparent outline-none border-b border-dashed focus:border-blue-400"
                        defaultValue={hex(v)}
                        onBlur={(e) => writeMemory(base + i, parseHex(e.target.value))}
                        onKeyDown={(e) => { if (e.key === 'Enter') { writeMemory(base + i, parseHex((e.target as HTMLInputElement).value)); (e.target as HTMLInputElement).blur(); } }}
                      />
                    </td>
                    {advanced && <>
                      <td className="px-2 py-1 text-gray-700">{v}</td>
                      <td className="px-2 py-1 text-gray-700">{toSigned(v)}</td>
                      <td className="px-2 py-1 text-gray-500 text-xs">{toBinary(v)}</td>
                    </>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeTab === 'stack' && (
        <>
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs text-gray-500">
              SP = {hex(regs.SP)} &nbsp;|&nbsp; Highest address at top
            </div>
            <AdvancedToggle value={advanced} onChange={setAdvanced} />
          </div>
          <div className="h-72 overflow-auto border rounded">
            <table className="w-full text-sm">
              <MemTableHead advanced={advanced} />
              <tbody className="font-mono">
                {[...stackMem].reverse().map((v, i) => {
                  const addr = STACK_VIEW_BASE + STACK_VIEW_LEN - 1 - i;
                  const isSP = addr === (regs.SP & 0x0fff);
                  return (
                    <tr key={addr} className={isSP ? 'bg-blue-50 font-semibold' : 'odd:bg-gray-50'}>
                      <td className="px-2 py-1 whitespace-nowrap">
                        {isSP && <span className="text-blue-500 mr-1">→</span>}
                        {hex(addr)}
                      </td>
                      <td className="px-2 py-1">
                        <input
                          key={`stack:${addr}:${v}`}
                          className="w-full bg-transparent outline-none border-b border-dashed focus:border-blue-400"
                          defaultValue={hex(v)}
                          onBlur={(e) => writeMemory(addr, parseHex(e.target.value))}
                          onKeyDown={(e) => { if (e.key === 'Enter') { writeMemory(addr, parseHex((e.target as HTMLInputElement).value)); (e.target as HTMLInputElement).blur(); } }}
                        />
                      </td>
                      {advanced && <>
                        <td className="px-2 py-1 text-gray-700">{v}</td>
                        <td className="px-2 py-1 text-gray-700">{toSigned(v)}</td>
                        <td className="px-2 py-1 text-gray-500 text-xs">{toBinary(v)}</td>
                      </>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
