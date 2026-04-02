import React, { useState } from 'react';
import { useEmuStore } from '../../state/useEmuStore';

const hex  = (v: number, digits = 4) => `0x${v.toString(16).padStart(digits, '0').toUpperCase()}`;
const parseHex = (s: string): number => {
  const n = parseInt(s.trim().replace(/^0x/i, ''), 16);
  return (Number.isNaN(n) ? 0 : n) & 0xffff;
};
const toSigned   = (v: number) => v >= 0x8000 ? v - 0x10000 : v;
const toBinary   = (v: number) => v.toString(2).padStart(16, '0');

export const RegsMemPanel: React.FC = () => {
  const mem       = useEmuStore((s) => s.memorySlice);
  const writeMemory = useEmuStore((s) => s.writeMemory);
  const base      = useEmuStore((s) => s.memoryBase);
  const setBase   = useEmuStore((s) => s.setMemoryBase);
  const pagePrev  = useEmuStore((s) => s.pagePrev);
  const pageNext  = useEmuStore((s) => s.pageNext);

  const [advanced, setAdvanced] = useState(false);

  return (
    <div className="p-3 text-md">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-semibold">Memory</h2>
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
          <button
            className={`px-2 py-1 border rounded text-xs ${advanced ? 'bg-blue-500 text-white border-blue-500' : 'bg-white hover:bg-gray-50'}`}
            onClick={() => setAdvanced(a => !a)}
          >
            Advanced
          </button>
        </div>
      </div>

      <div className="h-96 overflow-auto border rounded">
        <table className="w-full text-sm">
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
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        writeMemory(base + i, parseHex((e.target as HTMLInputElement).value));
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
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
    </div>
  );
};
