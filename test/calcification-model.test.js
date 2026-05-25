function calculateCalcificationRate(temperature, ph, carbonate) {
    const tempOptimal = 27;
    const tempFactor = Math.exp(-Math.pow(temperature - tempOptimal, 2) / 15);
    
    const phOptimal = 8.2;
    const phFactor = Math.max(0, 1 - Math.abs(ph - phOptimal) * 0.8);
    
    const carbonateNorm = (carbonate - 1500) / 1300;
    const carbonateFactor = 0.3 + 0.7 * carbonateNorm;
    
    const rate = 15 * tempFactor * phFactor * carbonateFactor;
    return Math.max(0, rate);
}

function calculateBleachingLevel(temperature) {
    if (temperature <= 30) return 0;
    if (temperature >= 34) return 1;
    return (temperature - 30) / 4;
}

console.log('='.repeat(70));
console.log('🧪 珊瑚礁钙化与白化模型测试套件');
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

function assertApproxEqual(actual, expected, tolerance, message) {
    if (Math.abs(actual - expected) > tolerance) {
        throw new Error(`${message} 期望: ${expected}, 实际: ${actual}`);
    }
}

console.log('📋 测试1: 温度对白化程度的影响');
console.log('-'.repeat(50));

test('温度≤30°C时白化程度为0', () => {
    assert(calculateBleachingLevel(25) === 0, '25°C时白化应该为0');
    assert(calculateBleachingLevel(30) === 0, '30°C时白化应该为0');
});

test('温度31°C时白化程度为0.25', () => {
    assertApproxEqual(calculateBleachingLevel(31), 0.25, 0.001, '31°C时');
});

test('温度32°C时白化程度为0.5', () => {
    assertApproxEqual(calculateBleachingLevel(32), 0.5, 0.001, '32°C时');
});

test('温度33°C时白化程度为0.75', () => {
    assertApproxEqual(calculateBleachingLevel(33), 0.75, 0.001, '33°C时');
});

test('温度≥34°C时白化程度为1', () => {
    assert(calculateBleachingLevel(34) === 1, '34°C时白化应该为1');
    assert(calculateBleachingLevel(36) === 1, '36°C时白化应该为1');
});

console.log('');
console.log('📋 测试2: 温度阈值触发白化事件');
console.log('-'.repeat(50));

test('温度从29°C升到31°C触发白化', () => {
    const before = calculateBleachingLevel(29);
    const after = calculateBleachingLevel(31);
    assert(before === 0, '29°C时应该没有白化');
    assert(after > 0, '31°C时应该有白化');
    assert(after === 0.25, '白化程度应该是0.25');
});

test('白化随温度升高线性增加', () => {
    const levels = [30, 31, 32, 33, 34].map(t => calculateBleachingLevel(t));
    for (let i = 1; i < levels.length; i++) {
        assert(levels[i] >= levels[i-1], `白化应该随温度升高而增加，在${30+i}°C时`);
    }
});

console.log('');
console.log('📋 测试3: pH值对钙化速率的抑制作用');
console.log('-'.repeat(50));

const standardConditions = { temp: 27, ph: 8.2, carbonate: 2200 };

test('pH=8.2（最优）时钙化速率最高', () => {
    const rateOptimal = calculateCalcificationRate(27, 8.2, 2200);
    const rateLowerPh = calculateCalcificationRate(27, 7.8, 2200);
    const rateHigherPh = calculateCalcificationRate(27, 8.4, 2200);
    assert(rateOptimal > rateLowerPh, '最优pH应该比低pH钙化更快');
    assert(rateOptimal > rateHigherPh, '最优pH应该比高pH钙化更快');
});

test('pH降低显著抑制钙化速率', () => {
    const rateNormal = calculateCalcificationRate(27, 8.1, 2200);
    const rateLowPh = calculateCalcificationRate(27, 7.6, 2200);
    const reduction = ((rateNormal - rateLowPh) / rateNormal) * 100;
    console.log(`   pH 8.1 → 7.6: 钙化速率下降 ${reduction.toFixed(1)}%`);
    assert(reduction > 30, `pH降低应该导致钙化速率显著下降，实际下降${reduction.toFixed(1)}%`);
});

test('pH=7.5时钙化速率大幅降低', () => {
    const rateOptimal = calculateCalcificationRate(27, 8.2, 2200);
    const rateLowPh = calculateCalcificationRate(27, 7.5, 2200);
    const reduction = ((rateOptimal - rateLowPh) / rateOptimal) * 100;
    console.log(`   pH 8.2 → 7.5: 钙化速率下降 ${reduction.toFixed(1)}%`);
    assert(rateLowPh < rateOptimal * 0.6, '低pH应该钙化速率不到最优的60%');
});

