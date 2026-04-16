/**
 * Procedural Level Generator для игры "Палка-Мяч" v2.0
 * Оптимизировано для Xiaomi Vela OS (RTOS)
 *
 * Изменения v2.0:
 *  - _getRandomPattern: инверсия, XOR-слияние паттернов
 *  - _applyFormModifiers: flipV, кирпичный сдвиг строк, sparse/dense режимы
 *  - _passMovingBricks: новый проход, присваивает модификатор 'moving'
 *  - _placeSpecials: асимметричные телепорты, до 2 чёрных дыр, комбо-режим
 *  - _assignBonuses: вариативное кол-во, пространственное смещение к игроку
 *  - constructor: параметр difficulty (1–10)
 */

import { COLORS } from './Constants.js';

// --- Константы пулов бонусов ---
const GOOD_BONUSES = ['fireball', 'multiball', 'big_ball', 'wide_paddle', 'sticky', 'shield'];
const BAD_BONUSES  = ['chaos_ball', 'armor_all', 'narrow_paddle', 'mirror_input'];

// --- Базовые паттерны уровней (6 колонок x 8 строк) ---
// 1 - есть блок, 0 - пустота
const PATTERNS = {
  full: [
    [1,1,1,1,1,1],[1,1,1,1,1,1],[1,1,1,1,1,1],[1,1,1,1,1,1],
    [1,1,1,1,1,1],[1,1,1,1,1,1],[1,1,1,1,1,1],[1,1,1,1,1,1]
  ],
  pyramid: [
    [0,0,0,0,0,0],[0,0,1,1,0,0],[0,1,1,1,1,0],[0,1,1,1,1,0],
    [1,1,1,1,1,1],[1,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  hourglass: [
    [1,1,1,1,1,1],[0,1,1,1,1,0],[0,0,1,1,0,0],[0,0,1,1,0,0],
    [0,0,1,1,0,0],[0,1,1,1,1,0],[1,1,1,1,1,1],[0,0,0,0,0,0]
  ],
  diamond: [
    [0,0,1,1,0,0],[0,1,1,1,1,0],[1,1,1,1,1,1],[1,1,1,1,1,1],
    [0,1,1,1,1,0],[0,0,1,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  u_shape: [
    [1,1,0,0,1,1],[1,1,0,0,1,1],[1,1,0,0,1,1],[1,1,0,0,1,1],
    [1,1,1,1,1,1],[0,1,1,1,1,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  columns: [
    [0,1,0,0,1,0],[0,1,0,0,1,0],[0,1,0,0,1,0],[0,1,0,0,1,0],
    [0,1,0,0,1,0],[0,1,0,0,1,0],[0,1,0,0,1,0],[0,1,0,0,1,0]
  ],
  checkerboard: [
    [1,0,1,0,1,0],[0,1,0,1,0,1],[1,0,1,0,1,0],[0,1,0,1,0,1],
    [1,0,1,0,1,0],[0,1,0,1,0,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  smile: [
    [0,1,1,1,1,0],[1,0,0,0,0,1],[1,0,1,1,0,1],[1,0,0,0,0,1],
    [1,1,0,0,1,1],[0,1,1,1,1,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  cross: [
    [0,0,1,1,0,0],[0,0,1,1,0,0],[1,1,1,1,1,1],[1,1,1,1,1,1],
    [0,0,1,1,0,0],[0,0,1,1,0,0],[0,0,1,1,0,0],[0,0,0,0,0,0]
  ],
  x_shape: [
    [1,0,0,0,0,1],[0,1,0,0,1,0],[0,0,1,1,0,0],[0,0,1,1,0,0],
    [0,1,0,0,1,0],[1,0,0,0,0,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  frame: [
    [1,1,1,1,1,1],[1,0,0,0,0,1],[1,0,0,0,0,1],[1,0,0,0,0,1],
    [1,0,0,0,0,1],[1,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  double_frame: [
    [1,1,1,1,1,1],[1,0,0,0,0,1],[1,0,1,1,0,1],[1,0,1,1,0,1],
    [1,0,0,0,0,1],[1,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  stripes_h: [
    [1,1,1,1,1,1],[0,0,0,0,0,0],[1,1,1,1,1,1],[0,0,0,0,0,0],
    [1,1,1,1,1,1],[0,0,0,0,0,0],[1,1,1,1,1,1],[0,0,0,0,0,0]
  ],
  stripes_v: [
    [1,0,1,0,1,0],[1,0,1,0,1,0],[1,0,1,0,1,0],[1,0,1,0,1,0],
    [1,0,1,0,1,0],[1,0,1,0,1,0],[1,0,1,0,1,0],[1,0,1,0,1,0]
  ],
  stairs_l: [
    [1,0,0,0,0,0],[1,1,0,0,0,0],[1,1,1,0,0,0],[1,1,1,1,0,0],
    [1,1,1,1,1,0],[1,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  stairs_zig: [
    [1,1,0,0,0,0],[0,0,1,1,0,0],[0,0,0,0,1,1],[0,0,1,1,0,0],
    [1,1,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  zigzag: [
    [1,0,1,0,1,0],[1,0,1,0,1,0],[0,1,0,1,0,1],[0,1,0,1,0,1],
    [1,0,1,0,1,0],[1,0,1,0,1,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  heart: [
    [0,1,0,0,1,0],[1,1,1,1,1,1],[1,1,1,1,1,1],[0,1,1,1,1,0],
    [0,0,1,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  arrow_up: [
    [0,0,1,1,0,0],[0,1,1,1,1,0],[1,1,1,1,1,1],[0,0,1,1,0,0],
    [0,0,1,1,0,0],[0,0,1,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  arrow_down: [
    [0,0,1,1,0,0],[0,0,1,1,0,0],[0,0,1,1,0,0],[1,1,1,1,1,1],
    [0,1,1,1,1,0],[0,0,1,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  arrow_right: [
    [0,0,0,1,0,0],[0,1,1,1,1,0],[1,1,1,1,1,1],[0,1,1,1,1,0],
    [0,0,0,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  wings: [
    [0,0,0,0,0,0],[1,0,0,0,0,1],[1,1,0,0,1,1],[1,1,1,1,1,1],
    [1,1,0,0,1,1],[1,0,0,0,0,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  bat: [
    [1,0,0,0,0,1],[1,1,0,0,1,1],[1,1,1,1,1,1],[0,1,1,1,1,0],
    [0,0,1,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  bowtie: [
    [1,1,0,0,1,1],[0,1,0,0,1,0],[0,0,1,1,0,0],[0,0,1,1,0,0],
    [0,1,0,0,1,0],[1,1,0,0,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  castle: [
    [1,0,1,0,1,1],[1,1,1,1,1,1],[0,1,1,1,1,0],[0,1,1,1,1,0],
    [0,1,0,0,1,0],[0,1,0,0,1,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  fish: [
    [0,0,1,0,0,0],[0,1,1,1,0,0],[1,1,1,1,1,0],[1,1,1,1,1,1],
    [1,1,1,1,1,0],[0,1,1,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  mushroom: [
    [0,0,1,1,0,0],[0,1,1,1,1,0],[1,1,1,1,1,1],[1,1,1,1,1,1],
    [0,0,1,1,0,0],[0,0,1,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  tree: [
    [0,0,1,1,0,0],[0,1,1,1,1,0],[1,1,1,1,1,1],[0,1,1,1,1,0],
    [1,1,1,1,1,1],[0,0,1,1,0,0],[0,0,1,1,0,0],[0,0,0,0,0,0]
  ],
  crown: [
    [1,0,1,0,1,0],[1,1,1,1,1,1],[0,1,1,1,1,0],[0,0,1,1,0,0],
    [0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  butterfly: [
    [1,0,0,0,0,1],[1,1,0,0,1,1],[0,1,1,1,1,0],[0,1,1,1,1,0],
    [1,1,0,0,1,1],[1,0,0,0,0,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  lightning: [
    [0,0,0,1,1,0],[0,0,1,1,0,0],[0,1,1,1,0,0],[0,0,1,1,0,0],
    [0,0,0,1,1,0],[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  spiral: [
    [1,1,1,1,1,1],[1,0,0,0,0,0],[1,0,1,1,1,0],[1,0,1,0,0,0],
    [1,0,1,1,0,0],[1,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  snake: [
    [1,1,1,1,1,0],[0,0,0,0,1,0],[0,1,1,1,1,0],[0,1,0,0,0,0],
    [0,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  letter_H: [
    [1,0,0,0,0,1],[1,0,0,0,0,1],[1,1,1,1,1,1],[1,1,1,1,1,1],
    [1,0,0,0,0,1],[1,0,0,0,0,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  letter_W: [
    [1,0,0,0,0,1],[1,0,0,0,0,1],[1,0,0,0,0,1],[1,0,1,1,0,1],
    [1,0,1,1,0,1],[1,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  triangle_tl: [
    [1,1,1,1,1,1],[1,1,1,1,1,0],[1,1,1,1,0,0],[1,1,1,0,0,0],
    [1,1,0,0,0,0],[1,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  borders: [
    [1,1,1,1,1,1],[1,0,0,0,0,1],[1,0,0,0,0,1],[1,0,0,0,0,1],
    [1,0,0,0,0,1],[1,0,0,0,0,1],[1,1,1,1,1,1],[0,0,0,0,0,0]
  ],
  diag_wide: [
    [1,1,0,0,0,0],[0,1,1,0,0,0],[0,0,1,1,0,0],[0,0,0,1,1,0],
    [0,0,0,0,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  plus: [
    [0,0,1,1,0,0],[0,0,1,1,0,0],[1,1,1,1,1,1],[1,1,1,1,1,1],
    [0,0,1,1,0,0],[0,0,1,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  hash: [
    [0,1,0,0,1,0],[1,1,1,1,1,1],[0,1,0,0,1,0],[0,1,0,0,1,0],
    [1,1,1,1,1,1],[0,1,0,0,1,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  volcano: [
    [0,0,1,1,0,0],[0,1,0,0,1,0],[0,1,0,0,1,0],[1,0,0,0,0,1],
    [1,0,0,0,0,1],[1,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  rocket: [
    [0,0,1,1,0,0],[0,1,1,1,1,0],[1,1,1,1,1,1],[1,1,1,1,1,1],
    [0,1,0,0,1,0],[1,0,0,0,0,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  fortress: [
    [1,0,1,0,1,0],[1,1,1,1,1,1],[1,0,0,0,0,1],[1,0,1,1,0,1],
    [1,0,0,0,0,1],[1,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  bubbles: [
    [0,1,0,0,1,0],[1,0,0,0,0,1],[0,1,0,0,1,0],[0,0,0,0,0,0],
    [0,1,0,0,1,0],[1,0,0,0,0,1],[0,1,0,0,1,0],[0,0,0,0,0,0]
  ],
  pipes: [
    [1,1,0,0,1,1],[0,1,0,0,1,0],[0,1,1,1,1,0],[0,1,0,0,1,0],
    [0,1,0,0,1,0],[1,1,0,0,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  snowflake: [
    [0,0,1,1,0,0],[0,1,1,1,1,0],[1,1,0,0,1,1],[1,1,0,0,1,1],
    [0,1,1,1,1,0],[0,0,1,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  maze: [
    [1,0,1,1,1,0],[1,0,1,0,0,0],[1,1,1,0,1,1],[0,0,0,0,1,0],
    [0,1,1,1,1,0],[0,1,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  invader: [
    [0,1,0,0,1,0],[1,0,1,1,0,1],[1,1,1,1,1,1],[0,1,1,1,1,0],
    [0,0,1,1,0,0],[0,1,0,0,1,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  pac_ghost: [
    [0,1,1,1,1,0],[1,0,1,0,1,1],[1,1,1,1,1,1],[1,1,1,1,1,1],
    [1,1,1,1,1,1],[1,0,1,0,1,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  star: [
    [0,0,1,1,0,0],[1,1,1,1,1,1],[0,1,1,1,1,0],[0,1,1,1,1,0],
    [1,1,0,0,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  moon: [
    [0,0,1,1,1,0],[0,1,1,0,0,0],[1,1,0,0,0,0],[1,1,0,0,0,0],
    [0,1,1,0,0,0],[0,0,1,1,1,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  planet: [
    [0,0,1,1,0,0],[0,1,1,1,1,0],[1,1,1,1,1,1],[0,1,1,1,1,0],
    [0,0,1,1,0,0],[1,1,0,0,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  rows_sparse: [
    [0,0,0,0,0,0],[1,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0],
    [1,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0],[1,1,1,1,1,1]
  ],
  funnel: [
    [1,1,1,1,1,1],[0,1,1,1,1,0],[0,0,1,1,0,0],[0,0,1,1,0,0],
    [0,1,1,1,1,0],[1,1,1,1,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  book: [
    [0,1,1,1,1,0],[0,1,0,0,1,0],[0,1,1,1,1,0],[0,1,0,0,1,0],
    [0,1,1,1,1,0],[0,1,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  double_cross: [
    [0,1,0,1,0,0],[1,1,1,1,1,0],[0,1,0,1,0,0],[0,1,0,1,0,0],
    [1,1,1,1,1,0],[0,1,0,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  chaos1: [
    [1,0,1,1,0,1],[0,1,1,0,1,0],[1,1,0,1,1,0],[0,0,1,0,0,1],
    [1,0,0,1,0,1],[0,1,1,0,1,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  chaos2: [
    [1,1,0,1,0,0],[0,1,1,0,1,1],[1,0,0,1,0,1],[1,0,1,1,0,0],
    [0,1,0,0,1,1],[1,1,0,1,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  blocks_2x2: [
    [1,1,0,0,1,1],[1,1,0,0,1,1],[0,0,1,1,0,0],[0,0,1,1,0,0],
    [1,1,0,0,1,1],[1,1,0,0,1,1],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ],
  fence: [
    [1,0,1,0,1,0],[1,0,1,0,1,0],[1,0,1,0,1,0],[1,1,1,1,1,1],
    [0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]
  ]
};

// ---------------------------------------------------------------------------

export default class LevelGen {
  /**
   * @param {number} gameWidth    - Ширина экрана устройства
   * @param {number} gameHeight   - Высота экрана устройства
   * @param {string} shape        - Форма экрана ('circle', 'rect', 'pill-shaped')
   * @param {number} [difficulty] - Сложность 1–10 (влияет на бонусы и спец-объекты)
   */
  constructor(gameWidth, gameHeight, shape, difficulty = 1, ecoMode = false) {
    this.gameWidth  = gameWidth;
    this.gameHeight = gameHeight;
    this.shape      = shape;
    this.difficulty = Math.max(1, Math.min(10, difficulty));
    this.ecoMode    = ecoMode; // Сохраняем флаг
    this.cols = 6;
    this.rows = 8;
  }

  generate() {
    // 1. Создаем матрицу уровня из случайного паттерна + трансформ
    let grid = this._getRandomPattern();

    // 2. Рандомизируем силуэт (макро-модификаторы)
    grid = this._applyFormModifiers(grid);

    // 3. Умная расстановка спец-блоков
    grid = this._passExplosivesAndArmor(grid);
    grid = this._passUnbreakables(grid);
    grid = this._passDottedLines(grid);
    // Если НЕ ЭКО РЕЖИМ, генерируем движущиеся блоки
    if (!this.ecoMode) {
      grid = this._passMovingBricks(grid);  
    }
    // 4. Интеграция спец-элементов
    const specials = this._placeSpecials(grid);

    // 5. Распределение бонусов
    grid = this._assignBonuses(grid);

    // 6. Конвертация в плоский массив рендер-объектов
    return this._convertToRenderData(grid, specials);
  }

  // ---------------------------------------------------------------------------
  // ШАГ 1: паттерн + трансформ на уровне целочисленной матрицы
  // ---------------------------------------------------------------------------

  _getRandomPattern() {
    const keys = Object.keys(PATTERNS);
    const key  = keys[Math.floor(Math.random() * keys.length)];

    // Глубокое копирование в целочисленную матрицу
    let raw = PATTERNS[key].map(row => [...row]);

    const t = Math.random();

    if (t < 0.18) {
      // --- Инверсия: пустые клетки становятся блоками и наоборот ---
      // Особенно интересна для полых/контурных паттернов (frame, borders, spiral…)
      const inverted = raw.map(row => row.map(v => v === 1 ? 0 : 1));
      if (this._countCells(inverted) >= 4) raw = inverted;

    } else if (t < 0.34) {
      // --- XOR-слияние двух паттернов ---
      // Дает совершенно неожиданные гибриды: например, diamond XOR checkerboard
      const key2 = keys[Math.floor(Math.random() * keys.length)];
      const raw2  = PATTERNS[key2];
      const xored = raw.map((row, r) => row.map((v, c) => v ^ raw2[r][c]));
      if (this._countCells(xored) >= 4) raw = xored;

    } else if (t < 0.45) {
      // --- OR-слияние: объединяем два паттерна (получается плотнее) ---
      const key2 = keys[Math.floor(Math.random() * keys.length)];
      const raw2  = PATTERNS[key2];
      const ored = raw.map((row, r) => row.map((v, c) => v | raw2[r][c]));
      // OR → инвертируем чтобы получить "дырявую" версию (AND ~A ~B)
      const anded = ored.map(row => row.map(v => v === 1 ? 0 : 1));
      if (this._countCells(anded) >= 4) raw = anded;
      else if (this._countCells(ored) >= 4) raw = ored;
    }
    // иначе: берём паттерн как есть (~55% случаев)

    return raw.map(row =>
      row.map(v => v === 1 ? { type: 'normal', modifier: null, bonus: null } : null)
    );
  }

  // ---------------------------------------------------------------------------
  // ШАГ 2: макро-модификаторы силуэта
  // ---------------------------------------------------------------------------

  _applyFormModifiers(grid) {
    const r = Math.random();

    if (r < 0.15) {
      // Горизонтальный флип
      grid.forEach(row => row.reverse());

    } else if (r < 0.28) {
      // Вертикальный флип (уровень "перевёрнут")
      grid.reverse();

    } else if (r < 0.42) {
      // Кирпичная кладка: нечётные строки сдвигаются вправо на 1
      // Создаёт диагональный/кирпичный эффект на любом паттерне
      grid.forEach((row, i) => {
        if (i % 2 === 1) {
          row.unshift(row.pop());   // последний → в начало
        }
      });

    } else if (r < 0.53) {
      // Sparse: убираем ~25% блоков, оставляем воздух
      for (let row of grid) {
        for (let c = 0; c < this.cols; c++) {
          if (row[c] && Math.random() > 0.75) row[c] = null;
        }
      }
      this._ensureMinBlocks(grid, 5);

    } else if (r < 0.64) {
      // Dense: заполняем ~20% пустот
      for (let row of grid) {
        for (let c = 0; c < this.cols; c++) {
          if (!row[c] && Math.random() > 0.8) {
            row[c] = { type: 'normal', modifier: null, bonus: null };
          }
        }
      }

    } else if (r < 0.73) {
      // Обрезка верхней или нижней строки
      const target = Math.random() > 0.5 ? 0 : this.rows - 1;
      grid[target] = new Array(this.cols).fill(null);

    } else if (r < 0.82) {
      // Горизонтальный флип + кирпичная кладка (комбо)
      grid.forEach(row => row.reverse());
      grid.forEach((row, i) => {
        if (i % 2 === 0) row.push(row.shift()); // первый → в конец
      });
    }
    // остальные ~18%: без изменений

    return grid;
  }

  // ---------------------------------------------------------------------------
  // ПРОХОДЫ ПО БЛОКАМ
  // ---------------------------------------------------------------------------

  _passExplosivesAndArmor(grid) {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!grid[r][c]) continue;

        if (this._getNeighborsCount(grid, r, c) >= 3 && Math.random() > 0.8) {
          grid[r][c].type = Math.random() > 0.8 ? 'explosive_cross' : 'explosive';

          const neighbors = this._getValidNeighborsCoords(r, c);
          neighbors.forEach(n => {
            if (grid[n.r][n.c] && grid[n.r][n.c].type === 'normal') {
              grid[n.r][n.c].type = 'double';
            }
          });
        }
      }
    }
    return grid;
  }

  _passUnbreakables(grid) {
    let placed = 0;
    const maxUnbreakables = 3;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!grid[r][c] || grid[r][c].type !== 'normal') continue;

        if (placed < maxUnbreakables && Math.random() > 0.85) {
          const rowCount = grid[r].filter(cell => cell && cell.type === 'unbreakable').length;
          if (rowCount < this.cols - 2) {
            grid[r][c].type = 'unbreakable';
            placed++;
          }
        }
      }
    }
    return grid;
  }

  _passDottedLines(grid) {
    for (let c = 0; c < this.cols; c++) {
      for (let r = this.rows - 1; r >= 0; r--) {
        // РАЗРЕШАЕМ ЛЮБЫМ БЛОКАМ БЫТЬ ПРИЗРАКАМИ (кроме неразрушимых)
        if (grid[r][c] && grid[r][c].type !== 'unbreakable') {
          // Шанс появления призрака
          if (Math.random() > 0.7) grid[r][c].modifier = 'dotted';
          break;
        }
      }
    }
    return grid;
  }

  /**
   * НОВЫЙ ПРОХОД: присваивает модификатор 'moving' блокам в строках,
   * где есть достаточно пространства для движения.
   * Moving имеет смысл только если в строке ≥2 пустых клетки.
   */
  _passMovingBricks(grid) {
    for (let r = 0; r < this.rows; r++) {
      const blockCount = grid[r].filter(Boolean).length;
      const emptyCount = this.cols - blockCount;

      // Нужно хотя бы 2 пустых клетки (иначе некуда двигаться)
      if (emptyCount < 2) continue;

      for (let c = 0; c < this.cols; c++) {
        // Только normal-блоки без уже установленного модификатора
        if (grid[r][c] && grid[r][c].type === 'normal' && grid[r][c].modifier === null) {
          // Чем больше пространства — тем выше шанс движущегося блока
          const chance = emptyCount >= 4 ? 0.65 : 0.8;
          if (Math.random() > chance) {
            grid[r][c].modifier = 'moving';
          }
        }
      }
    }
    return grid;
  }

  // ---------------------------------------------------------------------------
  // ШАГ 4: специальные объекты
  // ---------------------------------------------------------------------------

  /**
   * Улучшения vs v1:
   *  - Телепорты: любые 2 пустых клетки (не только края, не обязательно симметрично)
   *  - Чёрных дыр: до 2 штук
   *  - Новый режим: комбо телепорт + чёрная дыра
   *  - Вероятности зависят от difficulty
   */
  _placeSpecials(grid) {
    const specials = { teleports: [], blackHoles: [] };

    // Собираем все пустые клетки (кроме крайних строк — там ракетки)
    const emptyCells = [];
    for (let r = 1; r < this.rows - 1; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!grid[r][c]) emptyCells.push({ r, c });
      }
    }

    if (emptyCells.length < 2) return specials;
    this._shuffleArray(emptyCells);

    const rand = Math.random();
    // На высокой сложности больше шанс опасных/комбо вариантов
    const bhThreshold   = 0.25 + this.difficulty * 0.015;  // 0.265–0.40
    const comboThreshold = bhThreshold + 0.1;

    if (rand < 0.28) {
      // --- 2 телепорта: выбираем клетки на расстоянии ≥3 по манхэттену ---
      const tp1 = emptyCells[0];
      const tp2 = emptyCells.find(cell =>
        Math.abs(cell.r - tp1.r) + Math.abs(cell.c - tp1.c) >= 3
      );
      if (tp2) {
        specials.teleports.push(tp1, tp2);
      }

    } else if (rand < bhThreshold) {
      // --- 1–2 чёрных дыры ---
      specials.blackHoles.push(emptyCells[0]);
      // Вторая дыра — с вероятностью, растущей со сложностью
      const secondBHChance = 0.15 + this.difficulty * 0.04; // 0.19–0.55
      if (emptyCells.length >= 2 && Math.random() < secondBHChance) {
        // Вторая дыра — не ближе 2 ячеек от первой
        const bh2 = emptyCells.find((cell, i) =>
          i > 0 &&
          Math.abs(cell.r - emptyCells[0].r) + Math.abs(cell.c - emptyCells[0].c) >= 2
        );
        if (bh2) specials.blackHoles.push(bh2);
      }

    } else if (rand < comboThreshold && emptyCells.length >= 3) {
      // --- Комбо: 2 телепорта + 1 чёрная дыра ---
      const tp1 = emptyCells[0];
      const tp2 = emptyCells.find((cell, i) =>
        i > 0 && Math.abs(cell.r - tp1.r) + Math.abs(cell.c - tp1.c) >= 3
      );
      if (tp2) {
        specials.teleports.push(tp1, tp2);
        const bh = emptyCells.find(cell => cell !== tp1 && cell !== tp2);
        if (bh) specials.blackHoles.push(bh);
      }
    }
    // иначе: без спец-объектов

    return specials;
  }

  // ---------------------------------------------------------------------------
  // ШАГ 5: бонусы
  // ---------------------------------------------------------------------------

  /**
   * Улучшения vs v1:
   *  - Вариативное кол-во (2–4 хороших, 0–2 плохих)
   *  - На высокой сложности больше плохих бонусов
   *  - Пространственное смещение: бонусы чаще падают из нижних строк
   *    (ближе к ракетке → легче поймать → чаще попадаются в игре)
   */
// Внутри LevelGen.js замените метод _assignBonuses на следующий:
_assignBonuses(grid) {
  const normalBricks = [];
  for (let r = 0; r < this.rows; r++) {
    for (let c = 0; c < this.cols; c++) {
      if (grid[r][c] && grid[r][c].type === 'normal') {
        normalBricks.push({ r, c });
      }
    }
  }

  if (normalBricks.length === 0) return grid;

  // Пространственный вес: блоки ниже (большой r) получают выше приоритет.
  normalBricks.sort((a, b) =>
    (b.r - a.r) * 2 + (Math.random() * 2 - 1)
  );

  const maxGood  = Math.min(4, Math.max(2, Math.floor(normalBricks.length * 0.25)));
  const maxBad   = this.difficulty <= 3 ? 1 : this.difficulty <= 7 ? 2 : 3;

  const goodCount = 2 + Math.floor(Math.random() * (maxGood - 1));
  const badCount  = 1 + (this.difficulty >= 4 && Math.random() > 0.7 ? 1 : 0);
  const finalBad  = Math.min(badCount, maxBad);

  // --- НОВАЯ ЛОГИКА ВЫБОРА БОНУСОВ ---
  // Уникальные бонусы (только 1 раз за уровень)
  const UNIQUE_POWERUPS = ['big_ball', 'wide_paddle', 'narrow_paddle'];
  
  // Пулы доступных бонусов
  let availableGood = [...GOOD_BONUSES];
  let availableBad  = [...BAD_BONUSES];
  
  const levelBonuses = [];

  // Набираем хорошие бонусы
  for(let i = 0; i < goodCount; i++) {
    if (availableGood.length === 0) break;
    
    let idx = Math.floor(Math.random() * availableGood.length);
    let bonus = availableGood[idx];
    levelBonuses.push(bonus);
    
    // Если бонус в списке уникальных, удаляем его из пула (больше не выпадет)
    // Обычные бонусы (например, fireball) остаются в пуле и могут выпасть дважды!
    if (UNIQUE_POWERUPS.includes(bonus)) {
      availableGood.splice(idx, 1);
    }
  }

  // Набираем плохие бонусы
  for(let i = 0; i < finalBad; i++) {
    if (availableBad.length === 0) break;
    
    let idx = Math.floor(Math.random() * availableBad.length);
    let bonus = availableBad[idx];
    levelBonuses.push(bonus);
    
    if (UNIQUE_POWERUPS.includes(bonus)) {
      availableBad.splice(idx, 1);
    }
  }

  // Перемешиваем итоговый массив бонусов, чтобы хорошие и плохие шли вперемешку
  this._shuffleArray(levelBonuses);

  // Раздаем бонусы блокам
  for (let i = 0; i < levelBonuses.length && i < normalBricks.length; i++) {
    const { r, c } = normalBricks[i];
    grid[r][c].bonus = levelBonuses[i];
  }

  return grid;
}

  // ---------------------------------------------------------------------------
  // ШАГ 6: конвертация в рендер-данные (без изменений)
  // ---------------------------------------------------------------------------

  _convertToRenderData(grid, specials) {
    const renderData = { bricks: [], teleports: [], blackHoles: [] };

    const maxPlayAreaWidth = this.shape === 'circle'
      ? this.gameWidth * 0.7
      : this.gameWidth * 0.9;
    const playAreaHeight = this.gameHeight * 0.45;
    const gap = 4;

    const brickWidth  = Math.floor((maxPlayAreaWidth - (this.cols - 1) * gap) / this.cols);
    const brickHeight = Math.floor((playAreaHeight  - (this.rows - 1) * gap) / this.rows);

    const actualPlayAreaWidth = brickWidth * this.cols + gap * (this.cols - 1);
    const startX = (this.gameWidth - actualPlayAreaWidth) / 2;
    const startY = this.gameHeight * 0.15;

    const getColor = (type) => {
      switch (type) {
        case 'normal':          return COLORS.BRICK_NORMAL;
        case 'double':          return COLORS.BRICK_DOUBLE;
        case 'unbreakable':     return COLORS.BRICK_UNBREAKABLE;
        case 'explosive':       return COLORS.BRICK_EXPLOSIVE;
        case 'explosive_cross': return COLORS.BRICK_EXPLOSIVE_CROSS;
        default:                return '#FFFFFF';
      }
    };

    const levelId = Date.now(); 
    let idCounter = 0;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (grid[r][c]) {
          renderData.bricks.push({
            id:          levelId + '_' + (idCounter++),
            x:           Math.floor(startX + c * (brickWidth + gap)),
            y:           Math.floor(startY + r * (brickHeight + gap)),
            width:       brickWidth,
            height:      brickHeight,
            type:        grid[r][c].type,
            modifier:    grid[r][c].modifier,
            hiddenBonus: grid[r][c].bonus,
            active:      true,
            color:       getColor(grid[r][c].type)
          });
        }
      }
    }

    specials.teleports.forEach(t => {
      renderData.teleports.push({
        id:     levelId + '_' + (idCounter++),
        x:      Math.floor(startX + t.c * (brickWidth + gap) + brickWidth / 2),
        y:      Math.floor(startY + t.r * (brickHeight + gap) + brickHeight / 2),
        radius: Math.floor(brickHeight * 0.8),
        active: true
      });
    });

    specials.blackHoles.forEach(b => {
      renderData.blackHoles.push({
        id:     levelId + '_' + (idCounter++),
        x:      Math.floor(startX + b.c * (brickWidth + gap) + brickWidth / 2),
        y:      Math.floor(startY + b.r * (brickHeight + gap) + brickHeight / 2),
        radius: Math.floor(brickHeight * 0.8),
        active: true
      });
    });

    return renderData;
  }

  // ---------------------------------------------------------------------------
  // ХЕЛПЕРЫ
  // ---------------------------------------------------------------------------

  /** Подсчёт блоков в целочисленной матрице (до конвертации) */
  _countCells(rawGrid) {
    let count = 0;
    for (let r = 0; r < rawGrid.length; r++)
      for (let c = 0; c < rawGrid[r].length; c++)
        if (rawGrid[r][c] === 1) count++;
    return count;
  }

  /** Гарантирует минимальное кол-во блоков после sparse-трансформа */
  _ensureMinBlocks(grid, min) {
      // Считаем блоки вручную, не создавая мусорных массивов
      let total = 0;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (grid[r][c]) total++;
        }
      }
    if (total >= min) return;
    // Восстанавливаем случайные блоки пока не наберём минимум
    outer:
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!grid[r][c]) {
          grid[r][c] = { type: 'normal', modifier: null, bonus: null };
          if (grid.flat().filter(Boolean).length >= min) break outer;
        }
      }
    }
  }

  _getNeighborsCount(grid, r, c) {
    return this._getValidNeighborsCoords(r, c)
      .filter(n => grid[n.r][n.c] !== null).length;
  }

  _getValidNeighborsCoords(r, c) {
    const coords = [];
    if (r > 0)            coords.push({ r: r - 1, c });
    if (r < this.rows - 1) coords.push({ r: r + 1, c });
    if (c > 0)            coords.push({ r, c: c - 1 });
    if (c < this.cols - 1) coords.push({ r, c: c + 1 });
    return coords;
  }

  _shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
}