// 像素贪吃蛇游戏 - 完整实现
class PixelSnakeGame {
    constructor() {
        // 游戏配置
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.gridSize = 20;
        this.tileCount = this.canvas.width / this.gridSize;

        // 游戏状态
        this.gameState = 'waiting'; // waiting, playing, paused, gameOver
        this.snake = [];
        this.direction = { x: 1, y: 0 };
        this.nextDirection = { x: 1, y: 0 };
        this.food = {};
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('snakeHighScore') || '0');
        this.level = 1;
        this.speed = 100; // 游戏速度(ms)
        this.gameLoop = null;

        // 游戏设置
        this.settings = {
            difficulty: 'normal',
            soundEnabled: true,
            gridEnabled: true
        };

        // 特殊食物
        this.specialFood = null;
        this.specialFoodTimer = 0;

        // 音效系统
        this.audioContext = null;
        this.sounds = {};

        this.init();
    }

    init() {
        this.setupCanvas();
        this.initEventListeners();
        this.initAudioSystem();
        this.updateUI();
        this.showOverlay('start');
    }

    setupCanvas() {
        // 设置画布渲染模式为像素化
        this.ctx.imageSmoothingEnabled = false;
        this.ctx.webkitImageSmoothingEnabled = false;
        this.ctx.mozImageSmoothingEnabled = false;
    }

    initEventListeners() {
        // 键盘控制
        document.addEventListener('keydown', (e) => this.handleKeyPress(e));

        // 方向按钮控制
        document.querySelectorAll('.control-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const direction = btn.dataset.direction;
                this.handleDirectionInput(direction);
            });
        });

        // 游戏按钮
        document.getElementById('startBtn').addEventListener('click', () => this.startGame());
        document.getElementById('restartBtn').addEventListener('click', () => this.restartGame());

        // 设置控制
        document.getElementById('difficulty').addEventListener('change', (e) => {
            this.setDifficulty(e.target.value);
        });

        document.getElementById('soundEnabled').addEventListener('change', (e) => {
            this.settings.soundEnabled = e.target.checked;
        });

        document.getElementById('gridEnabled').addEventListener('change', (e) => {
            this.settings.gridEnabled = e.target.checked;
            if (this.gameState === 'playing' || this.gameState === 'paused') {
                this.draw();
            }
        });
    }

    initAudioSystem() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.createSounds();
        } catch (error) {
            console.log('音频系统初始化失败:', error);
            this.settings.soundEnabled = false;
        }
    }

    createSounds() {
        // 创建像素风格音效
        this.sounds = {
            eat: () => this.playTone(440, 0.1, 'square'),
            gameOver: () => this.playTone(110, 0.5, 'sawtooth'),
            levelUp: () => this.playTone(880, 0.2, 'sine'),
            specialEat: () => this.playTone(660, 0.15, 'triangle'),
            turn: () => this.playTone(220, 0.05, 'square')
        };
    }

    playTone(frequency, duration, type = 'square') {
        if (!this.settings.soundEnabled || !this.audioContext) return;

        try {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            oscillator.type = type;
            oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);

            gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);

            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + duration);
        } catch (error) {
            console.log('音效播放失败:', error);
        }
    }

    handleKeyPress(e) {
        switch(e.key.toLowerCase()) {
            case 'arrowup':
            case 'w':
                e.preventDefault();
                this.handleDirectionInput('up');
                break;
            case 'arrowdown':
            case 's':
                e.preventDefault();
                this.handleDirectionInput('down');
                break;
            case 'arrowleft':
            case 'a':
                e.preventDefault();
                this.handleDirectionInput('left');
                break;
            case 'arrowright':
            case 'd':
                e.preventDefault();
                this.handleDirectionInput('right');
                break;
            case ' ':
                e.preventDefault();
                this.togglePause();
                break;
            case 'enter':
                e.preventDefault();
                if (this.gameState === 'waiting') {
                    this.startGame();
                } else if (this.gameState === 'gameOver') {
                    this.restartGame();
                }
                break;
        }
    }

    handleDirectionInput(direction) {
        if (this.gameState !== 'playing' && this.gameState !== 'paused') return;

        const directions = {
            up: { x: 0, y: -1 },
            down: { x: 0, y: 1 },
            left: { x: -1, y: 0 },
            right: { x: 1, y: 0 }
        };

        const newDir = directions[direction];

        // 防止蛇掉头
        if (this.snake.length > 1) {
            if (newDir.x === -this.direction.x && newDir.y === -this.direction.y) {
                return;
            }
        }

        this.nextDirection = newDir;

        if (this.gameState === 'playing' && newDir.x !== this.direction.x || newDir.y !== this.direction.y) {
            this.sounds.turn();
        }
    }

    setDifficulty(difficulty) {
        this.settings.difficulty = difficulty;

        const speeds = {
            easy: 150,
            normal: 100,
            hard: 60,
            extreme: 40
        };

        this.speed = speeds[difficulty];

        // 如果游戏正在进行，重新启动游戏循环
        if (this.gameState === 'playing') {
            clearInterval(this.gameLoop);
            this.gameLoop = setInterval(() => this.update(), this.speed);
        }
    }

    startGame() {
        this.resetGame();
        this.gameState = 'playing';
        this.hideOverlay();
        this.startGameLoop();
    }

    restartGame() {
        this.startGame();
    }

    resetGame() {
        // 初始化蛇
        this.snake = [
            { x: 10, y: 10 },
            { x: 9, y: 10 },
            { x: 8, y: 10 }
        ];

        this.direction = { x: 1, y: 0 };
        this.nextDirection = { x: 1, y: 0 };
        this.score = 0;
        this.level = 1;
        this.specialFood = null;
        this.specialFoodTimer = 0;

        this.generateFood();
        this.updateUI();
    }

    startGameLoop() {
        if (this.gameLoop) {
            clearInterval(this.gameLoop);
        }
        this.gameLoop = setInterval(() => this.update(), this.speed);
    }

    stopGameLoop() {
        if (this.gameLoop) {
            clearInterval(this.gameLoop);
            this.gameLoop = null;
        }
    }

    togglePause() {
        if (this.gameState === 'playing') {
            this.gameState = 'paused';
            this.stopGameLoop();
            this.showOverlay('pause');
        } else if (this.gameState === 'paused') {
            this.gameState = 'playing';
            this.hideOverlay();
            this.startGameLoop();
        }
    }

    update() {
        if (this.gameState !== 'playing') return;

        // 更新方向
        this.direction = { ...this.nextDirection };

        // 计算新头部位置
        const head = { ...this.snake[0] };
        head.x += this.direction.x;
        head.y += this.direction.y;

        // 检查碰撞
        if (this.checkCollision(head)) {
            this.gameOver();
            return;
        }

        // 添加新头部
        this.snake.unshift(head);

        // 检查是否吃到食物
        if (head.x === this.food.x && head.y === this.food.y) {
            this.eatFood();
        } else if (this.specialFood && head.x === this.specialFood.x && head.y === this.specialFood.y) {
            this.eatSpecialFood();
        } else {
            // 没吃到食物，移除尾部
            this.snake.pop();
        }

        // 更新特殊食物计时器
        this.updateSpecialFood();

        // 重新绘制
        this.draw();
    }

    checkCollision(head) {
        // 检查墙壁碰撞
        if (head.x < 0 || head.x >= this.tileCount || head.y < 0 || head.y >= this.tileCount) {
            return true;
        }

        // 检查自身碰撞
        for (let i = 1; i < this.snake.length; i++) {
            if (head.x === this.snake[i].x && head.y === this.snake[i].y) {
                return true;
            }
        }

        return false;
    }

    generateFood() {
        do {
            this.food = {
                x: Math.floor(Math.random() * this.tileCount),
                y: Math.floor(Math.random() * this.tileCount)
            };
        } while (this.isPositionOccupied(this.food.x, this.food.y));
    }

    generateSpecialFood() {
        if (this.specialFood || Math.random() > 0.1) return; // 10%概率生成特殊食物

        do {
            this.specialFood = {
                x: Math.floor(Math.random() * this.tileCount),
                y: Math.floor(Math.random() * this.tileCount),
                type: Math.random() > 0.5 ? 'golden' : 'rainbow'
            };
        } while (this.isPositionOccupied(this.specialFood.x, this.specialFood.y));

        this.specialFoodTimer = 50; // 特殊食物存在时间
    }

    updateSpecialFood() {
        if (this.specialFood) {
            this.specialFoodTimer--;
            if (this.specialFoodTimer <= 0) {
                this.specialFood = null;
            }
        }

        // 随机生成特殊食物
        if (!this.specialFood && Math.random() < 0.01) {
            this.generateSpecialFood();
        }
    }

    isPositionOccupied(x, y) {
        if (x === this.food.x && y === this.food.y) return true;
        if (this.specialFood && x === this.specialFood.x && y === this.specialFood.y) return true;

        for (const segment of this.snake) {
            if (x === segment.x && y === segment.y) return true;
        }

        return false;
    }

    eatFood() {
        this.score += 10;
        this.sounds.eat();

        // 检查升级
        if (this.score > 0 && this.score % 50 === 0) {
            this.levelUp();
        }

        this.generateFood();
        this.generateSpecialFood();
        this.updateUI();
    }

    eatSpecialFood() {
        const bonus = this.specialFood.type === 'golden' ? 50 : 30;
        this.score += bonus;
        this.sounds.specialEat();

        // 特殊效果
        this.canvas.classList.add('power-up-effect');
        setTimeout(() => {
            this.canvas.classList.remove('power-up-effect');
        }, 200);

        this.specialFood = null;
        this.updateUI();
    }

    levelUp() {
        this.level++;
        this.sounds.levelUp();

        // 提升速度
        if (this.speed > 30) {
            this.speed -= 10;
            this.stopGameLoop();
            this.startGameLoop();
        }

        // 显示升级效果
        this.showLevelUpEffect();
    }

    showLevelUpEffect() {
        const effect = document.createElement('div');
        effect.className = 'level-up-notification';
        effect.textContent = `LEVEL ${this.level}!`;
        effect.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            font-size: 24px;
            color: #4CAF50;
            z-index: 100;
            animation: pixel-blink 1s ease-out;
            pointer-events: none;
        `;

        this.canvas.parentElement.appendChild(effect);
        setTimeout(() => effect.remove(), 1000);
    }

    gameOver() {
        this.gameState = 'gameOver';
        this.stopGameLoop();
        this.sounds.gameOver();

        // 更新最高分
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('snakeHighScore', this.highScore.toString());
        }

        // 游戏结束效果
        this.canvas.classList.add('game-over-effect');
        setTimeout(() => {
            this.canvas.classList.remove('game-over-effect');
        }, 500);

        this.updateUI();
        this.showOverlay('gameOver');
    }

    draw() {
        // 清空画布
        this.ctx.fillStyle = '#0a0a0a';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // 绘制网格
        if (this.settings.gridEnabled) {
            this.drawGrid();
        }

        // 绘制食物
        this.drawFood();

        // 绘制特殊食物
        if (this.specialFood) {
            this.drawSpecialFood();
        }

        // 绘制蛇
        this.drawSnake();
    }

    drawGrid() {
        this.ctx.strokeStyle = '#1a1a1a';
        this.ctx.lineWidth = 1;

        for (let i = 0; i <= this.tileCount; i++) {
            const pos = i * this.gridSize;

            // 垂直线
            this.ctx.beginPath();
            this.ctx.moveTo(pos, 0);
            this.ctx.lineTo(pos, this.canvas.height);
            this.ctx.stroke();

            // 水平线
            this.ctx.beginPath();
            this.ctx.moveTo(0, pos);
            this.ctx.lineTo(this.canvas.width, pos);
            this.ctx.stroke();
        }
    }

    drawSnake() {
        this.snake.forEach((segment, index) => {
            const x = segment.x * this.gridSize;
            const y = segment.y * this.gridSize;

            // 头部特殊颜色
            if (index === 0) {
                this.ctx.fillStyle = '#4CAF50';
                this.ctx.fillRect(x + 2, y + 2, this.gridSize - 4, this.gridSize - 4);

                // 绘制眼睛
                this.ctx.fillStyle = '#ffffff';
                const eyeSize = 3;
                const eyeOffset = 5;

                if (this.direction.x === 1) { // 向右
                    this.ctx.fillRect(x + this.gridSize - eyeOffset, y + 4, eyeSize, eyeSize);
                    this.ctx.fillRect(x + this.gridSize - eyeOffset, y + this.gridSize - 7, eyeSize, eyeSize);
                } else if (this.direction.x === -1) { // 向左
                    this.ctx.fillRect(x + eyeOffset - eyeSize, y + 4, eyeSize, eyeSize);
                    this.ctx.fillRect(x + eyeOffset - eyeSize, y + this.gridSize - 7, eyeSize, eyeSize);
                } else if (this.direction.y === -1) { // 向上
                    this.ctx.fillRect(x + 4, y + eyeOffset - eyeSize, eyeSize, eyeSize);
                    this.ctx.fillRect(x + this.gridSize - 7, y + eyeOffset - eyeSize, eyeSize, eyeSize);
                } else { // 向下
                    this.ctx.fillRect(x + 4, y + this.gridSize - eyeOffset, eyeSize, eyeSize);
                    this.ctx.fillRect(x + this.gridSize - 7, y + this.gridSize - eyeOffset, eyeSize, eyeSize);
                }
            } else {
                // 身体渐变颜色
                const gradient = 1 - (index / this.snake.length) * 0.5;
                this.ctx.fillStyle = `rgba(76, 175, 80, ${gradient})`;
                this.ctx.fillRect(x + 3, y + 3, this.gridSize - 6, this.gridSize - 6);
            }

            // 边框
            this.ctx.strokeStyle = '#2E7D32';
            this.ctx.lineWidth = 1;
            this.ctx.strokeRect(x + 2, y + 2, this.gridSize - 4, this.gridSize - 4);
        });
    }

    drawFood() {
        const x = this.food.x * this.gridSize;
        const y = this.food.y * this.gridSize;

        // 食物动画效果
        const pulse = Math.sin(Date.now() * 0.005) * 2 + 2;

        this.ctx.fillStyle = '#F44336';
        this.ctx.fillRect(x + pulse, y + pulse, this.gridSize - pulse * 2, this.gridSize - pulse * 2);

        // 食物边框
        this.ctx.strokeStyle = '#B71C1C';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(x + pulse, y + pulse, this.gridSize - pulse * 2, this.gridSize - pulse * 2);
    }

    drawSpecialFood() {
        const x = this.specialFood.x * this.gridSize;
        const y = this.specialFood.y * this.gridSize;

        // 特殊食物动画
        const pulse = Math.sin(Date.now() * 0.01) * 3 + 3;

        if (this.specialFood.type === 'golden') {
            // 金色食物
            this.ctx.fillStyle = '#FFD700';
            this.ctx.fillRect(x + pulse, y + pulse, this.gridSize - pulse * 2, this.gridSize - pulse * 2);
            this.ctx.strokeStyle = '#FFA500';
        } else {
            // 彩虹食物
            const gradient = this.ctx.createLinearGradient(x, y, x + this.gridSize, y + this.gridSize);
            gradient.addColorStop(0, '#FF6B6B');
            gradient.addColorStop(0.5, '#4ECDC4');
            gradient.addColorStop(1, '#45B7D1');

            this.ctx.fillStyle = gradient;
            this.ctx.fillRect(x + pulse, y + pulse, this.gridSize - pulse * 2, this.gridSize - pulse * 2);
            this.ctx.strokeStyle = '#ffffff';
        }

        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(x + pulse, y + pulse, this.gridSize - pulse * 2, this.gridSize - pulse * 2);
    }

    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('highScore').textContent = this.highScore;
        document.getElementById('level').textContent = this.level;
    }

    showOverlay(type) {
        const overlay = document.getElementById('gameOverlay');
        const title = document.getElementById('overlayTitle');
        const message = document.getElementById('overlayMessage');
        const startBtn = document.getElementById('startBtn');
        const restartBtn = document.getElementById('restartBtn');

        overlay.classList.remove('hidden');

        switch(type) {
            case 'start':
                title.textContent = '像素贪吃蛇';
                message.textContent = '使用方向键控制移动，吃到红色食物得分';
                startBtn.classList.remove('hidden');
                restartBtn.classList.add('hidden');
                break;
            case 'pause':
                title.textContent = '游戏暂停';
                message.textContent = '按空格键继续游戏';
                startBtn.classList.add('hidden');
                restartBtn.classList.add('hidden');
                break;
            case 'gameOver':
                title.textContent = '游戏结束';
                message.textContent = `最终得分: ${this.score} | 最高分: ${this.highScore}`;
                startBtn.classList.add('hidden');
                restartBtn.classList.remove('hidden');
                break;
        }
    }

    hideOverlay() {
        document.getElementById('gameOverlay').classList.add('hidden');
    }
}

// 游戏初始化
document.addEventListener('DOMContentLoaded', () => {
    const game = new PixelSnakeGame();

    // 添加CSS动画
    const style = document.createElement('style');
    style.textContent = `
        @keyframes levelUpNotification {
            0% {
                opacity: 0;
                transform: translate(-50%, -50%) scale(0.5);
            }
            50% {
                opacity: 1;
                transform: translate(-50%, -50%) scale(1.2);
            }
            100% {
                opacity: 0;
                transform: translate(-50%, -50%) scale(1);
            }
        }

        .level-up-notification {
            animation: levelUpNotification 1s ease-out;
        }
    `;
    document.head.appendChild(style);

    // 防止页面滚动
    document.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
            e.preventDefault();
        }
    });

    // 移动端触摸控制支持
    let touchStartX = 0;
    let touchStartY = 0;

    document.addEventListener('touchstart', (e) => {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
    });

    document.addEventListener('touchend', (e) => {
        if (!touchStartX || !touchStartY) return;

        const touchEndX = e.changedTouches[0].clientX;
        const touchEndY = e.changedTouches[0].clientY;

        const diffX = touchEndX - touchStartX;
        const diffY = touchEndY - touchStartY;

        if (Math.abs(diffX) > Math.abs(diffY)) {
            if (diffX > 0) {
                game.handleDirectionInput('right');
            } else {
                game.handleDirectionInput('left');
            }
        } else {
            if (diffY > 0) {
                game.handleDirectionInput('down');
            } else {
                game.handleDirectionInput('up');
            }
        }

        touchStartX = 0;
        touchStartY = 0;
    });
});