test('钙化速率随pH变化连续', () => {
    for (let ph = 7.5; ph <= 8.5; ph += 0.1) {
        const rate1 = calculateCalcificationRate(27, ph, 2200);
        const rate2 = calculateCalcificationRate(27, ph + 0.1, 2200);
        const diff = Math.abs(rate2 - rate1);
        assert(diff < 1.5, `pH变化0.1时钙化速率变化不应过大，变化了${diff.toFixed(3)}`);
    }
});

console.log('');
console.log('📋 测试4: 珊瑚白化后恢复可能性');
console.log('-'.repeat(50));

test('温度回落至30°C以下时白化程度重置为0', () => {
    let bleachHigh = calculateBleachingLevel(33);
    let bleachRecover = calculateBleachingLevel(28);
    assert(bleachHigh === 0.75, '33°C时白化应该为0.75');
    assert(bleachRecover === 0, '回落到28°C时白化应该重置为0');
});

test('温度从32°C回落到29°C，白化完全消除', () => {
    let bleachBefore = calculateBleachingLevel(32);
    let bleachAfter = calculateBleachingLevel(29);
    console.log(`   温度 32°C → 29°C: 白化程度 ${bleachBefore} → ${bleachAfter}`);
    assert(bleachBefore === 0.5, '32°C时应该白化0.5');
    assert(bleachAfter === 0, '29°C时白化应该完全消除');
});

test('温度在阈值附近波动时白化正确响应', () => {
    const temperatures = [28, 31, 29, 32, 27, 30];
    const expectedBleach = [0, 0.25, 0, 0.5, 0, 0];
    temperatures.forEach((temp, i) => {
        const actual = calculateBleachingLevel(temp);
        assertApproxEqual(actual, expectedBleach[i], 0.001, `${temp}°C时`);
    });
});

console.log('');
console.log('📋 测试5: 钙化速率综合影响因素');
console.log('-'.repeat(50));

test('最优条件下钙化速率最大', () => {
    const optimalRate = calculateCalcificationRate(27, 8.2, 2800);
    const badConditionRate = calculateCalcificationRate(32, 7.6, 1600);
    console.log(`   最优条件(27°C, pH8.2, 2800): ${optimalRate.toFixed(2)} mm/年`);
    console.log(`   恶劣条件(32°C, pH7.6, 1600): ${badConditionRate.toFixed(2)} mm/年`);
    assert(optimalRate > 10, '最优条件下钙化速率应该超过10');
    assert(badConditionRate < optimalRate * 0.3, '恶劣条件下钙化速率应该显著降低');
});

test('碳酸盐浓度正相关于钙化速率', () => {
    const rateLow = calculateCalcificationRate(27, 8.2, 1500);
    const rateHigh = calculateCalcificationRate(27, 8.2, 2800);
    console.log(`   碳酸盐 1500 → 2800: ${rateLow.toFixed(2)} → ${rateHigh.toFixed(2)} mm/年`);
    assert(rateHigh > rateLow, '高碳酸盐浓度应该有更高的钙化速率');
});

test('极端条件下钙化速率接近0', () => {
    const rate = calculateCalcificationRate(35, 7.5, 1500);
    console.log(`   极端条件下钙化速率: ${rate.toFixed(3)} mm/年`);
    assert(rate < 1, '极端条件下钙化速率应该接近0');
});

console.log('');
console.log('📊 测试详细数据验证');
console.log('-'.repeat(50));

console.log('温度白化对照表:');
console.log('  温度 | 白化程度');
console.log('  -----|---------');
for (let t = 28; t <= 35; t++) {
    const bleach = calculateBleachingLevel(t);
    const indicator = bleach > 0.5 ? ' ⚠️' : '';
    console.log(`  ${t}°C  | ${bleach.toFixed(2)}${indicator}`);
}

console.log('');
console.log('pH对钙化速率影响表:');
console.log('  pH   | 钙化速率(mm/年) | 相对比率');
console.log('  -----|-----------------|----------');
const baseRate = calculateCalcificationRate(27, 8.2, 2200);
for (let ph = 7.5; ph <= 8.5; ph += 0.1) {
    const rate = calculateCalcificationRate(27, ph, 2200);
    const ratio = (rate / baseRate * 100).toFixed(0);
    console.log(`  ${ph.toFixed(1)}  | ${rate.toFixed(2).padStart(10)}      | ${ratio}%`);
}

console.log('');
console.log('='.repeat(70));
if (allPassed) {
    console.log('🎉 所有测试通过！模型验证成功！');
} else {
    console.log('❌ 部分测试失败，请检查模型实现。');
    process.exit(1);
}
console.log('='.repeat(70));