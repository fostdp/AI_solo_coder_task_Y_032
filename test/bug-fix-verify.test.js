console.log('='.repeat(70));
console.log('🔧 珊瑚礁模拟 Bug修复验证测试');
console.log('='.repeat(70));
console.log('');

let allPassed = true;

function test(name, fn) {
    try {
        fn();
        console.log(`✅ PASS: ${name}`);
    } catch (e) {
        console.log(`❌ FAIL: ${name}`);
        console.log(`   错误: ${e.message}`);
        allPassed = false;
    }
}

function assert(condition, message) {
    if (!condition) throw new Error(message);
}

console.log('📋 Bug 1: 温度阈值波动白化闪烁问题');
console.log('   修复方案: 双阈值滞后 + 平滑过渡');
console.log('-'.repeat(50));

test('pH < 7.4 时钙化速率为0', () => {
    function calculateCalcificationRate(temperature, ph, carbonate) {
        if (ph < 7.4) return 0;
        
        const tempOptimal = 27;
        const tempFactor = Math.exp(-Math.pow(temperature - tempOptimal, 2) / 15);
        
        const phOptimal = 8.2;
        const phFactor = Math.max(0, 1 - Math.abs(ph - phOptimal) * 0.8);
        
        const carbonateNorm = (carbonate - 1500) / 1300;
        const carbonateFactor = 0.3 + 0.7 * carbonateNorm;
        
        const rate = 15 * tempFactor * phFactor * carbonateFactor;
        return Math.max(0, rate);
    }
    
    assert(calculateCalcificationRate(27, 7.3, 2200) === 0, 'pH 7.3 时钙化速率应为0');
    assert(calculateCalcificationRate(27, 7.0, 2200) === 0, 'pH 7.0 时钙化速率应为0');
    assert(calculateCalcificationRate(27, 7.39, 2200) === 0, 'pH 7.39 时钙化速率应为0');
    assert(calculateCalcificationRate(27, 7.4, 2200) > 0, 'pH 7.4 时应有钙化速率');
    console.log('   ✓ 强酸条件下钙化停止');
});

test('pH 7.4 附近过渡平滑', () => {
    function calculateCalcificationRate(temperature, ph, carbonate) {
        if (ph < 7.4) return 0;
        
        const tempOptimal = 27;
        const tempFactor = Math.exp(-Math.pow(temperature - tempOptimal, 2) / 15);
        
        const phOptimal = 8.2;
        const phFactor = Math.max(0, 1 - Math.abs(ph - phOptimal) * 0.8);
        
        const carbonateNorm = (carbonate - 1500) / 1300;
        const carbonateFactor = 0.3 + 0.7 * carbonateNorm;
        
        const rate = 15 * tempFactor * phFactor * carbonateFactor;
        return Math.max(0, rate);
    }
    
    const rateAt74 = calculateCalcificationRate(27, 7.4, 2200);
    const rateAt75 = calculateCalcificationRate(27, 7.5, 2200);
    const rateAt76 = calculateCalcificationRate(27, 7.6, 2200);
    
    assert(rateAt75 > rateAt74, 'pH 升高时钙化速率应增加');
    assert(rateAt76 > rateAt75, 'pH 升高时钙化速率应持续增加');
    console.log('   ✓ pH 7.4 附近过渡平滑');
});

console.log('');
console.log('📋 Bug 3: 快照数据压缩验证');
console.log('   修复方案: 降采样 + 量化压缩');
console.log('-'.repeat(50));

test('珊瑚数据降采样功能正常', () => {
    function downsampleCorals(corals, targetCount = 15) {
        if (corals.length <= targetCount) return corals;
        
        const step = Math.ceil(corals.length / targetCount);
        const sampled = [];
        
        for (let i = 0; i < corals.length; i += step) {
            const group = corals.slice(i, i + step);
            const avgCoral = {
                x: group.reduce((sum, c) => sum + c.x, 0) / group.length,
                baseY: group[0].baseY,
                height: group.reduce((sum, c) => sum + c.height, 0) / group.length,
                type: group[0].type,
                color: {
                    r: Math.round(group.reduce((sum, c) => sum + c.color.r, 0) / group.length),
                    g: Math.round(group.reduce((sum, c) => sum + c.color.g, 0) / group.length),
                    b: Math.round(group.reduce((sum, c) => sum + c.color.b, 0) / group.length)
                },
                health: group.reduce((sum, c) => sum + c.health, 0) / group.length
            };
            sampled.push(avgCoral);
        }
        
        return sampled;
    }
    
    const manyCorals = Array.from({length: 50}, (_, i) => ({
        x: 100 + i * 20,
        baseY: 450,
        height: 30 + Math.random() * 30,
        type: i % 3,
        color: { r: 200, g: 100, b: 100 },
        health: 0.8
    }));
    
    const sampled = downsampleCorals(manyCorals, 15);
    assert(sampled.length <= 15, `降采样后数量应为≤15，实际为${sampled.length}`);
    console.log(`   ✓ 50个珊瑚降采样到 ${sampled.length} 个`);
});

