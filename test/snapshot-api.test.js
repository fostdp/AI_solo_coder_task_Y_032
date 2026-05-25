const http = require('http');

const BASE_URL = 'http://localhost:3001';

function makeRequest(method, path, data = null) {
    return new Promise((resolve, reject) => {
        const options = {
            method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        const req = http.request(`${BASE_URL}${path}`, options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    resolve({
                        status: res.statusCode,
                        data: JSON.parse(body)
                    });
                } catch (e) {
                    resolve({ status: res.statusCode, data: body });
                }
            });
        });

        req.on('error', reject);
        if (data) req.write(JSON.stringify(data));
        req.end();
    });
}

console.log('='.repeat(70));
console.log('🗄️  礁体快照API测试套件');
console.log('='.repeat(70));
console.log('');

let allPassed = true;
let createdSnapshotId = null;

const testCoralsData = [
    { x: 100, baseY: 450, height: 50, type: 0, color: { r: 255, g: 107, b: 107 }, health: 1 },
    { x: 200, baseY: 450, height: 65, type: 1, color: { r: 130, g: 255, b: 177 }, health: 1 },
    { x: 300, baseY: 450, height: 45, type: 2, color: { r: 162, g: 210, b: 255 }, health: 0.8 }
];

const testSnapshotData = {
    name: '测试快照 - 几何完整性验证',
    temperature: 27,
    ph: 8.2,
    carbonate: 2200,
    reef_data: {
        corals: testCoralsData,
        time: 100,
        reefHeight: 5.3
    }
};

