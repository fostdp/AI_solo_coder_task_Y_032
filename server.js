const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static('public'));

const db = new sqlite3.Database('./coral_reef.db', (err) => {
    if (err) {
        console.error('数据库连接失败:', err.message);
    } else {
        console.log('已连接到SQLite数据库');
    }
});

const DOWNSAMPLING_STRATEGY = {
    LEVEL_0: { maxAge: 0, sampleRate: 1, name: '实时' },
    LEVEL_1: { maxAge: 86400000, sampleRate: 0.5, name: '24小时内' },
    LEVEL_2: { maxAge: 604800000, sampleRate: 0.25, name: '7天内' },
    LEVEL_3: { maxAge: 2592000000, sampleRate: 0.1, name: '30天内' },
    LEVEL_4: { maxAge: 31536000000, sampleRate: 0.02, name: '1年内' },
    LEVEL_5: { maxAge: Infinity, sampleRate: 0.005, name: '归档' }
};

const SCHMITT_TRIGGER_CONFIG = {
    BLEACHING: {
        THRESHOLD_ON: 30.2,
        THRESHOLD_OFF: 29.8,
        HYSTERESIS: 0.4
    },
    ACIDIFICATION: {
        THRESHOLD_ON: 7.6,
        THRESHOLD_OFF: 7.8,
        HYSTERESIS: 0.2
    }
};

