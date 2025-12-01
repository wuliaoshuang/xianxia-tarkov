
import React, { useState, useEffect } from 'react';
import { PlayerState, GameItem } from '../types';
import { RANKS } from '../constants';
import { getRarityColorClass } from '../utils/itemHelper';

interface UserProfileProps {
  player: PlayerState;
  onMoveItem: (itemIndex: number, from: 'inventory' | 'warehouse') => void;
  onSellItem: (itemIndex: number) => void;
  onStartAdventure: () => void;
  onEnterCultivation: () => void; // New prop
}

const UserProfile: React.FC<UserProfileProps> = ({ 
    player, onMoveItem, onSellItem, onStartAdventure, onEnterCultivation
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  // Show result message if last action had a result
  useEffect(() => {
      if ((player as any).lastBreakthroughResult) {
          setFeedback((player as any).lastBreakthroughResult.msg);
          const timer = setTimeout(() => setFeedback(null), 3000);
          return () => clearTimeout(timer);
      }
  }, [player]);

  const isBottleneck = player.exp >= player.maxExp;
  const expPercent = Math.min(100, (player.exp / player.maxExp) * 100);
  
  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 p-6 flex flex-col relative">
      
      {/* FEEDBACK TOAST */}
      {feedback && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-slate-800 border border-jade-500 text-white px-6 py-3 rounded shadow-2xl animate-fade-in font-bold">
            {feedback}
        </div>
      )}

      {/* Header Info */}
      <header className="flex flex-col md:flex-row justify-between items-stretch bg-slate-800 p-6 rounded-lg border border-slate-700 shadow-lg mb-6 gap-6">
        <div className="flex items-center gap-4">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center border-2 text-3xl font-serif relative transition-all ${isBottleneck ? 'bg-red-900/20 border-red-500 text-red-500 animate-pulse shadow-[0_0_15px_rgba(239,68,68,0.5)]' : 'bg-jade-900 border-jade-500 text-jade-400'}`}>
                {isBottleneck ? '瓶' : '道'}
            </div>
            <div className="flex-1">
                <h1 className="text-2xl font-serif font-bold text-white mb-1 flex items-center gap-2">
                    {player.name}
                    {isBottleneck && <span className="text-xs bg-red-900 text-red-200 px-2 py-0.5 rounded border border-red-500 animate-pulse">瓶颈期</span>}
                </h1>
                <p className="text-jade-400 font-bold">{player.rank}</p>
                <div className="mt-2 w-full md:w-64 bg-slate-900 h-4 rounded-full overflow-hidden border border-slate-700 relative group cursor-help">
                    <div className={`h-full transition-all duration-500 ${isBottleneck ? 'bg-red-500' : 'bg-jade-500'}`} style={{ width: `${expPercent}%` }}></div>
                    <div className="absolute inset-0 flex items-center justify-center text-[10px] text-white font-mono drop-shadow-md">
                        {player.exp} / {player.maxExp} (修为)
                    </div>
                </div>
            </div>
        </div>

        {/* Action Panel: Main Buttons */}
        <div className="flex flex-col gap-2 justify-center min-w-[200px]">
             <button 
                onClick={onEnterCultivation}
                className={`w-full py-2 font-bold rounded shadow-lg border transition-all flex items-center justify-center gap-2 ${
                    isBottleneck 
                    ? 'bg-red-900/80 hover:bg-red-800 border-red-500 text-red-100 animate-pulse' 
                    : 'bg-indigo-700 hover:bg-indigo-600 border-indigo-500 text-white'
                }`}
             >
                 <span className="text-xl">🧘‍♂️</span>
                 {isBottleneck ? "前往静室突破" : "前往静室修炼"}
             </button>
            <div className="flex justify-between text-xs text-slate-500 px-1 mt-1">
                <span>气血: {player.hp}/{player.maxHp}</span>
                <span>灵力: {player.qi}/{player.maxQi}</span>
            </div>
        </div>
      </header>

      {/* Main Content: Storage Management */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 min-h-0">
        
        {/* Left: Backpack (Inventory) */}
        <div className="bg-slate-800/50 rounded-lg border border-slate-700 flex flex-col overflow-hidden">
            <div className="p-4 bg-slate-800 border-b border-slate-700 flex justify-between items-center">
                <h3 className="font-bold text-jade-100 flex items-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                    随身储物袋
                </h3>
                <span className="text-xs font-mono text-slate-400">{player.inventory.length}/{player.maxInventory}</span>
            </div>
            <div className="flex-1 p-4 overflow-y-auto">
                {player.inventory.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-slate-600 italic text-sm">
                        空空如也，准备点物资再出发吧
                    </div>
                ) : (
                    <div className="space-y-2">
                        {player.inventory.map((item, idx) => (
                            <div key={item.id} className={`flex justify-between items-center bg-slate-700/50 p-2 rounded border hover:border-jade-500 transition-colors group ${getRarityColorClass(item.rarity, 'border')}`}>
                                <div className="flex flex-col">
                                    <span className={`${getRarityColorClass(item.rarity, 'text')} text-sm font-bold`}>{item.name}</span>
                                    <span className="text-xs text-yellow-600/80 font-mono">❖ {item.value}</span>
                                </div>
                                <div className="flex gap-2">
                                    <button 
                                        onClick={() => onMoveItem(idx, 'inventory')}
                                        className="text-xs bg-slate-600 hover:bg-slate-500 px-2 py-1 rounded text-white"
                                        title="存入仓库"
                                    >
                                        存入
                                    </button>
                                    <button 
                                        onClick={() => onSellItem(idx)}
                                        className="text-xs bg-red-900/50 hover:bg-red-700 border border-red-800 px-2 py-1 rounded text-red-200"
                                        title={`出售换取 ${item.value} 灵石`}
                                    >
                                        售出
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>

        {/* Right: Warehouse */}
        <div className="bg-slate-800/50 rounded-lg border border-slate-700 flex flex-col overflow-hidden">
            <div className="p-4 bg-slate-800 border-b border-slate-700 flex justify-between items-center">
                <h3 className="font-bold text-purple-100 flex items-center gap-2">
                     <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
                    宗门洞府仓库
                </h3>
                <span className="text-xs font-mono text-slate-400 flex items-center gap-2">
                    <span className="text-yellow-500">❖ {player.spiritStones}</span>
                    <span>{player.warehouse.length}/{player.maxWarehouse}</span>
                </span>
            </div>
             <div className="flex-1 p-4 overflow-y-auto bg-slate-900/30">
                {player.warehouse.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-slate-600 italic text-sm">
                        仓库空空，家徒四壁
                    </div>
                ) : (
                    <div className="grid grid-cols-2 gap-2">
                        {player.warehouse.map((item, idx) => (
                            <div key={item.id} className={`flex justify-between items-center bg-slate-800 p-2 rounded border hover:border-purple-500 transition-colors group ${getRarityColorClass(item.rarity, 'border')}`}>
                                <span className={`${getRarityColorClass(item.rarity, 'text')} text-sm truncate mr-2`}>{item.name}</span>
                                <div className="flex gap-1">
                                    <button 
                                        onClick={() => onMoveItem(idx, 'warehouse')}
                                        className="text-xs bg-slate-600 hover:bg-slate-500 px-2 py-1 rounded text-white whitespace-nowrap"
                                        title="取出"
                                    >
                                        取
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>

      </div>

      {/* Footer Actions */}
      <footer className="mt-6 flex justify-center shrink-0">
        <button 
            onClick={onStartAdventure}
            className="px-12 py-4 bg-gradient-to-r from-jade-700 to-jade-500 hover:from-jade-600 hover:to-jade-400 text-white text-xl font-bold font-serif rounded shadow-lg shadow-jade-900/50 border border-jade-400 transform hover:scale-105 transition-all"
        >
            前往秘境探索
        </button>
      </footer>
    </div>
  );
};

export default UserProfile;
