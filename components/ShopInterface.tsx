
import React, { useState, useEffect } from 'react';
import { GameItem, PlayerState } from '../types';
import { getRarityColorClass, generateShopStock } from '../utils/itemHelper';

interface ShopInterfaceProps {
  player: PlayerState;
  onBuy: (item: GameItem) => void; // item passed is the shop item
  onSell: (itemIndex: number, finalPrice: number) => void;
  onEnterMap: () => void;
  onRefreshShop: (cost: number) => void;
}

type Tab = 'buy' | 'sell';

const ShopInterface: React.FC<ShopInterfaceProps> = ({ player, onBuy, onSell, onEnterMap, onRefreshShop }) => {
  const [activeTab, setActiveTab] = useState<Tab>('buy');
  const [shopStock, setShopStock] = useState<GameItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<{item: GameItem, index: number} | null>(null);
  
  // Negotiation State
  const [negotiatedPrice, setNegotiatedPrice] = useState<number>(0);
  const [haggleState, setHaggleState] = useState<'none' | 'success' | 'fail'>('none');
  const [hasHaggled, setHasHaggled] = useState(false);
  const [merchantMessage, setMerchantMessage] = useState("欢迎来到万宝楼，客官请随意挑选。");

  // Initial Load
  useEffect(() => {
      setShopStock(generateShopStock(8));
  }, []);

  // When selecting an item, reset negotiation
  const handleSelectItem = (item: GameItem, index: number) => {
      setSelectedItem({ item, index });
      setNegotiatedPrice(item.value); // Initial price is the item's value
      setHasHaggled(false);
      setHaggleState('none');
      setMerchantMessage(activeTab === 'buy' 
        ? "这可是好东西，童叟无欺。" 
        : "你想出这件东西？让老夫掌掌眼。");
  };

  const handleRefresh = () => {
      if (player.spiritStones < 10) {
          setMerchantMessage("没钱就别瞎折腾，刷新一次10灵石。");
          return;
      }
      onRefreshShop(10); // Deduct money in parent
      setShopStock(generateShopStock(8));
      setSelectedItem(null);
      setMerchantMessage("嘿嘿，刚到了一批新货，您瞧瞧？");
  };

  const handleHaggle = () => {
      if (hasHaggled || !selectedItem) return;

      const roll = Math.random();
      // Base success chance 40%. High Charisma (Rank) could improve this later.
      const isSuccess = roll > 0.6; 
      
      setHasHaggled(true);

      if (isSuccess) {
          setHaggleState('success');
          if (activeTab === 'buy') {
              const newPrice = Math.floor(negotiatedPrice * 0.8);
              setNegotiatedPrice(newPrice);
              setMerchantMessage("行行行，看您面善，这个价给您了！");
          } else {
              const newPrice = Math.floor(negotiatedPrice * 1.2);
              setNegotiatedPrice(newPrice);
              setMerchantMessage("这...罢了，老夫就高价收了你这宝贝！");
          }
      } else {
          setHaggleState('fail');
          if (activeTab === 'buy') {
              const newPrice = Math.floor(negotiatedPrice * 1.2);
              setNegotiatedPrice(newPrice);
              setMerchantMessage("什么？嫌贵？现在涨价了！爱买不买！");
          } else {
              const newPrice = Math.floor(negotiatedPrice * 0.8);
              setNegotiatedPrice(newPrice);
              setMerchantMessage("哼，这破烂也值那个价？就这么多，不卖拉倒！");
          }
      }
  };

  const handleConfirmTransaction = () => {
      if (!selectedItem) return;

      if (activeTab === 'buy') {
          if (player.spiritStones < negotiatedPrice) {
              setMerchantMessage("客官，您的灵石好像不够啊...");
              return;
          }
          if (player.inventory.length >= player.maxInventory) {
              setMerchantMessage("您的储物袋都塞满了，装不下了。");
              return;
          }
          
          // Modify item value to the paid price for consistency? Or keep original value? 
          // Let's keep original value logic but pay negotiated price.
          // We need to create a copy with the adjusted ID so it's unique
          const itemToBuy = { ...selectedItem.item, id: Date.now().toString() }; 
          
          // Execute Buy
          // Note: Logic needs to handle deduction of `negotiatedPrice` not `item.value`
          // Since onBuy in App.tsx might just deduct item.price, we need to hack this slightly 
          // or assume onBuy takes an item and we set its price property if ShopItem.
          // Actually, App.tsx's handleBuyItem uses item.price. GameItem has value.
          // Let's pass a crafted object that looks like ShopItem.
          onBuy({ ...itemToBuy, value: negotiatedPrice } as any); // Re-using onBuy but checking App logic
          
          // Remove from shop stock
          const newStock = [...shopStock];
          newStock.splice(selectedItem.index, 1);
          setShopStock(newStock);
          
          setSelectedItem(null);
          setMerchantMessage("成交！客官大气！");

      } else {
          // Sell
          onSell(selectedItem.index, negotiatedPrice);
          setSelectedItem(null);
          setMerchantMessage("好，钱货两清。");
      }
  };

  return (
    <div className="min-h-screen bg-slate-900 p-4 flex flex-col md:flex-row gap-4">
      
      {/* Left Panel: Merchant & Interaction */}
      <div className="w-full md:w-1/3 bg-slate-800 border border-slate-700 rounded-lg p-6 flex flex-col shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-yellow-600 to-yellow-400"></div>
          
          {/* Merchant Avatar Area */}
          <div className="flex flex-col items-center mb-6">
              <div className="w-24 h-24 rounded-full bg-slate-700 border-4 border-yellow-600 flex items-center justify-center mb-4 shadow-lg">
                  <span className="text-4xl">👳</span>
              </div>
              <h2 className="text-2xl font-serif font-bold text-yellow-500">万宝楼掌柜</h2>
              <p className="text-slate-400 text-xs">“童叟无欺，价格公道”</p>
          </div>

          {/* Dialogue Box */}
          <div className="bg-slate-900/50 border-l-4 border-yellow-600 p-4 rounded mb-6 min-h-[100px] flex items-center">
              <p className="text-slate-200 font-serif italic text-lg leading-relaxed">"{merchantMessage}"</p>
          </div>

          {/* Transaction Panel */}
          {selectedItem ? (
              <div className="bg-slate-700/30 p-4 rounded border border-slate-600 flex-1 flex flex-col animate-fade-in">
                  <h3 className={`text-lg font-bold mb-2 ${getRarityColorClass(selectedItem.item.rarity, 'text')}`}>
                      {selectedItem.item.name}
                  </h3>
                  <div className="flex justify-between items-center mb-4 text-sm">
                      <span className="text-slate-400">原有估值:</span>
                      <span className="text-slate-500 line-through decoration-slate-400">❖ {selectedItem.item.value}</span>
                  </div>
                  <div className="flex justify-between items-center mb-6 text-xl font-bold bg-slate-900 p-3 rounded border border-slate-700">
                      <span className={activeTab === 'buy' ? 'text-red-400' : 'text-green-400'}>
                          {activeTab === 'buy' ? '卖价' : '收购价'}:
                      </span>
                      <span className="text-yellow-400 flex items-center gap-2">
                          ❖ {negotiatedPrice}
                          {haggleState === 'success' && <span className="text-xs bg-green-900 text-green-300 px-1 rounded">砍价成功</span>}
                          {haggleState === 'fail' && <span className="text-xs bg-red-900 text-red-300 px-1 rounded">掌柜怒了</span>}
                      </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-auto">
                      <button 
                          onClick={handleHaggle}
                          disabled={hasHaggled}
                          className={`py-3 rounded border font-bold transition-all ${
                              hasHaggled 
                                ? 'bg-slate-800 text-slate-600 border-slate-700 cursor-not-allowed' 
                                : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400 shadow-lg'
                          }`}
                      >
                          {hasHaggled ? '已讲价' : '讨价还价'}
                      </button>
                      <button 
                          onClick={handleConfirmTransaction}
                          className="py-3 bg-yellow-700 hover:bg-yellow-600 text-white font-bold rounded border border-yellow-500 shadow-lg"
                      >
                          {activeTab === 'buy' ? '支付灵石' : '确认出售'}
                      </button>
                  </div>
              </div>
          ) : (
              <div className="flex-1 flex items-center justify-center text-slate-600 italic border-2 border-dashed border-slate-700 rounded">
                  请在右侧选择物品
              </div>
          )}
          
          <button 
             onClick={onEnterMap}
             className="mt-6 w-full py-3 bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold uppercase tracking-widest rounded border border-slate-600"
          >
              离开坊市
          </button>
      </div>

      {/* Right Panel: Inventory Grids */}
      <div className="flex-1 bg-slate-800 border border-slate-700 rounded-lg flex flex-col shadow-2xl overflow-hidden">
          
          {/* Tabs */}
          <div className="flex border-b border-slate-700">
              <button 
                  onClick={() => { setActiveTab('buy'); setSelectedItem(null); setMerchantMessage("看看这满目琳琅的宝贝！"); }}
                  className={`flex-1 py-4 font-bold text-lg tracking-widest transition-colors ${
                      activeTab === 'buy' ? 'bg-slate-800 text-yellow-500 border-b-2 border-yellow-500' : 'bg-slate-900 text-slate-500 hover:text-slate-300'
                  }`}
              >
                  购买物资
              </button>
              <button 
                  onClick={() => { setActiveTab('sell'); setSelectedItem(null); setMerchantMessage("有什么好货要出手的？"); }}
                  className={`flex-1 py-4 font-bold text-lg tracking-widest transition-colors ${
                      activeTab === 'sell' ? 'bg-slate-800 text-green-500 border-b-2 border-green-500' : 'bg-slate-900 text-slate-500 hover:text-slate-300'
                  }`}
              >
                  寄售物品
              </button>
          </div>

          {/* Grid Content */}
          <div className="flex-1 p-4 overflow-y-auto bg-slate-900/50">
              
              {/* Status Bar */}
              <div className="flex justify-between items-center mb-4 px-2">
                  <div className="text-sm text-slate-400">
                      {activeTab === 'buy' ? '坊市库存' : `我的背包 (${player.inventory.length}/${player.maxInventory})`}
                  </div>
                  <div className="font-mono text-yellow-500 font-bold bg-slate-900 px-3 py-1 rounded border border-slate-700">
                      持有灵石: ❖ {player.spiritStones}
                  </div>
              </div>

              {activeTab === 'buy' && (
                   <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                       {shopStock.map((item, idx) => (
                           <div 
                                key={item.id}
                                onClick={() => handleSelectItem(item, idx)}
                                className={`p-3 rounded border cursor-pointer transition-all relative ${
                                    selectedItem?.item.id === item.id 
                                        ? 'bg-slate-700 border-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.2)]' 
                                        : `bg-slate-800 hover:bg-slate-700 ${getRarityColorClass(item.rarity, 'border')}`
                                }`}
                           >
                               <div className="flex justify-between items-start mb-1">
                                   <span className={`font-bold text-sm ${getRarityColorClass(item.rarity, 'text')}`}>{item.name}</span>
                                   <span className="text-yellow-500 text-xs font-mono">❖ {item.value}</span>
                               </div>
                               <p className="text-slate-500 text-xs line-clamp-2">{item.description}</p>
                           </div>
                       ))}
                       {/* Refresh Button as a card */}
                       <div 
                            onClick={handleRefresh}
                            className="p-3 rounded border border-dashed border-slate-600 bg-slate-800/30 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-700 hover:border-slate-500 text-slate-500 hover:text-slate-300 group"
                       >
                           <span className="text-2xl mb-1 group-hover:rotate-180 transition-transform">↻</span>
                           <span className="text-xs">刷新货物 (-10灵石)</span>
                       </div>
                   </div>
              )}

              {activeTab === 'sell' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {player.inventory.length === 0 ? (
                          <div className="col-span-full text-center text-slate-600 py-10 italic">
                              背包空空，无可出售
                          </div>
                      ) : (
                          player.inventory.map((item, idx) => (
                            <div 
                                key={item.id}
                                onClick={() => handleSelectItem(item, idx)}
                                className={`p-3 rounded border cursor-pointer transition-all relative ${
                                    selectedItem?.index === idx 
                                        ? 'bg-slate-700 border-green-500 shadow-[0_0_10px_rgba(34,197,94,0.2)]' 
                                        : `bg-slate-800 hover:bg-slate-700 ${getRarityColorClass(item.rarity, 'border')}`
                                }`}
                           >
                               <div className="flex justify-between items-start mb-1">
                                   <span className={`font-bold text-sm ${getRarityColorClass(item.rarity, 'text')}`}>{item.name}</span>
                                   <span className="text-yellow-500 text-xs font-mono">估: {item.value}</span>
                               </div>
                               <p className="text-slate-500 text-xs line-clamp-1">{item.description}</p>
                           </div>
                          ))
                      )}
                  </div>
              )}
          </div>
      </div>
    </div>
  );
};

export default ShopInterface;
