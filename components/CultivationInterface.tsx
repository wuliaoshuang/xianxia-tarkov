
import React, { useState, useEffect } from 'react';
import { PlayerState, GameItem } from '../types';
import { RANKS } from '../constants';
import { getRarityColorClass } from '../utils/itemHelper';
import { calculateItemExp, calculateBreakthroughBonus } from '../utils/cultivationHelper';

interface CultivationInterfaceProps {
  player: PlayerState;
  onMeditate: (cost: number) => void;
  onCultivate: (itemIndex: number, from: 'inventory' | 'warehouse') => void;
  onBreakthrough: (assistItemIndex: number | null, from: 'inventory' | 'warehouse') => void;
  onExit: () => void;
}

type Tab = 'meditate' | 'refine' | 'breakthrough';

const CultivationInterface: React.FC<CultivationInterfaceProps> = ({ 
    player, onMeditate, onCultivate, onBreakthrough, onExit 
}) => {
  const [activeTab, setActiveTab] = useState<Tab>('meditate');
  const [elderMessage, setElderMessage] = useState("大道三千，殊途同归。今日你想修习什么？");
  const [selectedItem, setSelectedItem] = useState<{item: GameItem, index: number, from: 'inventory' | 'warehouse'} | null>(null);
  const [selectedAssistItem, setSelectedAssistItem] = useState<{item: GameItem, index: number, from: 'inventory' | 'warehouse'} | null>(null);

  const isBottleneck = player.exp >= player.maxExp;

  // Sync tab with bottleneck state
  useEffect(() => {
      if (isBottleneck) {
          setActiveTab('breakthrough');
          setElderMessage("你的气息浮动，已至瓶颈。速速准备突破，莫要耽误了机缘！");
      }
  }, [isBottleneck]);

  // Feedback from props (PlayerState updates)
  useEffect(() => {
     if (player.lastBreakthroughResult) {
         if (player.lastBreakthroughResult.success) {
             setElderMessage("善！大善！吾宗又添一位英才！");
         } else {
             setElderMessage("唉...天道无情。且修养生息，来日方长。");
         }
     }
  }, [player.lastBreakthroughResult]);

  const handleRefine = () => {
      if (!selectedItem) return;
      onCultivate(selectedItem.index, selectedItem.from);
      setElderMessage(`炼化了${selectedItem.item.name}，取其精华，去其糟粕。`);
      setSelectedItem(null);
  };

  const handleMeditateClick = (cost: number) => {
      if (player.spiritStones < cost) {
          setElderMessage("囊中羞涩，如何支撑法阵运转？去赚些灵石再来吧。");
          return;
      }
      if (isBottleneck) {
          setElderMessage("瓶颈在前，单纯打坐已无益处，必须寻求突破！");
          return;
      }
      onMeditate(cost);
      setElderMessage(cost > 50 ? "灵气如龙，灌注全身！此番修行当真畅快！" : "聚沙成塔，积少成多。修行贵在坚持。");
  };

  const handleAttemptBreakthrough = () => {
      onBreakthrough(selectedAssistItem ? selectedAssistItem.index : null, selectedAssistItem ? selectedAssistItem.from : 'inventory');
  };

  // Calculations for display
  const currentRankBaseChance = (RANKS[player.level] as any).baseChance || 0.5;
  const assistBonus = selectedAssistItem ? calculateBreakthroughBonus(selectedAssistItem.item) : 0;
  const totalChance = Math.min(1, currentRankBaseChance + assistBonus);

  return (
    <div className="min-h-screen bg-slate-950 p-4 flex flex-col md:flex-row gap-4 text-slate-200">
      
      {/* LEFT PANEL: ELDER NPC & STATUS */}
      <div className="w-full md:w-1/3 bg-slate-900 border border-slate-800 rounded-lg p-6 flex flex-col shadow-2xl relative overflow-hidden">
          {/* Decorative BG */}
          <div className="absolute inset-0 opacity-10 pointer-events-none bg-[radial-gradient(circle_at_50%_120%,rgba(16,185,129,0.4),transparent)]"></div>
          
          <div className="flex flex-col items-center mb-8 relative z-10">
              <div className="w-24 h-24 rounded-full bg-slate-800 border-2 border-jade-600 flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
                  <span className="text-5xl filter grayscale-[0.2]">🧙‍♂️</span>
              </div>
              <h2 className="text-2xl font-serif font-bold text-jade-400">传功长老</h2>
              <p className="text-slate-500 text-xs tracking-widest">“静心，凝神，抱元守一”</p>
          </div>

          <div className="bg-slate-950/80 border-l-2 border-jade-600 p-4 rounded mb-8 min-h-[80px] flex items-center relative z-10">
              <p className="text-slate-300 font-serif italic leading-relaxed">"{elderMessage}"</p>
          </div>

          <div className="mt-auto space-y-4 relative z-10">
              <div className="bg-slate-800 p-3 rounded border border-slate-700">
                  <div className="flex justify-between items-end mb-1">
                      <span className="text-sm text-slate-400">当前境界</span>
                      <span className="text-jade-300 font-bold font-serif">{player.rank}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                      <div className={`h-full ${isBottleneck ? 'bg-red-500 animate-pulse' : 'bg-jade-500'}`} style={{ width: `${Math.min(100, (player.exp / player.maxExp)*100)}%` }}></div>
                  </div>
                  <div className="text-xs text-right mt-1 font-mono text-slate-500">{player.exp} / {player.maxExp}</div>
              </div>

              <button 
                onClick={onExit}
                className="w-full py-3 border border-slate-600 text-slate-400 hover:text-white hover:border-slate-400 rounded transition-colors uppercase text-sm tracking-widest"
              >
                  离开静室
              </button>
          </div>
      </div>

      {/* RIGHT PANEL: ACTIONS */}
      <div className="flex-1 bg-slate-900 border border-slate-800 rounded-lg flex flex-col shadow-2xl overflow-hidden relative">
          
          {/* TABS */}
          <div className="flex border-b border-slate-800">
              <button 
                  onClick={() => { setActiveTab('meditate'); setElderMessage("气沉丹田，心无杂念。"); }}
                  className={`flex-1 py-4 font-bold text-lg tracking-widest transition-colors ${
                      activeTab === 'meditate' ? 'bg-slate-800 text-jade-400 border-b-2 border-jade-500' : 'text-slate-600 hover:text-slate-400'
                  }`}
              >
                  打坐纳气
              </button>
              <button 
                  onClick={() => { setActiveTab('refine'); setElderMessage("万物皆有灵，炼化可为己用。"); }}
                  className={`flex-1 py-4 font-bold text-lg tracking-widest transition-colors ${
                      activeTab === 'refine' ? 'bg-slate-800 text-blue-400 border-b-2 border-blue-500' : 'text-slate-600 hover:text-slate-400'
                  }`}
              >
                  炼化宝物
              </button>
              <button 
                  onClick={() => { setActiveTab('breakthrough'); setElderMessage(isBottleneck ? "时不我待，放手一搏！" : "时机未到，不可强求。"); }}
                  className={`flex-1 py-4 font-bold text-lg tracking-widest transition-colors ${
                      activeTab === 'breakthrough' ? 'bg-slate-800 text-red-400 border-b-2 border-red-500' : 'text-slate-600 hover:text-slate-400'
                  }`}
              >
                  境界突破
              </button>
          </div>

          {/* CONTENT AREA */}
          <div className="flex-1 p-6 overflow-y-auto bg-slate-950/50">
              
              {/* --- MEDITATE TAB --- */}
              {activeTab === 'meditate' && (
                  <div className="flex flex-col items-center justify-center h-full gap-8">
                      <div className="text-center space-y-2">
                           <h3 className="text-xl text-jade-200 font-serif">聚灵阵法</h3>
                           <p className="text-slate-500 text-sm max-w-md">通过消耗灵石驱动阵法，快速聚集天地灵气灌注己身。此法虽快，但极其耗费财力。</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
                          <button 
                            onClick={() => handleMeditateClick(10)}
                            className="group relative bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-jade-500 rounded-xl p-6 transition-all"
                          >
                              <div className="absolute top-2 right-2 text-xs font-mono text-yellow-500">消耗 10 灵石</div>
                              <div className="text-2xl mb-2">🧘‍♂️</div>
                              <h4 className="font-bold text-lg mb-1 group-hover:text-jade-400">小周天搬运</h4>
                              <p className="text-xs text-slate-400">略微提升修为 (+50 EXP)</p>
                          </button>

                          <button 
                            onClick={() => handleMeditateClick(100)}
                            className="group relative bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-jade-500 rounded-xl p-6 transition-all"
                          >
                              <div className="absolute top-2 right-2 text-xs font-mono text-yellow-500">消耗 100 灵石</div>
                              <div className="text-2xl mb-2">🌀</div>
                              <h4 className="font-bold text-lg mb-1 group-hover:text-jade-400">大周天鲸吞</h4>
                              <p className="text-xs text-slate-400">大幅提升修为 (+500 EXP)</p>
                          </button>
                      </div>
                      <div className="mt-auto text-yellow-600 font-mono text-sm border border-yellow-900/30 bg-yellow-900/10 px-4 py-2 rounded">
                          当前持有灵石: ❖ {player.spiritStones}
                      </div>
                  </div>
              )}

              {/* --- REFINE TAB --- */}
              {activeTab === 'refine' && (
                  <div className="flex h-full gap-4">
                      {/* Item List */}
                      <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                           {player.inventory.length === 0 && player.warehouse.length === 0 && (
                               <div className="text-center text-slate-600 italic mt-10">暂无物品可炼化</div>
                           )}
                           
                           {/* Inventory Section */}
                           {player.inventory.length > 0 && <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 mt-2">随身背包</div>}
                           {player.inventory.map((item, idx) => (
                               <div 
                                    key={item.id}
                                    onClick={() => setSelectedItem({item, index: idx, from: 'inventory'})}
                                    className={`p-3 rounded border cursor-pointer flex justify-between items-center ${
                                        selectedItem?.item.id === item.id 
                                        ? 'bg-blue-900/20 border-blue-500' 
                                        : `bg-slate-800 border-slate-700 hover:border-slate-500`
                                    }`}
                               >
                                   <div className="flex flex-col">
                                        <span className={`${getRarityColorClass(item.rarity, 'text')} font-bold text-sm`}>{item.name}</span>
                                        <span className="text-[10px] text-slate-500">{item.description.slice(0, 20)}...</span>
                                   </div>
                                   <span className="text-blue-400 font-mono text-xs">+{calculateItemExp(item)} EXP</span>
                               </div>
                           ))}

                           {/* Warehouse Section */}
                           {player.warehouse.length > 0 && <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 mt-4">宗门仓库</div>}
                           {player.warehouse.map((item, idx) => (
                               <div 
                                    key={item.id}
                                    onClick={() => setSelectedItem({item, index: idx, from: 'warehouse'})}
                                    className={`p-3 rounded border cursor-pointer flex justify-between items-center ${
                                        selectedItem?.item.id === item.id 
                                        ? 'bg-purple-900/20 border-purple-500' 
                                        : `bg-slate-800 border-slate-700 hover:border-slate-500`
                                    }`}
                               >
                                   <div className="flex flex-col">
                                        <span className={`${getRarityColorClass(item.rarity, 'text')} font-bold text-sm`}>{item.name}</span>
                                        <span className="text-[10px] text-slate-500">{item.description.slice(0, 20)}...</span>
                                   </div>
                                   <span className="text-blue-400 font-mono text-xs">+{calculateItemExp(item)} EXP</span>
                               </div>
                           ))}
                      </div>

                      {/* Detail Panel */}
                      <div className="w-1/3 bg-slate-800 rounded p-4 flex flex-col items-center text-center border border-slate-700">
                          {selectedItem ? (
                              <>
                                <h4 className={`text-lg font-bold mb-2 ${getRarityColorClass(selectedItem.item.rarity, 'text')}`}>{selectedItem.item.name}</h4>
                                <p className="text-slate-400 text-xs mb-6 text-left w-full bg-slate-900 p-2 rounded">{selectedItem.item.description}</p>
                                
                                <div className="mb-6">
                                    <div className="text-slate-500 text-xs uppercase mb-1">预计获得修为</div>
                                    <div className="text-3xl font-mono text-blue-400 font-bold">+{calculateItemExp(selectedItem.item)}</div>
                                </div>

                                <button 
                                    onClick={handleRefine}
                                    className="w-full py-2 bg-blue-700 hover:bg-blue-600 text-white rounded font-bold mt-auto shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                                >
                                    确认炼化
                                </button>
                                <p className="text-[10px] text-red-400 mt-2">注意：炼化后物品将彻底消失</p>
                              </>
                          ) : (
                              <div className="flex items-center justify-center h-full text-slate-600 text-xs">
                                  请选择左侧物品<br/>查看详情
                              </div>
                          )}
                      </div>
                  </div>
              )}

              {/* --- BREAKTHROUGH TAB --- */}
              {activeTab === 'breakthrough' && (
                  <div className="h-full flex flex-col items-center justify-center relative">
                      {!isBottleneck && (
                          <div className="absolute inset-0 bg-slate-900/80 z-20 flex flex-col items-center justify-center backdrop-blur-sm">
                              <span className="text-4xl mb-4">🔒</span>
                              <h3 className="text-xl text-slate-300 font-serif">境界稳固，无需突破</h3>
                              <p className="text-slate-500 mt-2">请先修炼至瓶颈（经验值满）再来尝试。</p>
                          </div>
                      )}

                      <div className="w-full max-w-lg">
                          <div className="flex justify-between items-center mb-6 px-4">
                              <div className="text-center">
                                  <div className="text-xs text-slate-500">当前境界</div>
                                  <div className="text-lg font-bold text-slate-300">{player.rank}</div>
                              </div>
                              <div className="text-2xl text-slate-600">➔</div>
                              <div className="text-center">
                                  <div className="text-xs text-jade-500">下一境界</div>
                                  <div className="text-lg font-bold text-jade-400">{RANKS[player.level + 1]?.name || "已臻化境"}</div>
                              </div>
                          </div>

                          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 mb-6">
                              <label className="block text-sm text-slate-400 mb-3">选择辅助天材地宝 (可选)</label>
                              <select 
                                  className="w-full bg-slate-900 border border-slate-600 rounded p-3 text-sm focus:border-jade-500 outline-none mb-2"
                                  onChange={(e) => {
                                      if(!e.target.value) setSelectedAssistItem(null);
                                      else {
                                          const [src, idx] = e.target.value.split('-');
                                          const index = parseInt(idx);
                                          const list = src === 'inv' ? player.inventory : player.warehouse;
                                          setSelectedItem(null); // Clear other tab selection
                                          setSelectedAssistItem({ item: list[index], index, from: src === 'inv' ? 'inventory' : 'warehouse' });
                                      }
                                  }}
                              >
                                  <option value="">-- 不使用辅助物品 --</option>
                                  {player.inventory.map((item, i) => (
                                      <option key={`inv-${i}`} value={`inv-${i}`}>[背包] {item.name} (+{(calculateBreakthroughBonus(item)*100).toFixed(0)}%)</option>
                                  ))}
                                  {player.warehouse.map((item, i) => (
                                      <option key={`wh-${i}`} value={`wh-${i}`}>[仓库] {item.name} (+{(calculateBreakthroughBonus(item)*100).toFixed(0)}%)</option>
                                  ))}
                              </select>
                              <p className="text-xs text-slate-500">
                                  提示：高品质的丹药或天材地宝能大幅提高突破成功率。
                              </p>
                          </div>

                          <div className="flex items-center justify-between bg-slate-900 rounded p-4 border border-slate-800 mb-8">
                              <span className="text-slate-400">预计成功率</span>
                              <div className="flex items-baseline gap-2">
                                  <span className={`text-4xl font-bold font-mono ${totalChance >= 0.8 ? 'text-green-400' : totalChance >= 0.5 ? 'text-yellow-400' : 'text-red-500'}`}>
                                      {(totalChance * 100).toFixed(0)}%
                                  </span>
                                  {assistBonus > 0 && <span className="text-xs text-jade-500">(+{Math.round(assistBonus*100)}%)</span>}
                              </div>
                          </div>

                          <button 
                              onClick={handleAttemptBreakthrough}
                              disabled={!isBottleneck}
                              className="w-full py-4 bg-gradient-to-r from-red-700 to-orange-700 hover:from-red-600 hover:to-orange-600 text-white font-bold text-xl rounded-lg shadow-[0_0_20px_rgba(185,28,28,0.4)] border border-red-500 transition-all transform active:scale-95"
                          >
                              逆天改命，就在此刻！
                          </button>
                      </div>
                  </div>
              )}
          </div>
      </div>
    </div>
  );
};

export default CultivationInterface;
