
import React, { useEffect, useRef, useState } from 'react';
import { PlayerState, LogEntry, GameItem } from '../types';
import { getRarityColorClass } from '../utils/itemHelper';

interface GameInterfaceProps {
  player: PlayerState;
  mapName: string;
  logs: LogEntry[];
  streamingText: string;
  suggestedActions: string[];
  onAction: (action: string) => void;
  envStatus: string;
  isProcessing: boolean;
  canExtract: boolean;
  onExtract: () => void;
  // Looting props
  pendingLoot: GameItem[];
  onLootItem: (index: number) => void;
  onLootAll: () => void; // New Prop
  onIgnoreLoot: () => void;
  onDropItem: (index: number) => void;
}

const getHealthStatus = (hp: number, maxHp: number) => {
    const pct = hp / maxHp;
    if (hp <= 0) return { label: '已死亡', color: 'text-red-700', icon: '💀', animate: '' };
    if (pct < 0.2) return { label: '濒死', color: 'text-red-600', icon: '🆘', animate: 'animate-pulse' };
    if (pct < 0.4) return { label: '重伤', color: 'text-red-500', icon: '🩸', animate: '' };
    if (pct < 0.7) return { label: '轻伤', color: 'text-yellow-500', icon: '🩹', animate: '' };
    return { label: '健康', color: 'text-jade-400', icon: '✨', animate: '' };
}

const getEnvStatusDisplay = (status: string) => {
    switch (status) {
        case 'Combat': return { label: '激战中', color: 'text-red-500', bg: 'bg-red-900/30', border: 'border-red-500/50', icon: '⚔️', animate: 'animate-pulse' };
        case 'Danger': return { label: '危机四伏', color: 'text-orange-500', bg: 'bg-orange-900/30', border: 'border-orange-500/50', icon: '⚠️', animate: '' };
        case 'Mysterious': return { label: '诡异莫测', color: 'text-purple-500', bg: 'bg-purple-900/30', border: 'border-purple-500/50', icon: '🔮', animate: 'animate-pulse' };
        default: return { label: '暂且安宁', color: 'text-emerald-400', bg: 'bg-emerald-900/30', border: 'border-emerald-500/50', icon: '🍃', animate: '' };
    }
}

