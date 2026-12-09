import React, { useState } from 'react';
import { BastionGameApp } from './game/ui/BastionGameApp';
import PlannerApp from './planner/PlannerApp';

export default function App() {
  const [mode, setMode] = useState<'game' | 'planner'>('game');

  if (mode === 'planner') {
    return (
      <div>
        <div className="bg-amber-500 text-slate-950 px-3 py-2 flex items-center justify-between text-xs font-extrabold sticky top-0 z-50">
          <span>Режим Планировщика (GameDev Agent Studio)</span>
          <button
            onClick={() => setMode('game')}
            className="px-3 py-1 rounded-lg bg-slate-950 text-amber-300 font-bold"
          >
            ⚔️ Вернуться в игру Bastion Chronicles
          </button>
        </div>
        <PlannerApp />
      </div>
    );
  }

  return <BastionGameApp onOpenPlannerStudio={() => setMode('planner')} />;
}
