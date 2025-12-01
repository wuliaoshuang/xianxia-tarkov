
import React, { useState, useCallback, useRef } from 'react';
import { GamePhase, PlayerState, LogEntry, MapData, AIStateUpdate, StreamResponse, ShopItem, GameItem } from './types';
import { INITIAL_PLAYER_STATE, AVAILABLE_MAPS, RANKS } from './constants';
import * as GeminiService from './services/geminiService';
import GameInterface from './components/GameInterface';
import ShopInterface from './components/ShopInterface';
import CultivationInterface from './components/CultivationInterface'; // Import
import UserProfile from './components/UserProfile';
import { createItem } from './utils/itemHelper';
import { calculateItemExp, calculateBreakthroughBonus } from './utils/cultivationHelper';

export default function App() {
  const [phase, setPhase] = useState<GamePhase>(GamePhase.MENU);
  const [player, setPlayer] = useState<PlayerState>(INITIAL_PLAYER_STATE);
  const [selectedMap, setSelectedMap] = useState<MapData | null>(null);
  
  // Game State
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [streamingText, setStreamingText] = useState<string>(''); // For real-time output
  
  const [suggestedActions, setSuggestedActions] = useState<string[]>([]);
  const [envStatus, setEnvStatus] = useState<string>('Peaceful');
  const [isProcessing, setIsProcessing] = useState(false);
  const [canExtract, setCanExtract] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  
  // Looting System (Objects now)
  const [pendingLoot, setPendingLoot] = useState<GameItem[]>([]);
  
  // Track last player action for intent detection (e.g. auto-pickup)
  const lastPlayerAction = useRef<string>("");

  // Fix: Cache to prevent item duplication: Manual actions vs AI echoes
  // Stores names of items interacted with during the current turn cycle
  const itemInteractionCache = useRef<{ looted: Set<string>, dropped: Set<string> }>({ 
      looted: new Set(), 
      dropped: new Set() 
  });

  // Helper to add logs
  const addLog = useCallback((text: string, type: LogEntry['type'] = 'narrative') => {
    const newLog: LogEntry = {
      id: Date.now().toString() + Math.random().toString(),
      type,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setLogs(prev => [...prev, newLog]);
  }, []);

  // Helper to simplify context for AI
  const getPlayerContext = () => {
      return JSON.stringify({
          hp: player.hp,
          maxHp: player.maxHp,
          qi: player.qi,
          maxQi: player.maxQi,
          spiritStones: player.spiritStones,
          inventory: player.inventory.map(i => i.name),
          isDead: player.hp <= 0
      });
  };

  // Process AI State Update (The JSON part)
  const handleStateUpdate = useCallback((state: AIStateUpdate) => {
    // 1. Logs & External State Updates (Moved outside setPlayer)
    if (state.hp_change < 0) addLog(`受到 ${Math.abs(state.hp_change)} 点伤害!`, 'combat');
    if (state.hp_change > 0) addLog(`恢复 ${state.hp_change} 点气血。`, 'system');
    
    const stoneChange = state.spirit_stones_change || 0;
    if (stoneChange > 0) addLog(`获得灵石: ${stoneChange}`, 'loot');
    if (stoneChange < 0) addLog(`消耗灵石: ${Math.abs(stoneChange)}`, 'loot');

    // Handle additions -> Modified logic for Auto-Looting based on User Action
    if (state.inventory_add && state.inventory_add.length > 0) {
        const newPendingItems: GameItem[] = [];
        const autoLootItems: GameItem[] = [];

        // Determine if the user just tried to pick something up
        // Regex matches "拾取 XXX", "采集 XXX" etc.
        const actionMatch = lastPlayerAction.current.match(/(?:拾取|采集|获取|拿取|收集|采摘|捡起)\s*(.+)/);
        const targetName = actionMatch ? actionMatch[1].trim() : "";

        state.inventory_add.forEach(name => {
            // FIX: Check if manually interacted recently to avoid duplicates
            // If the user already looted or dropped this item via UI in this turn, ignore the AI's echo
            if (itemInteractionCache.current.looted.has(name)) return;
            if (itemInteractionCache.current.dropped.has(name)) return;

            const item = createItem(name);
            
            // Check for match against user intent
            let isMatch = false;
            if (targetName) {
                // Fuzzy match: if action was "Pick up Spirit Stone" and item is "Low Grade Spirit Stone"
                if (name.includes(targetName) || targetName.includes(name)) {
                    isMatch = true;
                }
            }

            if (isMatch) {
                autoLootItems.push(item);
            } else {
                newPendingItems.push(item);
            }
        });

        // Add non-matched items to pending loot widget
        if (newPendingItems.length > 0) {
             setPendingLoot(prevLoot => [...prevLoot, ...newPendingItems]);
        }

        // Auto-loot matched items directly to inventory
        if (autoLootItems.length > 0) {
             setPlayer(prev => {
                if (prev.inventory.length + autoLootItems.length <= prev.maxInventory) {
                    addLog(`已自动拾取: ${autoLootItems.map(i => i.name).join(', ')}`, 'loot');
                    return {
                        ...prev,
                        inventory: [...prev.inventory, ...autoLootItems]
                    };
                } else {
                    addLog("背包已满，无法自动拾取！", 'system');
                    // Fallback to pending loot if full
                    setPendingLoot(prev => [...prev, ...autoLootItems]);
                    return prev;
                }
             });
        }
    }

    // FIX: Clear interaction cache after processing the AI turn
    // This resets the tracking for the next round of interactions
    itemInteractionCache.current.looted.clear();
    itemInteractionCache.current.dropped.clear();

    // 2. Player State Update (Pure)
    setPlayer(prev => {
        let newInv = [...prev.inventory];
        
        // Handle removals (Consumed items)
        if (state.inventory_remove && state.inventory_remove.length > 0) {
            state.inventory_remove.forEach(nameToRemove => {
                // 1. Try Exact Match
                let idx = newInv.findIndex(item => item.name === nameToRemove);
                
                // 2. Try Fuzzy Match (if exact match fails)
                // e.g., AI says "Pill", item is "Healing Pill"
                if (idx === -1) {
                    idx = newInv.findIndex(item => item.name.includes(nameToRemove));
                }
                // 3. Reverse Fuzzy (AI says "Super Pill", item is "Pill" - risky but useful if AI hallucinates adjectives)
                if (idx === -1) {
                    idx = newInv.findIndex(item => nameToRemove.includes(item.name));
                }

                if (idx > -1) {
                    newInv.splice(idx, 1);
                }
            });
        }
        
        const newHp = Math.min(prev.maxHp, Math.max(0, prev.hp + state.hp_change));
        const newQi = Math.min(prev.maxQi, Math.max(0, prev.qi + state.qi_change));
        const newStones = Math.max(0, prev.spiritStones + stoneChange);

        return {
            ...prev,
            hp: newHp,
            qi: newQi,
            spiritStones: newStones,
            inventory: newInv
        };
    });

    setSuggestedActions(state.suggested_actions || ["继续探索"]);
    setEnvStatus(state.environment_status || 'Peaceful');
    setCanExtract(state.is_extraction_available);

    if (state.is_dead) {
        setPhase(GamePhase.RESULT);
        addLog("修仙之路就此终结...", 'system');
    }
  }, [addLog]);

  // Handle the end of a stream
  const handleStreamComplete = (response: StreamResponse) => {
      addLog(response.narrative, 'narrative');
      setStreamingText(''); 
      handleStateUpdate(response.state);
      
      setPlayer(currentPlayer => {
          if (currentPlayer.hp <= 0 && phase !== GamePhase.RESULT) {
              setPhase(GamePhase.RESULT);
          }
          return currentPlayer;
      });
  };

  // --- CORE GAME LOOP TRIGGER ---
  // This extracts the API call logic so it can be called by UI actions (Loot) or Text Input
  const performGameTurn = async (actionText: string) => {
      setIsProcessing(true);
      lastPlayerAction.current = actionText;

      try {
          const result = await GeminiService.sendPlayerAction(
              actionText, 
              getPlayerContext(),
              (partialText) => setStreamingText(partialText)
          );
          handleStreamComplete(result);
      } catch (e) {
          addLog("天道无应答（网络错误或额度耗尽）。", 'system');
          setStreamingText('');
      } finally {
          setIsProcessing(false);
      }
  };

  // --- Inventory & Loot Management ---
  
  const handleLootItem = (itemIndex: number) => {
      if (isProcessing) return; // Prevent double actions
      const item = pendingLoot[itemIndex];
      if (!item) return;

      if (player.inventory.length >= player.maxInventory) {
          addLog("背包已满，无法拾取！", 'system');
          return;
      }
      
      // 1. Local Instant Update
      addLog(`已拾取: ${item.name}`, 'loot');
      
      // Cache this interaction to prevent AI from re-adding it if it echoes
      itemInteractionCache.current.looted.add(item.name);
      
      setPendingLoot(prev => prev.filter(i => i.id !== item.id));
      setPlayer(prev => ({
          ...prev,
          inventory: [...prev.inventory, item]
      }));

      // Filter out looting actions from suggestions
      setSuggestedActions(prev => prev.filter(action => {
          if (action.includes(item.name)) {
              return !/拾取|捡|拿|收|采/.test(action);
          }
          return true;
      }));

      // 2. Trigger AI Dialogue (Sync)
      performGameTurn(`拾取了 ${item.name}`);
  };

  const handleLootAll = () => {
      if (isProcessing) return;
      const availableSpace = player.maxInventory - player.inventory.length;
      if (availableSpace <= 0) {
          addLog("背包已满，无法拾取！", 'system');
          return;
      }

      const itemsToLoot = pendingLoot.slice(0, availableSpace);
      const remainingItems = pendingLoot.slice(availableSpace);

      if (itemsToLoot.length > 0) {
          // 1. Local Instant Update
          const lootedNames = itemsToLoot.map(i => i.name).join(', ');
          addLog(`一键拾取: ${lootedNames}`, 'loot');

          // Cache all looted items
          itemsToLoot.forEach(i => itemInteractionCache.current.looted.add(i.name));

          setPlayer(prev => ({
              ...prev,
              inventory: [...prev.inventory, ...itemsToLoot]
          }));
          
          setPendingLoot(remainingItems);

          if (remainingItems.length > 0) {
              addLog("背包已满，部分物品未拾取。", 'system');
          }
          
          setSuggestedActions(prev => prev.filter(action => !/拾取|捡|拿|收|采/.test(action)));

          // 2. Trigger AI Dialogue (Sync)
          performGameTurn(`拾取了所有物品`);
      }
  };

  const handleIgnoreAllLoot = () => {
      setPendingLoot([]);
      addLog("你放弃了地上的物品。", 'system');
      // No need to trigger AI turn for ignore, just clear local state is usually fine, 
      // or we can tell AI we ignored it. Let's keep it local for speed unless user wants it.
      // But consistency says we should probably tell AI. Let's strictly follow "pickup" logic for now.
      GeminiService.recordSystemEvent("玩家放弃了所有地上的物品。");
  };

  const handleDropItem = (itemIndex: number) => {
      const item = player.inventory[itemIndex];
      if (!item) return;

      addLog(`你将 ${item.name} 丢弃在地上。`, 'system');
      // For drop, we record event but maybe don't trigger full turn to save tokens/time, 
      // as dropping is often inventory management. 
      // Use recordSystemEvent to queue it for the NEXT action.
      GeminiService.recordSystemEvent(`玩家丢弃了: ${item.name}`);
      
      itemInteractionCache.current.dropped.add(item.name);
      
      setPendingLoot(prev => [...prev, { ...item, id: Date.now().toString() }]);

      setPlayer(prev => {
           const newInv = [...prev.inventory];
           newInv.splice(itemIndex, 1);
           return { ...prev, inventory: newInv };
      });
  };

  // --- Action Handler (Text Input) ---

  const handleAction = async (action: string) => {
    // Log user intent
    addLog(`> ${action}`, 'system');

    // --- Pre-processing: Intercept Loot Commands ---
    // This allows text commands to function exactly like the UI buttons
    // including the immediate local update + AI sync.
    
    // 1. Check for "Loot All" keywords
    if (/(?:全部拾取|一键拾取|捡完|全拿|都拿)/.test(action)) {
        if (pendingLoot.length > 0) {
            handleLootAll(); // This triggers performGameTurn inside
            return; // Stop processing here to avoid double trigger
        }
    } 
    // 2. Check for specific item pickup
    else {
        const match = action.match(/(?:拾取|采集|获取|拿取|收集|采摘|捡起)\s*(.+)/);
        if (match && pendingLoot.length > 0) {
            const target = match[1].trim();
            const index = pendingLoot.findIndex(item => 
                item.name.includes(target) || target.includes(item.name)
            );

            if (index > -1) {
                handleLootItem(index); // This triggers performGameTurn inside
                return; // Stop processing
            }
        }
    }
    // -----------------------------------------------------

    // Standard Action
    performGameTurn(action);
  };

  const startShopPhase = (map: MapData) => {
    setSelectedMap(map);
    setPhase(GamePhase.SHOP);
  };

  const handleBuyItem = (item: GameItem) => {
      setPlayer(prev => {
          if (prev.spiritStones >= item.value && prev.inventory.length < prev.maxInventory) {
              return {
                  ...prev,
                  spiritStones: prev.spiritStones - item.value,
                  inventory: [...prev.inventory, item] 
              };
          }
          return prev;
      });
  };

  const handleShopSellItem = (index: number, price: number) => {
      setPlayer(prev => {
          if (index < 0 || index >= prev.inventory.length) return prev;
          const newInv = [...prev.inventory];
          newInv.splice(index, 1);
          return {
              ...prev,
              inventory: newInv,
              spiritStones: prev.spiritStones + price
          }
      });
  };

  const handleRefreshShop = (cost: number) => {
      setPlayer(prev => ({
          ...prev,
          spiritStones: Math.max(0, prev.spiritStones - cost)
      }));
  };

  const enterMap = async () => {
    if (!selectedMap) return;
    setPhase(GamePhase.GAMEPLAY);
    setIsProcessing(true);
    setLogs([]);
    setPendingLoot([]); 
    lastPlayerAction.current = ""; 
    itemInteractionCache.current.looted.clear();
    itemInteractionCache.current.dropped.clear();
    
    try {
        const result = await GeminiService.startNewGameSession(
            selectedMap.name, 
            getPlayerContext(),
            (partialText) => setStreamingText(partialText) 
        );
        handleStreamComplete(result);
    } catch (e: any) {
        addLog(`连接天道失败: ${e.message}`, 'system');
        setPhase(GamePhase.MENU);
    } finally {
        setIsProcessing(false);
    }
  };

  const handleExtract = async () => {
      setIsProcessing(true);
      lastPlayerAction.current = "激活传送阵并撤离";
      addLog("> 激活传送阵...", 'system');
      try {
        const result = await GeminiService.sendPlayerAction(
            "激活传送阵并撤离", 
            getPlayerContext(),
            (partialText) => setStreamingText(partialText)
        );
        
        handleStreamComplete(result);

        const narrative = result.narrative;
        const state = result.state;
        
        const successKeywords = ["撤离成功", "传送成功", "离开秘境", "返回宗门", "身影消散", "安全撤离", "光芒", "传送", "离开", "退出"];
        const failureKeywords = ["失败", "无法", "被打断", "破坏", "灵力不足", "未能"];

        const hasSuccessKw = successKeywords.some(kw => narrative.includes(kw));
        const hasFailureKw = failureKeywords.some(kw => narrative.includes(kw));

        let isSuccess = false;

        if (state.is_extraction_available === false) {
            isSuccess = true;
        } else if (state.environment_status === 'Peaceful' && !hasFailureKw) {
            isSuccess = true;
        } else if (hasSuccessKw && !hasFailureKw) {
            isSuccess = true;
        }

        if (isSuccess) {
             addLog("撤离判定成功，正在返回...", 'system');
             setTimeout(() => {
                 setPhase(GamePhase.RESULT);
             }, 1500);
        } else {
            if (!hasFailureKw) {
                 addLog("传送阵已启动，强行脱离...", 'system');
                 setTimeout(() => {
                     setPhase(GamePhase.RESULT);
                 }, 2000);
            }
        }

      } catch (e) {
          addLog("传送阵极不稳定...强行传送！", 'system');
          setTimeout(() => {
             setPhase(GamePhase.RESULT);
          }, 2000);
      } finally {
        setIsProcessing(false);
        setStreamingText('');
      }
  };

  // --- Profile Management Logic ---
  const handleMoveItem = (index: number, from: 'inventory' | 'warehouse') => {
      setPlayer(prev => {
          if (from === 'inventory') {
              if (prev.warehouse.length >= prev.maxWarehouse) return prev;
              const item = prev.inventory[index];
              const newInv = [...prev.inventory];
              newInv.splice(index, 1);
              return { ...prev, inventory: newInv, warehouse: [...prev.warehouse, item] };
          } else {
              if (prev.inventory.length >= prev.maxInventory) return prev;
              const item = prev.warehouse[index];
              const newWarehouse = [...prev.warehouse];
              newWarehouse.splice(index, 1);
              return { ...prev, warehouse: newWarehouse, inventory: [...prev.inventory, item] };
          }
      });
  };

  const handleSellItem = (index: number) => {
      setPlayer(prev => {
          const item = prev.inventory[index];
          const newInv = [...prev.inventory];
          newInv.splice(index, 1);
          return {
              ...prev,
              inventory: newInv,
              spiritStones: prev.spiritStones + item.value
          };
      });
  };

  const handleCultivate = (index: number, from: 'inventory' | 'warehouse') => {
      setPlayer(prev => {
          const item = from === 'inventory' ? prev.inventory[index] : prev.warehouse[index];
          const xpGain = calculateItemExp(item);
          
          const newInventory = from === 'inventory' 
              ? prev.inventory.filter((_, i) => i !== index) 
              : prev.inventory;
          const newWarehouse = from === 'warehouse'
              ? prev.warehouse.filter((_, i) => i !== index)
              : prev.warehouse;

          let newExp = prev.exp + xpGain;
          const isBottleneck = newExp >= prev.maxExp;
          
          if (isBottleneck) {
              newExp = prev.maxExp;
          }

          return {
              ...prev,
              inventory: newInventory,
              warehouse: newWarehouse,
              exp: newExp,
          };
      });
  };

  const handleMeditate = (cost: number) => {
      setPlayer(prev => {
          if (prev.spiritStones < cost) return prev;
          if (prev.exp >= prev.maxExp) return prev;

          const xpGain = cost * 5;
          let newExp = prev.exp + xpGain;
          if (newExp > prev.maxExp) newExp = prev.maxExp;

          return {
              ...prev,
              spiritStones: prev.spiritStones - cost,
              exp: newExp,
              hp: Math.min(prev.maxHp, prev.hp + Math.floor(cost / 2)),
              qi: Math.min(prev.maxQi, prev.qi + Math.floor(cost / 2))
          }
      });
  }

  const handleBreakthrough = (assistItemIndex: number | null, from: 'inventory' | 'warehouse') => {
      setPlayer(prev => {
          if (prev.exp < prev.maxExp) return prev;

          let successChance = 0;
          const currentRankData = RANKS[prev.level];
          const baseChance = (currentRankData as any).baseChance || 0.5;
          successChance += baseChance;

          let newInventory = [...prev.inventory];
          let newWarehouse = [...prev.warehouse];
          let itemBonus = 0;

          if (assistItemIndex !== null) {
              const item = from === 'inventory' ? prev.inventory[assistItemIndex] : prev.warehouse[assistItemIndex];
              itemBonus = calculateBreakthroughBonus(item);
              successChance += itemBonus;

              if (from === 'inventory') {
                  newInventory.splice(assistItemIndex, 1);
              } else {
                  newWarehouse.splice(assistItemIndex, 1);
              }
          }

          const roll = Math.random();
          const isSuccess = roll < successChance;

          if (isSuccess) {
              const newLevel = prev.level + 1;
              if (newLevel >= RANKS.length) return prev; 
              
              const newRankData = RANKS[newLevel];

              return {
                  ...prev,
                  inventory: newInventory,
                  warehouse: newWarehouse,
                  level: newLevel,
                  rank: newRankData.name,
                  exp: 0,
                  maxExp: newRankData.maxExp,
                  maxHp: prev.maxHp + newRankData.hpBonus,
                  maxQi: prev.maxQi + newRankData.qiBonus,
                  hp: prev.maxHp + newRankData.hpBonus,
                  qi: prev.maxQi + newRankData.qiBonus,
                  lastBreakthroughResult: { success: true, msg: "突破成功！修为大进！" }
              };
          } else {
              return {
                  ...prev,
                  inventory: newInventory,
                  warehouse: newWarehouse,
                  exp: Math.floor(prev.maxExp * 0.7),
                  hp: Math.floor(prev.hp * 0.5),
                  lastBreakthroughResult: { success: false, msg: "心魔滋生，突破失败！气血逆流..." }
              };
          }
      });
  };

  const finishGameSession = () => {
      const isDead = player.hp <= 0;
      
      setPlayer(prev => {
          if (isDead) {
              return {
                  ...prev,
                  hp: prev.maxHp,
                  qi: prev.maxQi,
                  spiritStones: 0,
                  inventory: [],
                  // Warehouse stays same
              };
          } else {
              return {
                  ...prev,
                  hp: prev.maxHp,
                  qi: prev.maxQi
              };
          }
      });

      setLogs([]);
      setStreamingText('');
      setPendingLoot([]);
      setPhase(GamePhase.PROFILE);
  };
  
  const handleKeySubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (apiKeyInput.trim().length > 5) {
          GeminiService.setApiKey(apiKeyInput.trim());
          setPhase(GamePhase.PROFILE);
      } else {
          alert("请输入有效的 Key");
      }
  };

  if (phase === GamePhase.MENU) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-center">
        <h1 className="text-5xl font-serif text-jade-400 mb-2 tracking-widest font-bold">修仙世界：秘境生存</h1>
        <p className="text-slate-400 mb-12 italic font-mono text-lg">“大道争锋，与天夺寿。入秘境，寻机缘，活着回来。”</p>
        
        <div className="w-full max-w-md bg-slate-800/50 p-6 rounded border border-slate-700 shadow-xl">
            <h3 className="text-jade-100 font-bold mb-4">连接天道 (DeepSeek API)</h3>
            <form onSubmit={handleKeySubmit} className="space-y-4">
                <input 
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="请输入 sk-..."
                    className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded text-slate-200 focus:border-jade-500 focus:outline-none font-mono"
                />
                <button 
                    type="submit"
                    className="w-full px-8 py-3 bg-jade-700 hover:bg-jade-600 text-white transition-all rounded font-bold uppercase tracking-wider"
                >
                    进入修仙界
                </button>
            </form>
             <p className="text-xs text-slate-500 mt-4">Key 仅存储在本地内存中，刷新页面后需重新输入。</p>
        </div>
      </div>
    );
  }

  if (phase === GamePhase.PROFILE) {
      return (
          <UserProfile 
            player={player}
            onMoveItem={handleMoveItem}
            onSellItem={handleSellItem}
            onStartAdventure={() => setPhase(GamePhase.MAP_SELECTION)}
            onEnterCultivation={() => setPhase(GamePhase.CULTIVATION)}
          />
      );
  }

  if (phase === GamePhase.CULTIVATION) {
      return (
          <CultivationInterface
            player={player}
            onMeditate={handleMeditate}
            onCultivate={handleCultivate}
            onBreakthrough={handleBreakthrough}
            onExit={() => setPhase(GamePhase.PROFILE)}
          />
      )
  }

  if (phase === GamePhase.MAP_SELECTION) {
    return (
      <div className="min-h-screen bg-slate-900 p-8">
        <div className="max-w-6xl mx-auto mb-6">
             <button onClick={() => setPhase(GamePhase.PROFILE)} className="text-slate-400 hover:text-white flex items-center gap-2">
                 ← 返回洞府
             </button>
        </div>
        <h2 className="text-3xl text-jade-400 font-serif mb-8 text-center tracking-widest font-bold">选择秘境</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {AVAILABLE_MAPS.map(map => (
            <div key={map.id} className="bg-slate-800 rounded-lg overflow-hidden border border-slate-700 hover:border-jade-500 transition-all group shadow-lg flex flex-col">
              <div className="h-40 overflow-hidden relative">
                <img src={map.image} alt={map.name} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500" />
                <div className="absolute top-2 right-2 px-2 py-1 bg-black/70 text-xs font-bold rounded text-white border border-slate-600">
                    {map.difficulty === 'High' ? '极度危险' : map.difficulty === 'Medium' ? '中度危险' : '低度危险'}
                </div>
              </div>
              <div className="p-6 flex flex-col flex-1">
                <h3 className="text-xl font-bold text-slate-100 mb-2">{map.name}</h3>
                <p className="text-slate-400 text-sm mb-6 flex-1 leading-relaxed">{map.description}</p>
                <button 
                  onClick={() => startShopPhase(map)}
                  className="w-full py-3 border border-jade-600 text-jade-400 hover:bg-jade-900/30 transition-colors uppercase font-bold text-sm tracking-wide"
                >
                  前往坊市整备
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (phase === GamePhase.SHOP) {
      return (
          <ShopInterface 
            player={player} 
            onBuy={handleBuyItem} 
            onSell={handleShopSellItem}
            onEnterMap={enterMap}
            onRefreshShop={handleRefreshShop}
          />
      )
  }

  if (phase === GamePhase.RESULT) {
      const isSuccess = player.hp > 0;
      return (
        <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4">
             <div className={`max-w-md w-full p-8 rounded border ${isSuccess ? 'border-jade-500 bg-jade-900/10' : 'border-red-500 bg-red-900/10'} text-center`}>
                <h2 className={`text-4xl font-serif mb-4 font-bold ${isSuccess ? 'text-jade-400' : 'text-red-500'}`}>
                    {isSuccess ? '撤离成功' : '身死道消'}
                </h2>
                <p className="text-slate-300 mb-6 text-lg">
                    {isSuccess 
                        ? "你带着秘境的宝藏，安全回到了宗门。" 
                        : "你的大道之路就此断绝。幸得宗门秘法，留得一缕残魂重生，但随身之物已尽数遗失。"}
                </p>

                {isSuccess && (
                    <div className="mb-6 bg-slate-900/50 p-4 rounded text-left space-y-3">
                        <h4 className="text-slate-500 text-xs uppercase tracking-wide">本次结算</h4>
                         <div className="flex justify-between text-yellow-500 font-mono">
                            <span>灵石:</span>
                            <span>{player.spiritStones}</span>
                        </div>
                        <div>
                             <span className="text-slate-400 text-xs block mb-1">带回物资:</span>
                            {player.inventory.length === 0 ? (
                                <span className="text-slate-500 italic text-sm">两手空空。</span>
                            ) : (
                                <div className="flex flex-wrap gap-2">
                                    {player.inventory.map((item, i) => (
                                        <span key={i} className={`px-2 py-1 bg-slate-800 text-xs rounded border border-slate-700 text-jade-200`}>
                                            {item.name}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
                
                {!isSuccess && (
                    <div className="mb-6 bg-red-900/20 p-4 rounded text-left">
                        <p className="text-red-300 text-sm">警告：随身携带的背包物品和灵石已全部丢失。宗门仓库内的物品完好。</p>
                    </div>
                )}

                <button 
                    onClick={finishGameSession}
                    className="px-6 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded transition-colors w-full uppercase tracking-widest font-bold"
                >
                    {isSuccess ? "入库并返回洞府" : "重塑肉身"}
                </button>
             </div>
        </div>
      )
  }

  return (
    <GameInterface 
      player={player}
      mapName={selectedMap?.name || "未知秘境"}
      logs={logs}
      streamingText={streamingText}
      suggestedActions={suggestedActions}
      onAction={handleAction}
      envStatus={envStatus}
      isProcessing={isProcessing}
      canExtract={canExtract}
      onExtract={handleExtract}
      pendingLoot={pendingLoot}
      onLootItem={handleLootItem}
      onLootAll={handleLootAll}
      onIgnoreLoot={handleIgnoreAllLoot}
      onDropItem={handleDropItem}
    />
  );
}
