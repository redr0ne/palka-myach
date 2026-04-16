/**
 * Haptics Manager для игры "Палка-Мяч"
 * Оснащен защитой от крашей (Graceful Degradation) для устройств вроде Band 9 Pro
 */
import vibrator from '@system.vibrator';
import app from '@system.app';

class Haptics {
  constructor() {
    this.isEnabled = true;
    this.supportsComplex = false;

    // Безопасно проверяем, поддерживает ли текущее устройство сложную вибрацию
    try {
      if (typeof app.canIUse === 'function') {
        this.supportsComplex = app.canIUse('@system.vibrator.start');
      } else {
        // Фолбэк для старых прошивок
        this.supportsComplex = typeof vibrator.start === 'function';
      }
    } catch (e) {
      this.supportsComplex = false;
    }
  }

  /**
   * Включение/отключение вибрации (вызывается из Настроек)
   */
  setEnabled(status) {
    this.isEnabled = status;
  }

  /**
   * Безопасный вызов простой вибрации
   */
  _safeSimpleVibrate(modeStr) {
    try {
      vibrator.vibrate({ mode: modeStr });
    } catch (e) {
      // Игнорируем любые аппаратные ошибки моторчика
    }
  }

  /**
   * Удар о ракетку (Пружина)
   */
  bounce() {
    if (!this.isEnabled) return;
    
    if (this.supportsComplex) {
      try {
        vibrator.start({ duration: 15, interval: 20, count: 3, fail: () => {} });
      } catch(e) {
        this._safeSimpleVibrate('short');
      }
    } else {
      // Для Band 9 Pro и подобных
      this._safeSimpleVibrate('short');
    }
  }

  /**
   * Обычный "Тык" - Удар о блок/стену
   */
  tick() {
    if (!this.isEnabled) return;
    this._safeSimpleVibrate('short');
  }

  /**
   * Мощный взрыв - Уничтожение красных блоков / Потеря щита
   */
  boom() {
    if (!this.isEnabled) return;

    if (this.supportsComplex) {
      try {
        vibrator.start({ duration: 60, interval: 40, count: 2, fail: () => {} });
      } catch(e) {
        this._safeSimpleVibrate('long');
      }
    } else {
      this._safeSimpleVibrate('long');
    }
  }

  /**
   * Эффект телепорта / Черной дыры
   */
  warp() {
    if (!this.isEnabled) return;

    if (this.supportsComplex) {
      try {
        vibrator.start({ duration: 10, interval: 30, count: 4, fail: () => {} });
      } catch(e) {
        this._safeSimpleVibrate('short');
      }
    } else {
      this._safeSimpleVibrate('short');
    }
  }
}

export default new Haptics();