async function test(name, fn) {
    try {
        await fn();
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

async function runTests() {
    console.log('📋 测试1: 保存礁体快照');
    console.log('-'.repeat(50));

    await test('创建新快照成功返回200', async () => {
        const res = await makeRequest('POST', '/api/snapshots', testSnapshotData);
        assert(res.status === 200, `期望状态200，实际${res.status}`);
        assert(res.data.id, '应该返回快照ID');
        createdSnapshotId = res.data.id;
        console.log(`   创建的快照ID: ${createdSnapshotId}`);
    });

    console.log('');
    console.log('📋 测试2: 获取快照列表');
    console.log('-'.repeat(50));

    let snapshots = [];
    await test('获取快照列表成功', async () => {
        const res = await makeRequest('GET', '/api/snapshots');
        assert(res.status === 200, `期望状态200，实际${res.status}`);
        assert(Array.isArray(res.data), '应该返回数组');
        snapshots = res.data;
        console.log(`   获取到 ${snapshots.length} 个快照`);
    });

    console.log('');
    console.log('📋 测试3: 礁体形态快照几何完整性验证');
    console.log('-'.repeat(50));

    await test('快照包含所有必需字段', async () => {
        const snapshot = snapshots.find(s => s.id === createdSnapshotId);
        assert(snapshot, '应该能找到刚创建的快照');
        assert(snapshot.name, '应该包含name字段');
        assert(snapshot.temperature !== undefined, '应该包含temperature字段');
        assert(snapshot.ph !== undefined, '应该包含ph字段');
        assert(snapshot.carbonate !== undefined, '应该包含carbonate字段');
        assert(snapshot.reef_data, '应该包含reef_data字段');
        assert(snapshot.created_at, '应该包含created_at字段');
    });

    let loadedReefData = null;
    await test('reef_data JSON解析成功', async () => {
        const snapshot = snapshots.find(s => s.id === createdSnapshotId);
        loadedReefData = typeof snapshot.reef_data === 'string' 
            ? JSON.parse(snapshot.reef_data) 
            : snapshot.reef_data;
        assert(loadedReefData.corals, '应该包含corals数组');
        assert(Array.isArray(loadedReefData.corals), 'corals应该是数组');
    });

    await test('珊瑚几何数据完整性 - 位置坐标', async () => {
        const corals = loadedReefData.corals;
        corals.forEach((coral, i) => {
            assert(coral.x !== undefined, `珊瑚${i}应该有x坐标`);
            assert(coral.baseY !== undefined, `珊瑚${i}应该有baseY坐标`);
            assert(typeof coral.x === 'number', `珊瑚${i}的x应该是数字`);
            assert(typeof coral.baseY === 'number', `珊瑚${i}的baseY应该是数字`);
            assert(coral.x >= 0, `珊瑚${i}的x坐标应该非负`);
            assert(coral.baseY >= 0, `珊瑚${i}的baseY坐标应该非负`);
        });
        console.log(`   珊瑚位置坐标验证通过，共${corals.length}个珊瑚`);
    });

    await test('珊瑚几何数据完整性 - 高度尺寸', async () => {
        const corals = loadedReefData.corals;
        corals.forEach((coral, i) => {
            assert(coral.height !== undefined, `珊瑚${i}应该有height属性`);
            assert(typeof coral.height === 'number', `珊瑚${i}的height应该是数字`);
            assert(coral.height > 0, `珊瑚${i}高度应该大于0`);
            assert(coral.height < 200, `珊瑚${i}高度应该在合理范围内`);
        });
        const heights = corals.map(c => c.height);
        console.log(`   珊瑚高度范围: ${Math.min(...heights).toFixed(1)} - ${Math.max(...heights).toFixed(1)}`);
    });

    await test('珊瑚几何数据完整性 - 颜色信息', async () => {
        const corals = loadedReefData.corals;
        corals.forEach((coral, i) => {
            assert(coral.color, `珊瑚${i}应该有color属性`);
            assert(coral.color.r !== undefined, `珊瑚${i}应该有红色通道`);
            assert(coral.color.g !== undefined, `珊瑚${i}应该有绿色通道`);
            assert(coral.color.b !== undefined, `珊瑚${i}应该有蓝色通道`);
            assert(coral.color.r >= 0 && coral.color.r <= 255, `珊瑚${i}红色通道在0-255范围内`);
            assert(coral.color.g >= 0 && coral.color.g <= 255, `珊瑚${i}绿色通道在0-255范围内`);
            assert(coral.color.b >= 0 && coral.color.b <= 255, `珊瑚${i}蓝色通道在0-255范围内`);
        });
        console.log(`   珊瑚颜色通道验证通过`);
    });

    await test('珊瑚几何数据完整性 - 健康状态', async () => {
        const corals = loadedReefData.corals;
        corals.forEach((coral, i) => {
            assert(coral.health !== undefined, `珊瑚${i}应该有health属性`);
            assert(typeof coral.health === 'number', `珊瑚${i}的health应该是数字`);
            assert(coral.health >= 0 && coral.health <= 1, `珊瑚${i}健康值应该在0-1范围内`);
        });
        console.log(`   珊瑚健康状态验证通过`);
    });

    await test('礁体整体形态数据完整', async () => {
        assert(loadedReefData.time !== undefined, '应该包含模拟时间');
        assert(loadedReefData.reefHeight !== undefined, '应该包含礁体高度');
        assert(loadedReefData.reefHeight >= 0, '礁体高度应该非负');
        console.log(`   礁体高度: ${loadedReefData.reefHeight} cm`);
        console.log(`   模拟时间: ${loadedReefData.time} 年`);
    });

    await test('存储前后几何数据一致性', async () => {
        const originalCorals = testSnapshotData.reef_data.corals;
        const loadedCorals = loadedReefData.corals;
        
        assert(loadedCorals.length === originalCorals.length, '珊瑚数量应该一致');
        
        originalCorals.forEach((orig, i) => {
            const loaded = loadedCorals[i];
            assert(loaded.x === orig.x, `珊瑚${i}的x坐标一致`);
            assert(loaded.baseY === orig.baseY, `珊瑚${i}的baseY坐标一致`);
            assert(loaded.height === orig.height, `珊瑚${i}的height一致`);
            assert(loaded.color.r === orig.color.r, `珊瑚${i}的红色一致`);
            assert(loaded.color.g === orig.color.g, `珊瑚${i}的绿色一致`);
            assert(loaded.color.b === orig.color.b, `珊瑚${i}的蓝色一致`);
            assert(loaded.health === orig.health, `珊瑚${i}的health一致`);
        });
        console.log(`   存储前后几何数据完全一致`);
    });

    console.log('');
    console.log('📋 测试4: 多快照场景下几何数据隔离性');
    console.log('-'.repeat(50));

    const bleachedSnapshotData = {
        name: '白化状态快照',
        temperature: 33,
        ph: 7.8,
        carbonate: 2000,
        reef_data: {
            corals: testCoralsData.map(c => ({ ...c, health: 0.3, height: c.height * 0.9 })),
            time: 200,
            reefHeight: 4.8
        }
    };

    let secondSnapshotId = null;
    await test('创建不同状态的第二个快照', async () => {
        const res = await makeRequest('POST', '/api/snapshots', bleachedSnapshotData);
        secondSnapshotId = res.data.id;
        assert(res.status === 200, '第二个快照创建成功');
        console.log(`   第二个快照ID: ${secondSnapshotId}`);
    });

    await test('两个快照数据隔离完整', async () => {
        const res = await makeRequest('GET', '/api/snapshots');
        const allSnaps = res.data;
        const snap1 = allSnaps.find(s => s.id === createdSnapshotId);
        const snap2 = allSnaps.find(s => s.id === secondSnapshotId);
        
        const data1 = typeof snap1.reef_data === 'string' ? JSON.parse(snap1.reef_data) : snap1.reef_data;
        const data2 = typeof snap2.reef_data === 'string' ? JSON.parse(snap2.reef_data) : snap2.reef_data;
        
        assert(snap1.temperature === 27, '第一个快照温度正确');
        assert(snap2.temperature === 33, '第二个快照温度正确');
        assert(data1.corals[0].health === 1, '第一个快照珊瑚健康');
        assert(data2.corals[0].health === 0.3, '第二个快照珊瑚白化');
        console.log(`   快照数据隔离验证通过`);
    });

    console.log('');
    console.log('📋 测试5: 快照删除功能');
    console.log('-'.repeat(50));

    await test('删除快照成功', async () => {
        const res1 = await makeRequest('DELETE', `/api/snapshots/${secondSnapshotId}`);
        assert(res1.status === 200, '删除第二个快照应该成功');
        
        const res2 = await makeRequest('DELETE', `/api/snapshots/${createdSnapshotId}`);
        assert(res2.status === 200, '删除第一个快照应该成功');
        console.log(`   测试快照已清理`);
    });

    console.log('');
    console.log('📊 快照几何完整性测试总结');
    console.log('-'.repeat(50));
    console.log('验证的几何属性:');
    console.log('  ✓ 珊瑚位置坐标 (x, baseY)');
    console.log('  ✓ 珊瑚高度尺寸 (height)');
    console.log('  ✓ 珊瑚颜色信息 (RGB)');
    console.log('  ✓ 珊瑚健康状态 (health)');
    console.log('  ✓ 礁体整体高度');
    console.log('  ✓ 模拟时间记录');
    console.log('  ✓ 存储前后数据一致性');
    console.log('  ✓ 多快照数据隔离性');

    console.log('');
    console.log('='.repeat(70));
    if (allPassed) {
        console.log('🎉 所有API测试通过！礁体快照存储几何完整性验证成功！');
    } else {
        console.log('❌ 部分测试失败，请检查API实现。');
        process.exit(1);
    }
    console.log('='.repeat(70));
}

runTests().catch(err => {
    console.error('测试执行失败:', err.message);
    process.exit(1);
});