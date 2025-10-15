import React from 'react';
import { useEmuStore } from '../../state/useEmuStore';

export const RegsMemPanel: React.FC = () => {
  const regs = useEmuStore((s) => s.regs);
  const mem = useEmuStore((s) => s.memorySlice);
  const writeMemory = useEmuStore((s) => s.writeMemory);
  const base = useEmuStore((s) => s.memoryBase);
  const setBase = useEmuStore((s) => s.setMemoryBase);
  const pagePrev = useEmuStore((s) => s.pagePrev);
  const pageNext = useEmuStore((s) => s.pageNext);

  const onEdit = (index: number, value: string) => {
    const trimmed = value.trim();
    const num = parseInt(trimmed, 16);
    if (Number.isNaN(num)) return;
    writeMemory(base + index, num & 0xffff);
  };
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
              onChange={(e) => {
                const v = parseInt(e.target.value, 16);
                if (!Number.isNaN(v)) setBase(v);
              }}
            />
          </div>
          <button className="px-2 py-1 border rounded" onClick={pageNext}>+0x40</button>
        </div>
      </div>
      <div className="h-96 overflow-auto border rounded">
        <table className="w-full text-md">
          <tbody>
            {mem.map((v, i) => (
              <tr key={i} className="odd:bg-gray-50">
                <td className="px-2 py-1 w-16">{(base + i).toString(16).padStart(4, '0')}</td>
                <td className="px-2 py-1">
                  <input
                    key={`${base + i}:${v}`}
                    className="w-full bg-transparent outline-none border-b border-dashed focus:border-blue-400"
                    defaultValue={v.toString(16).padStart(4, '0')}
                    onBlur={(e) => onEdit(i, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onEdit(i, (e.target as HTMLInputElement).value);
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};


