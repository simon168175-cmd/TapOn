#pragma once
#include <stdint.h>

// Active-low switch, debounced on both edges. A switch held at enable time
// must be released before it can produce its first press.
struct BenchInput {
  bool rawPressed = false;
  bool stablePressed = false;
  uint32_t changedAt = 0;
  uint32_t lastPressAt = 0;
  uint32_t presses = 0;
  static constexpr uint8_t brightDuty = 255;
  static constexpr uint8_t dimDuty = 38;

  void reset(bool pressed, uint32_t now) {
    rawPressed = stablePressed = pressed;
    changedAt = lastPressAt = now;
    presses = 0;
  }

  bool update(bool pressed, uint32_t now) {
    if (pressed != rawPressed) {
      rawPressed = pressed;
      changedAt = now;
    }
    if (pressed == stablePressed || now - changedAt < 25) return false;
    stablePressed = pressed;
    if (!pressed) return false;
    ++presses;
    lastPressAt = now;
    return true;
  }

  uint8_t duty(uint32_t now) const {
    const uint32_t idle = now - lastPressAt;
    if (idle <= 30000) return brightDuty;
    if (idle >= 31000) return dimDuty;
    return brightDuty - (brightDuty - dimDuty) * (idle - 30000) / 1000;
  }
};
