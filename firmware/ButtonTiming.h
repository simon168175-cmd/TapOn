#pragma once
#include <stdint.h>

class ButtonTiming {
 public:
  static constexpr uint32_t playHoldMs = 750;
  static constexpr uint32_t pairingHoldMs = 3000;

  enum class PairingAction : uint8_t { None, Close, Open };

  static PairingAction pairingAction(bool onPairingPage, uint32_t heldMs) {
    if (onPairingPage) return heldMs >= playHoldMs ? PairingAction::Close : PairingAction::None;
    return heldMs >= pairingHoldMs ? PairingAction::Open : PairingAction::None;
  }

};