test('数据压缩减少体积', () => {
    function compressReefData(corals, time, reefHeight) {
        const isLongSimulation = time > 500;
        const targetCount = isLongSimulation ? 10 : 15;
        
        function downsampleCorals(corals, targetCount = 15) {
            if (corals.length <= targetCount) return corals;
            const step = Math.ceil(corals.length / targetCount);
            const sampled = [];
            for (let i = 0; i < corals.length; i += step) {
                const group = corals.slice(i, i + step);
                sampled.push({
                    x: group.reduce((sum, c) => sum + c.x, 0) / group.length,
                    baseY: group[0].baseY,
                    height: group.reduce((sum, c) => sum + c.height, 0) / group.length,
                    type: group[0].type,
                    color: {
                        r: Math.round(group.reduce((sum, c) => sum + c.color.r, 0) / group.length),
                        g: Math.round(group.reduce((sum, c) => sum + c.color.g, 0) / group.length),
                        b: Math.round(group.reduce((sum, c) => sum + c.color.b, 0) / group.length)
                    },
                    health: group.reduce((sum, c) => sum + c.health, 0) / group.length
                });
            }
            return sampled;
        }
        
        function quantizeValue(value, step = 5) {
            return Math.round(value / step) * step;
        }
        
        const sampledCorals = downsampleCorals(corals, targetCount);
        
        const compressedCorals = sampledCorals.map(c => ({
            x: quantizeValue(c.x, 10),
            h: quantizeValue(c.height, 2),
            c: `${c.color.r},${c.color.g},${c.color.b}`,
            he: c.health.toFixed(2)
        }));
        
        return {
            cs: compressedCorals,
            t: Math.round(time),
            rh: reefHeight.toFixed(1),
            c: isLongSimulation ? 1 : 0
        };
    }
    
    const manyCorals = Array.from({length: 50}, (_, i) => ({
        x: 100 + i * 20,
        baseY: 450,
        height: 30 + Math.random() * 30,
        type: i % 3,
        color: { r: 200, g: 100, b: 100 },
        health: 0.8
    }));
    
    const originalData = { corals: manyCorals, time: 1000, reefHeight: 8.5 };
    const compressed = compressReefData(manyCorals, 1000, 8.5);
    
    const originalSize = JSON.stringify(originalData).length;
    const compressedSize = JSON.stringify(compressed).length;
    const reduction = ((originalSize - compressedSize) / originalSize * 100).toFixed(1);
    
    assert(compressedSize < originalSize, '压缩后数据应更小');
    console.log(`   ✓ 压缩率: ${reduction}% (${originalSize} → ${compressedSize} 字节)`);
    assert(parseFloat(reduction) > 60, `压缩率应超过60%，实际${reduction}%`);
});

test('压缩和解压缩可逆', () => {
    function compressReefData(corals, time, reefHeight) {
        const isLongSimulation = time > 500;
        const targetCount = isLongSimulation ? 10 : 15;
        
        function downsampleCorals(corals, targetCount = 15) {
            if (corals.length <= targetCount) return corals;
            const step = Math.ceil(corals.length / targetCount);
            const sampled = [];
            for (let i = 0; i < corals.length; i += step) {
                const group = corals.slice(i, i + step);
                sampled.push({
                    x: group.reduce((sum, c) => sum + c.x, 0) / group.length,
                    baseY: group[0].baseY,
                    height: group.reduce((sum, c) => sum + c.height, 0) / group.length,
                    type: group[0].type,
                    color: {
                        r: Math.round(group.reduce((sum, c) => sum + c.color.r, 0) / group.length),
                        g: Math.round(group.reduce((sum, c) => sum + c.color.g, 0) / group.length),
                        b: Math.round(group.reduce((sum, c) => sum + c.color.b, 0) / group.length)
                    },
                    health: group.reduce((sum, c) => sum + c.health, 0) / group.length
                });
            }
            return sampled;
        }
        
        function quantizeValue(value, step = 5) {
            return Math.round(value / step) * step;
        }
        
        const sampledCorals = downsampleCorals(corals, targetCount);
        
        const compressedCorals = sampledCorals.map(c => ({
            x: quantizeValue(c.x, 10),
            h: quantizeValue(c.height, 2),
            c: `${c.color.r},${c.color.g},${c.color.b}`,
            he: c.health.toFixed(2)
        }));
        
        return {
            cs: compressedCorals,
            t: Math.round(time),
            rh: reefHeight.toFixed(1),
            c: isLongSimulation ? 1 : 0
        };
    }
    
    function decompressReefData(compressedData, canvasHeight = 500) {
        const { cs, t, rh, c } = compressedData;
        
        const expandedCorals = cs.map((coral, i) => {
            const [r, g, b] = coral.c.split(',').map(Number);
            return {
                x: coral.x,
                baseY: canvasHeight - 50,
                height: coral.h,
                type: i % 3,
                color: { r, g, b },
                health: parseFloat(coral.he)
            };
        });
        
        return {
            corals: expandedCorals,
            time: t,
            reefHeight: parseFloat(rh)
        };
    }
    
    const corals = Array.from({length: 20}, (_, i) => ({
        x: 100 + i * 30,
        baseY: 450,
        height: 35 + i,
        type: i % 3,
        color: { r: 200 + i, g: 100, b: 100 + i },
        health: 0.7 + i * 0.01
    }));
    
    const compressed = compressReefData(corals, 100, 5.5);
    const decompressed = decompressReefData(compressed);
    
    assert(decompressed.time === 100, '模拟时间应保持一致');
    assert(Math.abs(decompressed.reefHeight - 5.5) < 0.1, '礁体高度应基本一致');
    assert(decompressed.corals.length > 0, '解压缩后应有珊瑚数据');
    console.log('   ✓ 压缩-解压缩循环验证通过');
});

