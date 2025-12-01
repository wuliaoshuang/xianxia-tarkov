
import { GameItem, ItemRarity } from '../types';

export const calculateItemExp = (item: GameItem): number => {
    let multiplier = 1.0;
    
    // Type multiplier
    if (item.name.includes('丹') || item.name.includes('药') || item.name.includes('灵石')) multiplier = 3.0; // Consumables give most XP
    else if (item.name.includes('草') || item.name.includes('果') || item.name.includes('花')) multiplier = 2.0; // Natural treasures
    else if (item.name.includes('矿') || item.name.includes('铁') || item.name.includes('金')) multiplier = 1.5; // Ores
    else if (item.name.includes('剑') || item.name.includes('甲') || item.name.includes('符')) multiplier = 0.5; // Finished goods give less XP (scrapping)

    // Rarity Value Base
    let baseExp = 10;
    switch(item.rarity) {
        case 'gray': baseExp = 10; break;
        case 'green': baseExp = 50; break;
        case 'blue': baseExp = 150; break;
        case 'purple': baseExp = 500; break;
        case 'orange': baseExp = 2000; break;
    }

    // Combine
    return Math.floor(baseExp * multiplier);
};

export const calculateBreakthroughBonus = (item: GameItem): number => {
    let bonus = 0;
    
    // Base bonus by rarity
    switch(item.rarity) {
        case 'gray': bonus = 0.02; break; // 2%
        case 'green': bonus = 0.05; break; // 5%
        case 'blue': bonus = 0.15; break; // 15%
        case 'purple': bonus = 0.30; break; // 30%
        case 'orange': bonus = 0.50; break; // 50%
    }

    // Type multiplier for bonus
    if (item.name.includes('丹') || item.name.includes('药')) {
        bonus *= 1.5; // Pills are best for breakthrough
    } else if (item.name.includes('草') || item.name.includes('果')) {
        bonus *= 1.2; // Herbs are okay
    } else {
        bonus *= 0.5; // Swords/Ores are bad catalysts
    }

    return parseFloat(bonus.toFixed(2));
};