db.serialize(() => {
    db.run(`
        CREATE TABLE IF NOT EXISTS snapshots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            temperature REAL NOT NULL,
            ph REAL NOT NULL,
            carbonate REAL NOT NULL,
            reef_data TEXT NOT NULL,
            sample_level INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS parameter_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            temperature REAL NOT NULL,
            ph REAL NOT NULL,
            carbonate REAL NOT NULL,
            calcification_rate REAL NOT NULL,
            bleaching_level REAL NOT NULL,
            trigger_state TEXT DEFAULT 'NORMAL',
            recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`CREATE INDEX IF NOT EXISTS idx_snapshots_created ON snapshots(created_at)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_snapshots_level ON snapshots(sample_level)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_history_recorded ON parameter_history(recorded_at)`);
});

function getDownsamplingLevel(createdAt) {
    const age = Date.now() - new Date(createdAt).getTime();
    
    if (age <= DOWNSAMPLING_STRATEGY.LEVEL_1.maxAge) return 0;
    if (age <= DOWNSAMPLING_STRATEGY.LEVEL_2.maxAge) return 1;
    if (age <= DOWNSAMPLING_STRATEGY.LEVEL_3.maxAge) return 2;
    if (age <= DOWNSAMPLING_STRATEGY.LEVEL_4.maxAge) return 3;
    return 4;
}

function downsampleReefData(reefData, level) {
    if (!reefData.cs || level === 0) return reefData;
    
    const strategies = [
        { coralTarget: 15, branchReduction: 0 },
        { coralTarget: 12, branchReduction: 0.2 },
        { coralTarget: 10, branchReduction: 0.4 },
        { coralTarget: 6, branchReduction: 0.6 },
        { coralTarget: 3, branchReduction: 0.8 }
    ];
    
    const strategy = strategies[Math.min(level, strategies.length - 1)];
    
    if (reefData.cs.length > strategy.coralTarget) {
        const step = Math.ceil(reefData.cs.length / strategy.coralTarget);
        const sampledCorals = [];
        
        for (let i = 0; i < reefData.cs.length; i += step) {
            const group = reefData.cs.slice(i, i + step);
            const avgCoral = {
                x: Math.round(group.reduce((sum, c) => sum + c.x, 0) / group.length / 10) * 10,
                h: Math.round(group.reduce((sum, c) => sum + c.h, 0) / group.length / 2) * 2,
                c: group[Math.floor(group.length / 2)].c,
                he: (group.reduce((sum, c) => sum + parseFloat(c.he), 0) / group.length).toFixed(2)
            };
            sampledCorals.push(avgCoral);
        }
        
        return {
            ...reefData,
            cs: sampledCorals,
            sl: level
        };
    }
    
    return { ...reefData, sl: level };
}

function applySchmittTrigger(currentTemp, currentPh, lastState) {
    const bleachConfig = SCHMITT_TRIGGER_CONFIG.BLEACHING;
    const acidConfig = SCHMITT_TRIGGER_CONFIG.ACIDIFICATION;
    
    let bleachState = lastState?.bleachState || 'NORMAL';
    let acidState = lastState?.acidState || 'NORMAL';
    
    if (bleachState === 'NORMAL' && currentTemp >= bleachConfig.THRESHOLD_ON) {
        bleachState = 'BLEACHING';
    } else if (bleachState === 'BLEACHING' && currentTemp <= bleachConfig.THRESHOLD_OFF) {
        bleachState = 'NORMAL';
    }
    
    if (acidState === 'NORMAL' && currentPh <= acidConfig.THRESHOLD_ON) {
        acidState = 'ACIDIFIED';
    } else if (acidState === 'ACIDIFIED' && currentPh >= acidConfig.THRESHOLD_OFF) {
        acidState = 'NORMAL';
    }
    
    return {
        bleachState,
        acidState,
        combinedState: `${bleachState}_${acidState}`
    };
}

app.get('/api/config', (req, res) => {
    res.json({
        downsampling: DOWNSAMPLING_STRATEGY,
        schmittTrigger: SCHMITT_TRIGGER_CONFIG
    });
});

app.get('/api/snapshots', (req, res) => {
    const useDownsampling = req.query.downsample !== 'false';
    
    db.all('SELECT * FROM snapshots ORDER BY created_at DESC', [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
        } else {
            let processedRows = rows;
            
            if (useDownsampling) {
                processedRows = rows.map(row => {
                    const level = getDownsamplingLevel(row.created_at);
                    if (level > 0 && row.sample_level !== level) {
                        const reefData = JSON.parse(row.reef_data);
                        const downsampled = downsampleReefData(reefData, level);
                        return { ...row, reef_data: JSON.stringify(downsampled), sample_level: level };
                    }
                    return row;
                });
            }
            
            res.json(processedRows);
        }
    });
});

app.post('/api/snapshots', (req, res) => {
    const { name, temperature, ph, carbonate, reef_data } = req.body;
    
    const level = 0;
    const finalReefData = typeof reef_data === 'string' ? reef_data : JSON.stringify(reef_data);
    
    const sql = 'INSERT INTO snapshots (name, temperature, ph, carbonate, reef_data, sample_level) VALUES (?, ?, ?, ?, ?, ?)';
    const params = [name, temperature, ph, carbonate, finalReefData, level];
    
    db.run(sql, params, function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
        } else {
            res.json({ id: this.lastID, message: '快照保存成功', sample_level: level });
        }
    });
});

app.post('/api/snapshots/downsample', (req, res) => {
    db.all('SELECT * FROM snapshots', [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        let updated = 0;
        const stmt = db.prepare('UPDATE snapshots SET reef_data = ?, sample_level = ? WHERE id = ?');
        
        rows.forEach(row => {
            const level = getDownsamplingLevel(row.created_at);
            if (level > 0 && row.sample_level !== level) {
                const reefData = JSON.parse(row.reef_data);
                const downsampled = downsampleReefData(reefData, level);
                stmt.run(JSON.stringify(downsampled), level, row.id);
                updated++;
            }
        });
        
        stmt.finalize();
        res.json({ processed: rows.length, updated, message: `完成年度降采样，更新${updated}条记录` });
    });
});

app.delete('/api/snapshots/:id', (req, res) => {
    db.run('DELETE FROM snapshots WHERE id = ?', req.params.id, function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
        } else {
            res.json({ message: '快照删除成功', changes: this.changes });
        }
    });
});

app.post('/api/history', (req, res) => {
    const { temperature, ph, carbonate, calcification_rate, bleaching_level, last_state } = req.body;
    
    const triggerState = applySchmittTrigger(temperature, ph, last_state);
    
    const sql = 'INSERT INTO parameter_history (temperature, ph, carbonate, calcification_rate, bleaching_level, trigger_state) VALUES (?, ?, ?, ?, ?, ?)';
    const params = [temperature, ph, carbonate, calcification_rate, bleaching_level, triggerState.combinedState];
    
    db.run(sql, params, function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
        } else {
            res.json({ 
                message: '参数记录成功', 
                trigger_state: triggerState
            });
        }
    });
});

app.get('/api/history', (req, res) => {
    const limit = parseInt(req.query.limit) || 100;
    const useDownsampling = req.query.downsample !== 'false';
    
    db.all('SELECT * FROM parameter_history ORDER BY recorded_at DESC LIMIT ?', [limit], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
        } else {
            let result = rows.reverse();
            
            if (useDownsampling && result.length > limit * 0.5) {
                const sampleRate = Math.min(1, limit / result.length);
                result = result.filter((_, i) => i % Math.ceil(1 / sampleRate) === 0);
            }
            
            res.json(result);
        }
    });
});

app.get('/api/snapshots/stats', (req, res) => {
    db.all(`
        SELECT 
            sample_level,
            COUNT(*) as count,
            MIN(created_at) as oldest,
            MAX(created_at) as newest
        FROM snapshots 
        GROUP BY sample_level
        ORDER BY sample_level
    `, [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
        } else {
            const stats = {
                by_level: rows,
                strategy: DOWNSAMPLING_STRATEGY,
                total_count: rows.reduce((sum, r) => sum + r.count, 0)
            };
            res.json(stats);
        }
    });
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const server = app.listen(PORT, () => {
    console.log(`珊瑚礁模拟服务器运行在 http://localhost:${PORT}`);
    console.log(`配置API: http://localhost:${PORT}/api/config`);
    console.log(`快照统计: http://localhost:${PORT}/api/snapshots/stats`);
});

process.on('SIGINT', () => {
    db.close((err) => {
        if (err) {
            console.error(err.message);
        }
        console.log('数据库连接已关闭');
        server.close(() => process.exit(0));
    });
});
