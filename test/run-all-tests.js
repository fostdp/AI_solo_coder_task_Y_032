const { spawnSync } = require('child_process');
const path = require('path');

console.log('╔══════════════════════════════════════════════════════════════════╗');
console.log('║           🧪 珊瑚礁钙化与白化模拟 - 综合测试套件                   ║');
console.log('╚══════════════════════════════════════════════════════════════════╝');
console.log('');

const tests = [
    {
        name: '钙化与白化数学模型测试',
        file: 'calcification-model.test.js',
        description: '验证温度触发白化、pH抑制钙化、白化恢复机制'
    },
    {
        name: '礁体快照API与几何完整性测试',
        file: 'snapshot-api.test.js',
        description: '验证后端快照存储、加载和几何数据完整性'
    }
];

let totalPassed = 0;
let totalFailed = 0;

tests.forEach((test, index) => {
    console.log(`[${index + 1}/${tests.length}] ${test.name}`);
    console.log(`📝 描述: ${test.description}`);
    console.log('─'.repeat(70));
    
    const result = spawnSync('node', [path.join(__dirname, test.file)], {
        encoding: 'utf8',
        stdio: 'pipe'
    });
    
    console.log(result.stdout);
    
    if (result.stderr) {
        console.error('错误输出:');
        console.error(result.stderr);
    }
    
    if (result.status === 0) {
        totalPassed++;
    } else {
        totalFailed++;
    }
    
    console.log('');
});

console.log('╔══════════════════════════════════════════════════════════════════╗');
console.log('║                          📊 测试结果汇总                           ║');
console.log('╠══════════════════════════════════════════════════════════════════╣');
console.log(`║  总测试数: ${tests.length.toString().padEnd(48)}║`);
console.log(`║  ✅ 通过: ${totalPassed.toString().padEnd(51)}║`);
console.log(`║  ❌ 失败: ${totalFailed.toString().padEnd(51)}║`);
console.log('╠══════════════════════════════════════════════════════════════════╣');

if (totalFailed === 0) {
    console.log('║  🎉 所有测试通过！珊瑚礁模拟系统验证成功！                        ║');
} else {
    console.log('║  ⚠️  部分测试失败，请检查相关实现                                 ║');
}
console.log('╚══════════════════════════════════════════════════════════════════╝');

process.exit(totalFailed > 0 ? 1 : 0);