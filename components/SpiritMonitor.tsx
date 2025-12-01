import React, { useEffect, useState } from 'react';
import { AreaChart, Area, ResponsiveContainer, YAxis } from 'recharts';

interface SpiritData {
  time: number;
  intensity: number;
}

const SpiritMonitor: React.FC<{ status: string }> = ({ status }) => {
  const [data, setData] = useState<SpiritData[]>([]);

  useEffect(() => {
    // Fill initial buffer
    const initial: SpiritData[] = [];
    for(let i=0; i<20; i++) {
        initial.push({ time: i, intensity: 30 + Math.random() * 20 });
    }
    setData(initial);

    const interval = setInterval(() => {
      setData(prev => {
        const lastTime = prev[prev.length - 1].time;
        
        let base = 50;
        let volatility = 20;

        if (status === 'Combat' || status === 'Danger') {
            base = 80;
            volatility = 50;
        } else if (status === 'Peaceful') {
            base = 30;
            volatility = 10;
        }

        const newIntensity = Math.max(5, Math.min(100, base + (Math.random() - 0.5) * volatility));
        
        const newEntry = {
          time: lastTime + 1,
          intensity: newIntensity
        };
        // Keep last 20 points
        return [...prev.slice(1), newEntry];
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [status]);

  let strokeColor = "#4ade80"; // jade-400
  if (status === 'Combat') strokeColor = "#ef4444"; // red-500
  if (status === 'Mysterious') strokeColor = "#8b5cf6"; // violet-500

  return (
    <div className="w-full h-24 bg-slate-900/50 border border-slate-700 rounded-lg p-2 overflow-hidden relative">
        <div className="absolute top-1 left-2 text-xs text-slate-400 font-serif z-10 tracking-widest">
            灵气波动监测阵
        </div>
        <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
                <defs>
                    <linearGradient id="colorSpirit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={strokeColor} stopOpacity={0.8}/>
                    <stop offset="95%" stopColor={strokeColor} stopOpacity={0}/>
                    </linearGradient>
                </defs>
                <YAxis hide domain={[0, 100]} />
                <Area 
                    type="monotone" 
                    dataKey="intensity" 
                    stroke={strokeColor} 
                    fillOpacity={1} 
                    fill="url(#colorSpirit)" 
                    isAnimationActive={false}
                />
            </AreaChart>
        </ResponsiveContainer>
    </div>
  );
};

export default SpiritMonitor;