const GameInterface: React.FC<GameInterfaceProps> = ({
  player,
  mapName,
  logs,
  streamingText,
  suggestedActions,
  onAction,
  envStatus,
  isProcessing,
  canExtract,
  onExtract,
  pendingLoot,
  onLootItem,
  onLootAll,
  onIgnoreLoot,
  onDropItem
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showBag, setShowBag] = useState(false);
  const [customInput, setCustomInput] = useState("");
  
  // Mobile Backpack State
  const [selectedBagItemIndex, setSelectedBagItemIndex] = useState<number | null>(null);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, streamingText]);

  const handleSubmitCustomAction = (e: React.FormEvent) => {
      e.preventDefault();
      if (!customInput.trim() || isProcessing) return;
      onAction(customInput);
      setCustomInput("");
  };

  const handleDropConfirm = () => {
      if (selectedBagItemIndex !== null) {
          // Direct drop without confirmation window to ensure responsiveness
          onDropItem(selectedBagItemIndex);
          setSelectedBagItemIndex(null);
      }
  };

  const healthStatus = getHealthStatus(player.hp, player.maxHp);
  const envDisplay = getEnvStatusDisplay(envStatus);

  return (
    <div className="flex flex-col h-full max-h-screen overflow-hidden bg-slate-900 text-slate-200 relative">
      
      {/* --- MODAL: Backpack GUI (Mobile Friendly) --- */}
      {showBag && (
          <div className="absolute inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
              <div className="bg-slate-800 border border-jade-600 rounded-lg shadow-2xl max-w-md w-full h-[80vh] flex flex-col">
                  {/* Header */}
                  <div className="flex justify-between items-center p-4 border-b border-slate-700">
                      <h3 className="text-jade-400 font-serif font-bold text-xl">储物袋</h3>
                      <button onClick={() => setShowBag(false)} className="text-slate-400 hover:text-white px-2 text-xl" type="button">✕</button>
                  </div>
                  
                  {/* Grid Area */}
                  <div className="flex-1 overflow-y-auto p-4">
                    <div className="grid grid-cols-4 gap-3">
                        {Array.from({ length: player.maxInventory }).map((_, idx) => {
                            const item = player.inventory[idx];
                            const isSelected = selectedBagItemIndex === idx;
                            return (
                                <div 
                                    key={idx} 
                                    onClick={() => item && setSelectedBagItemIndex(idx)}
                                    className={`aspect-square rounded border-2 flex flex-col items-center justify-center p-1 relative transition-all cursor-pointer ${
                                        !item ? 'bg-slate-900/50 border-slate-800' :
                                        isSelected ? 'bg-slate-700 border-white ring-2 ring-jade-400 z-10' :
                                        `bg-slate-800 ${getRarityColorClass(item.rarity, 'border')}`
                                    }`}
                                >
                                    {item ? (
                                        <span className={`text-[10px] md:text-xs text-center break-words leading-tight ${getRarityColorClass(item.rarity, 'text')}`}>
                                            {item.name}
                                        </span>
                                    ) : (
                                        <span className="text-slate-700 text-xs">空</span>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                  </div>

                  {/* Detail & Action Area (Bottom Panel) */}
                  <div className="p-4 bg-slate-900 border-t border-jade-900 h-48 flex flex-col">
                      {selectedBagItemIndex !== null && player.inventory[selectedBagItemIndex] ? (
                          <>
                            <div className="flex justify-between items-start mb-2">
                                <h4 className={`font-bold ${getRarityColorClass(player.inventory[selectedBagItemIndex].rarity, 'text')}`}>
                                    {player.inventory[selectedBagItemIndex].name}
                                </h4>
                                <span className="text-yellow-500 font-mono text-sm">❖ {player.inventory[selectedBagItemIndex].value}</span>
                            </div>
                            <p className="text-slate-400 text-xs mb-4 overflow-y-auto flex-1">
                                {player.inventory[selectedBagItemIndex].description}
                            </p>
                            <div className="flex gap-2">
                                <button 
                                    onClick={handleDropConfirm}
                                    type="button"
                                    className="flex-1 bg-red-900/80 text-red-200 border border-red-700 py-2 rounded hover:bg-red-800 active:bg-red-900 transition-colors"
                                >
                                    丢弃
                                </button>
                                <button 
                                    onClick={() => setSelectedBagItemIndex(null)}
                                    type="button"
                                    className="flex-1 bg-slate-700 text-white border border-slate-600 py-2 rounded hover:bg-slate-600"
                                >
                                    取消
                                </button>
                            </div>
                          </>
                      ) : (
                          <div className="h-full flex items-center justify-center text-slate-600 text-sm italic">
                              点击物品查看详情
                          </div>
                      )}
                      <div className="mt-2 text-right text-xs text-slate-500 font-mono">
                          容量: {player.inventory.length} / {player.maxInventory}
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* HEADER */}
      <header className="flex justify-between items-center p-3 md:p-4 bg-slate-800 border-b border-slate-700 shadow-md z-10 shrink-0">
        <div className="flex flex-col">
            <h2 className="text-lg font-bold text-jade-100 font-serif tracking-widest">{player.name}</h2>
            <div className="flex items-center gap-2">
                <p className="text-xs text-slate-400">{player.rank}</p>
                <span className="text-xs font-mono text-yellow-500 border border-yellow-900/50 bg-yellow-900/10 px-1 rounded">
                    ❖ {player.spiritStones}
                </span>
            </div>
        </div>
        
        <div className="flex gap-4 text-sm font-mono">
            <div className="flex flex-col items-end">
                <span className="text-red-400 font-bold text-xs">气血 {player.hp}/{player.maxHp}</span>
                <div className="w-16 md:w-24 h-1.5 bg-slate-700 mt-1 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500 transition-all duration-500" style={{ width: `${Math.max(0, (player.hp / player.maxHp) * 100)}%` }} />
                </div>
            </div>
            <div className="flex flex-col items-end">
                <span className="text-blue-400 font-bold text-xs">灵力 {player.qi}/{player.maxQi}</span>
                <div className="w-16 md:w-24 h-1.5 bg-slate-700 mt-1 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 transition-all duration-500" style={{ width: `${Math.max(0, (player.qi / player.maxQi) * 100)}%` }} />
                </div>
            </div>
        </div>
      </header>

      {/* STATUS DASHBOARD */}
      <div className="px-4 pt-2 max-w-3xl mx-auto w-full shrink-0">
         <div className={`w-full bg-slate-900/80 border ${envDisplay.border} rounded-lg p-3 grid grid-cols-3 gap-2 shadow-lg backdrop-blur-sm transition-colors duration-500`}>
            
            {/* Location */}
            <div className="flex flex-col items-center justify-center border-r border-slate-700/50 relative overflow-hidden">
                <span className="text-[10px] text-slate-500 uppercase tracking-widest z-10">当前位置</span>
                <div className="flex items-center gap-1 text-slate-200 font-serif font-bold truncate max-w-full px-1 z-10">
                     <svg className="w-4 h-4 text-jade-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                     <span className="truncate text-sm md:text-base">{mapName}</span>
                </div>
            </div>

            {/* Environment */}
            <div className={`flex flex-col items-center justify-center border-r border-slate-700/50 rounded ${envDisplay.bg}`}>
                <span className="text-[10px] text-slate-400 uppercase tracking-widest opacity-80">环境状态</span>
                <div className={`flex items-center gap-1 font-bold text-base md:text-lg font-serif ${envDisplay.color} ${envDisplay.animate}`}>
                    <span>{envDisplay.icon}</span>
                    <span>{envDisplay.label}</span>
                </div>
            </div>

            {/* Body Status */}
            <div className="flex flex-col items-center justify-center">
                 <span className="text-[10px] text-slate-500 uppercase tracking-widest">身体状况</span>
                 <div className={`flex items-center gap-1 font-bold text-base md:text-lg font-serif ${healthStatus.color} ${healthStatus.animate}`}>
                    <span>{healthStatus.icon}</span>
                    <span>{healthStatus.label}</span>
                 </div>
            </div>
        </div>
      </div>

      {/* MAIN LOG */}
      <main className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide relative" ref={scrollRef}>
        <div className="max-w-3xl mx-auto space-y-4 pb-4">
            {logs.map((log) => (
                <div key={log.id} className={`p-3 rounded-lg border-l-2 animate-fade-in text-sm md:text-base ${
                    log.type === 'combat' ? 'border-red-500 bg-red-900/10' :
                    log.type === 'loot' ? 'border-yellow-500 bg-yellow-900/10' :
                    'border-slate-600 bg-slate-800/40'
                }`}>
                    <p className="font-serif leading-relaxed text-slate-100 whitespace-pre-wrap text-justify">
                        {log.text}
                    </p>
                    {log.type !== 'narrative' && <span className="text-[10px] text-slate-500 mt-1 block text-right font-mono opacity-50">{log.timestamp}</span>}
                </div>
            ))}
            
            {streamingText && (
                <div className="p-3 rounded-lg border-l-2 border-jade-500/50 bg-jade-900/5 shadow-[0_0_10px_rgba(74,222,128,0.05)]">
                     <p className="font-serif leading-relaxed text-slate-300 whitespace-pre-wrap text-justify animate-pulse text-sm md:text-base">
                        {streamingText}
                        <span className="inline-block w-1.5 h-4 bg-jade-500 ml-1 align-middle animate-bounce"></span>
                    </p>
                </div>
            )}

            {isProcessing && !streamingText && (
                <div className="flex items-center space-x-2 text-jade-400 animate-pulse p-4 justify-center">
                    <span className="text-xs font-mono">天道推演中...</span>
                </div>
            )}
        </div>
      </main>

      {/* --- LOOT WIDGET (IMPROVED) --- */}
      {pendingLoot.length > 0 && (
          <div className="absolute bottom-[240px] md:bottom-[200px] left-0 right-0 z-20 px-4 pointer-events-none">
              <div className="max-w-3xl mx-auto bg-slate-900/95 border border-yellow-600 rounded-lg p-3 shadow-2xl pointer-events-auto backdrop-blur-sm animate-fade-in flex flex-col gap-2">
                  <div className="flex justify-between items-center border-b border-slate-700 pb-2">
                      <div className="flex items-center gap-2">
                          <h4 className="text-yellow-500 text-sm font-bold uppercase tracking-widest">发现物资</h4>
                          <span className={`text-[10px] font-mono px-1 rounded border ${
                              player.inventory.length >= player.maxInventory 
                                ? 'text-red-400 border-red-500 bg-red-900/30' 
                                : 'text-slate-400 border-slate-600 bg-slate-800'
                          }`}>
                              背包: {player.inventory.length}/{player.maxInventory}
                          </span>
                      </div>
                      <div className="flex gap-2">
                        <button 
                            onClick={onLootAll} 
                            className="bg-jade-700 hover:bg-jade-600 text-white text-xs px-2 py-1 rounded border border-jade-500 shadow transition-colors font-bold"
                            type="button"
                        >
                            全部拾取
                        </button>
                        <button 
                            onClick={onIgnoreLoot} 
                            className="text-xs text-slate-400 hover:text-white underline decoration-slate-600" 
                            type="button"
                        >
                            全部忽略
                        </button>
                      </div>
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                      {pendingLoot.map((item, idx) => (
                          <button 
                            key={item.id}
                            onClick={() => onLootItem(idx)}
                            className={`flex items-center gap-1 bg-slate-800 hover:bg-slate-700 border px-3 py-2 rounded text-xs transition-colors group ${getRarityColorClass(item.rarity, 'border')}`}
                            type="button"
                          >
                              <span className={`${getRarityColorClass(item.rarity, 'text')} group-hover:underline`}>{item.name}</span>
                              <span className="text-yellow-500/50 text-[10px] ml-1">❖{item.value}</span>
                          </button>
                      ))}
                  </div>
              </div>
          </div>
      )}

      {/* FOOTER CONTROLS */}
      <footer className="bg-slate-800 border-t border-slate-700 p-3 z-30 shrink-0">
        <div className="max-w-3xl mx-auto flex flex-col gap-3">
            
            {/* Action Grid */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {suggestedActions.map((action, idx) => (
                    <button
                        key={idx}
                        onClick={() => onAction(action)}
                        disabled={isProcessing}
                        className="flex-shrink-0 px-3 py-2 bg-slate-700 hover:bg-slate-600 active:bg-slate-800 text-sm rounded border border-slate-600 transition-colors disabled:opacity-50 whitespace-nowrap"
                        type="button"
                    >
                        {action}
                    </button>
                ))}
                
                {/* Fallbacks */}
                {!suggestedActions.length && !isProcessing && (
                    <button onClick={() => onAction("随机探索")} className="flex-shrink-0 px-3 py-2 border border-slate-600 text-slate-400 text-sm rounded hover:bg-slate-700" type="button">
                        四处看看
                    </button>
                )}
            </div>

            {/* Extraction Button */}
            {canExtract && (
                <button 
                    onClick={onExtract}
                    disabled={isProcessing}
                    className="w-full py-2 bg-jade-700 hover:bg-jade-600 text-white font-bold tracking-widest uppercase rounded shadow-[0_0_15px_rgba(74,222,128,0.3)] animate-pulse border border-jade-400 disabled:opacity-50"
                    type="button"
                >
                    激活传送阵 (撤离)
                </button>
            )}

            {/* Input & Tools Bar - RESIZED LARGER */}
            <div className="flex gap-2 h-12">
                 <button 
                    onClick={() => setShowBag(true)}
                    className="shrink-0 w-14 bg-slate-700 border border-slate-600 rounded flex items-center justify-center text-slate-300 hover:bg-slate-600 hover:text-jade-400 transition-colors relative"
                    title="背包"
                    type="button"
                 >
                     <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                     <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-bold">
                        {player.inventory.length}
                     </span>
                 </button>

                 <form onSubmit={handleSubmitCustomAction} className="flex-1 flex gap-2">
                     <input 
                        type="text" 
                        value={customInput}
                        onChange={(e) => setCustomInput(e.target.value)}
                        placeholder="输入行动..."
                        disabled={isProcessing}
                        className="flex-1 bg-slate-900 border border-slate-600 rounded px-4 text-base text-slate-200 focus:outline-none focus:border-jade-500 placeholder-slate-600"
                     />
                     <button 
                        type="submit"
                        disabled={!customInput.trim() || isProcessing}
                        className="px-5 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-jade-400 font-bold text-sm rounded border border-slate-600"
                     >
                        发送
                     </button>
                 </form>
            </div>
        </div>
      </footer>
    </div>
  );
};

export default GameInterface;