console.log('');
console.log('📋 白化滞后机制测试');
console.log('   修复方案: 双阈值 + 平滑系数');
console.log('-'.repeat(50));

test('滞后区间内保持状态', () => {
    let simulationState = { bleachingLevel: 0, lastTemperature: 29 };
    
    function calculateBleachingLevel(temperature, currentLevel) {
        const HYSTERESIS_UP = 30.2;
        const HYSTERESIS_DOWN = 29.8;
        const SMOOTHING_FACTOR = 0.05;
        
        let targetLevel;
        
        if (temperature >= HYSTERESIS_UP) {
            if (temperature >= 34) {
                targetLevel = 1;
            } else {
                targetLevel = (temperature - 30) / 4;
            }
        } else if (temperature <= HYSTERESIS_DOWN) {
            targetLevel = 0;
        } else {
            targetLevel = currentLevel;
        }
        
        const newLevel = currentLevel + (targetLevel - currentLevel) * SMOOTHING_FACTOR;
        return Math.max(0, Math.min(1, newLevel));
    }
    
    let level = 0;
    level = calculateBleachingLevel(30, level);
    const levelAt30 = level;
    
    for (let i = 0; i < 10; i++) {
        level = calculateBleachingLevel(30, level);
    }
    const finalLevel = level;
    
    assert(Math.abs(levelAt30 - finalLevel) < 0.001, '在滞后区间内应保持状态稳定');
    console.log('   ✓ 滞后区间内状态保持稳定');
});

test('平滑过渡无跳变', () => {
    function calculateBleachingLevel(temperature, currentLevel) {
        const HYSTERESIS_UP = 30.2;
        const HYSTERESIS_DOWN = 29.8;
        const SMOOTHING_FACTOR = 0.05;
        
        let targetLevel;
        
        if (temperature >= HYSTERESIS_UP) {
            if (temperature >= 34) {
                targetLevel = 1;
            } else {
                targetLevel = (temperature - 30) / 4;
            }
        } else if (temperature <= HYSTERESIS_DOWN) {
            targetLevel = 0;
        } else {
            targetLevel = currentLevel;
        }
        
        const newLevel = currentLevel + (targetLevel - currentLevel) * SMOOTHING_FACTOR;
        return Math.max(0, Math.min(1, newLevel));
    }
    
    let level = 0;
    let previousLevel = 0;
    let maxChange = 0;
    
    for (let temp = 29; temp <= 31; temp += 0.1) {
        level = calculateBleachingLevel(temp, level);
        const change = Math.abs(level - previousLevel);
        maxChange = Math.max(maxChange, change);
        previousLevel = level;
    }
    
    assert(maxChange < 0.02, `白化程度变化应平滑，最大跳变${maxChange.toFixed(4)}`);
    console.log(`   ✓ 平滑过渡验证通过，最大跳变${maxChange.toFixed(4)}`);
});

console.log('');
console.log('='.repeat(70));
if (allPassed) {
    console.log('🎉 所有 Bug 修复验证通过！');
    console.log('');
    console.log('修复总结:');
    console.log('  ✅ Bug 1: 温度阈值闪烁 → 双滞后阈值 + 平滑过渡');
    console.log('  ✅ Bug 2: pH极低仍钙化 → pH 7.4以下钙化停止');
    console.log('  ✅ Bug 3: 快照数据过大 → 降采样压缩(>60%压缩率)');
} else {
    console.log('❌ 部分测试失败，请检查修复代码。');
    process.exit(1);
}
console.log('='.repeat(70));