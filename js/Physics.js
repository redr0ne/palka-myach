/**
 * Physics Engine для игры "Палка-Мяч"
 * Оптимизировано для Vela OS: круглый экран заменен на 12-угольник (Dodecagon)
 * Строгая нормализация скорости предотвращает баги ускорения/замедления.
 */
export default class PhysicsEngine {
  constructor(gameWidth, gameHeight, shape) {
    this.width = gameWidth;
    this.height = gameHeight;
    this.shape = shape;
    this.centerX = gameWidth / 2;
    this.centerY = gameHeight / 2;
    this.screenRadius = gameWidth / 2; 

    this.result = {
      isOutOfBounds: false,   
      outOfBoundsSide: null,  
      hitBrick: null,         
      teleportTo: null,       
      hitBlackHole: false,    
      paddleHit: null         
    };
  }

  updateBall(ball, paddles, bricks, specials) {
    this._resetResult();

    const r = ball.size;
    const d = r * 2; 
    let nextX = ball.x + ball.dx;
    let nextY = ball.y + ball.dy;

    // --- 1. Поражение (пропуск нижней ракетки) ---
    if (nextY >= paddles.bottom.y + paddles.bottom.h) {
      this.result.isOutOfBounds = true;
      this.result.outOfBoundsSide = 'bottom';
      return this.result; 
    }

    // --- 2. Верхняя стенка (только для прямоугольных экранов) ---
    if (nextY <= 0 && this.shape !== 'circle') {
      nextY = 0;
      ball.dy = Math.abs(ball.dy); 
    }

    // --- 3. Боковые стенки (12-угольник для круглых часов) ---
    if (this.shape === 'circle') {
      const dxC = (nextX + r) - this.centerX;
      const dyC = (nextY + r) - this.centerY;
      
      const absX = Math.abs(dxC);
      const absY = Math.abs(dyC);

      // Константы для нормалей 12-угольника
      const C30 = 0.8660254; // cos(30)
      const S30 = 0.5;       // sin(30)

      // Расстояния до граней
      const d1 = absX;
      const d2 = absX * C30 + absY * S30;
      const d3 = absX * S30 + absY * C30;
      const d4 = absY; 

      const maxD = Math.max(d1, d2, d3, d4);
      const maxDist = this.screenRadius - r;

      if (maxD >= maxDist && nextY < paddles.bottom.y) {
        let nx = 0, ny = 0;
        
        // Определяем нормаль грани, с которой столкнулись
        if (maxD === d1)      { nx = 1; ny = 0; }
        else if (maxD === d2) { nx = C30; ny = S30; }
        else if (maxD === d3) { nx = S30; ny = C30; }
        else                  { nx = 0; ny = 1; }

        nx *= Math.sign(dxC) || 1;
        ny *= Math.sign(dyC) || 1;

        const dotProduct = ball.dx * nx + ball.dy * ny;

        // Отражаем вектор скорости, только если мяч летит в сторону стены
        if (dotProduct > 0) {
          ball.dx = ball.dx - 2 * dotProduct * nx;
          ball.dy = ball.dy - 2 * dotProduct * ny;
        }

        // Выталкиваем мяч обратно внутрь
        const overlap = maxD - maxDist + 1;
        nextX -= nx * overlap;
        nextY -= ny * overlap;
      }
    } else {
      // Квадратные часы
      if (nextX <= 0) {
        nextX = 0;
        ball.dx = Math.abs(ball.dx); 
      } else if (nextX + d >= this.width) {
        nextX = this.width - d;
        ball.dx = -Math.abs(ball.dx); 
      }
    }

    // --- 4. Ракетки ---
    if (ball.dy > 0 && nextY + d >= paddles.bottom.y && nextY <= paddles.bottom.y + paddles.bottom.h &&
        nextX + d >= paddles.bottom.x && nextX <= paddles.bottom.x + paddles.bottom.w) {
        ball.dy = -Math.abs(ball.dy);
        nextY = paddles.bottom.y - d;
        ball.dx = ((nextX + r) - (paddles.bottom.x + paddles.bottom.w / 2)) * 0.15; 
        
        // Ограничиваем слишком пологие углы отскока
        if (Math.abs(ball.dx) > Math.abs(ball.dy) * 2) ball.dx = Math.sign(ball.dx) * Math.abs(ball.dy) * 2;
        this.result.paddleHit = 'bottom';
    }
    else if (ball.dy < 0 && nextY <= paddles.top.y + paddles.top.h && nextY + d >= paddles.top.y &&
             nextX + d >= paddles.top.x && nextX <= paddles.top.x + paddles.top.w) {
        ball.dy = Math.abs(ball.dy); 
        nextY = paddles.top.y + paddles.top.h;
        ball.dx = ((nextX + r) - (paddles.top.x + paddles.top.w / 2)) * 0.15;
        
        if (Math.abs(ball.dx) > Math.abs(ball.dy) * 2) ball.dx = Math.sign(ball.dx) * Math.abs(ball.dy) * 2;
        this.result.paddleHit = 'top';
    }

    // --- 5. Блоки (AABB) ---
    if (nextY > this.height * 0.05 && nextY < this.height * 0.85) {
      for (let i = 0; i < bricks.length; i++) {
        let b = bricks[i];
        if (!b.active) continue;
        if (b.modifier === 'dotted' && ball.dy < 0) continue; 

        if (nextX + d > b.x && nextX < b.x + b.width && nextY + d > b.y && nextY < b.y + b.height) {
            this.result.hitBrick = b;
            
            if (!ball.isFireball) {
              let overlapLeft = (nextX + d) - b.x;
              let overlapRight = (b.x + b.width) - nextX;
              let overlapTop = (nextY + d) - b.y;
              let overlapBottom = (b.y + b.height) - nextY;

              let minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

              if (minOverlap === overlapTop) {
                ball.dy = -Math.abs(ball.dy);
                nextY = b.y - d;
              } else if (minOverlap === overlapBottom) {
                ball.dy = Math.abs(ball.dy);
                nextY = b.y + b.height;
              } else if (minOverlap === overlapLeft) {
                ball.dx = -Math.abs(ball.dx);
                nextX = b.x - d;
              } else if (minOverlap === overlapRight) {
                ball.dx = Math.abs(ball.dx);
                nextX = b.x + b.width;
              }
            }
            break; 
        }
      }
    }

    // --- 6. Телепорты ---
    if (specials.teleportsActive && specials.teleports.length === 2) {
      for (let i = 0; i < 2; i++) {
        let t = specials.teleports[i];
        let dX = (nextX + r) - t.x;
        let dY = (nextY + r) - t.y;
        if (dX * dX + dY * dY < t.radius * t.radius) {
          let other = specials.teleports[1 - i]; 
          nextX = other.x - r; nextY = other.y - r;
          this.result.teleportTo = { x: nextX, y: nextY };
          break;
        }
      }
    }
    // --- 7. Черные дыры ---
    if (specials.blackHoles.length > 0) {
      for (let i = 0; i < specials.blackHoles.length; i++) {
        let bh = specials.blackHoles[i];
        let dX = (nextX + r) - bh.x;
        let dY = (nextY + r) - bh.y;
        if (dX * dX + dY * dY < bh.radius * bh.radius) {
          this.result.hitBlackHole = true;
          break;
        }
      }
    }

    // СТРОГАЯ НОРМАЛИЗАЦИЯ СКОРОСТИ
    if (ball.speed) {
      const currentSpeed = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy);
      if (currentSpeed > 0) {
        ball.dx = (ball.dx / currentSpeed) * ball.speed;
        ball.dy = (ball.dy / currentSpeed) * ball.speed;
      }
    }

    ball.x = nextX;
    ball.y = nextY;
    return this.result;
  }

  _resetResult() {
    this.result.isOutOfBounds = false; this.result.hitBrick = null; 
    this.result.teleportTo = null; this.result.hitBlackHole = false; this.result.paddleHit = null;
  }
}