/**
 * Константы для игры "Палка-Мяч"
 * Единый центр хранения всех конфигураций, размеров, таймингов и цветовых схем.
 */

// --- Настройки игрового цикла ---
export const FPS = 30;
export const TICK_RATE = Math.floor(1000 / FPS);

// Оптимизация: Замораживаем объекты, чтобы они не становились реактивными
export const PADDLE = Object.freeze({
  WIDTH_NORMAL: 100,
  WIDTH_WIDE: 160,
  WIDTH_NARROW: 60,
  HEIGHT: 15,
  MARGIN_EDGE: 30
});

export const BALL = Object.freeze({
  RADIUS_NORMAL: 8,
  RADIUS_BIG: 14,
  MAX_SPEED_X: 9,
});

export const TIMERS = Object.freeze({
  POWERUP_DURATION: 10000,
  TELEPORT_COOLDOWN: 5000,
  SHIELD_OPACITY_STEP: 0.3
});

export const COLORS = Object.freeze({
  BACKGROUND: '#000000',
  PADDLE: '#FFFFFF',
  BALL_NORMAL: '#0074ff',
  BALL_FIRE: '#FF6A00',
  BALL_CHAOS: '#8A2BE2',
  BRICK_NORMAL: '#FFD54F',
  BRICK_DOUBLE: '#FF9800',
  BRICK_UNBREAKABLE: '#E0E0E0',
  BRICK_EXPLOSIVE: '#F44336',
  BRICK_EXPLOSIVE_CROSS: '#D32F2F',
  BRICK_DOTTED: '#B2EBF2',
  TELEPORT_ACTIVE: '#9C27B0',
  TELEPORT_INACTIVE: '#4A148C',
  BLACK_HOLE: '#FFFFFF',
  SHIELD: '#FFFFFF'
});

export const POWERUP_SIZE = 64;

export const POWERUPS = Object.freeze({
  fireball:     { type: 'good', color: '#4CAF50', icon: '/common/icons/fireball.png' }, 
  multiball:    { type: 'good', color: '#4CAF50', icon: '/common/icons/multiball.png' }, 
  big_ball:     { type: 'good', color: '#4CAF50', icon: '/common/icons/big_ball.png' }, 
  wide_paddle:  { type: 'good', color: '#4CAF50', icon: '/common/icons/wide_paddle.png' },  
  sticky:       { type: 'good', color: '#4CAF50', icon: '/common/icons/sticky.png' }, 
  shield:       { type: 'good', color: '#4CAF50', icon: '/common/icons/shield.png' }, 
  chaos_ball:   { type: 'bad',  color: '#F44336', icon: '/common/icons/chaos_ball.png' }, 
  armor_all:    { type: 'bad',  color: '#F44336', icon: '/common/icons/armor_all.png' }, 
  narrow_paddle:{ type: 'bad',  color: '#F44336', icon: '/common/icons/narrow_paddle.png' }, 
  mirror_input: { type: 'bad',  color: '#F44336', icon: '/common/icons/mirror_input.png' }  
});