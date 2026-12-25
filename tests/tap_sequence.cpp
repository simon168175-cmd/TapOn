#include <assert.h>
#include <stdint.h>
#include "../firmware/ButtonTiming.h"

int main() {
  using PairingAction = ButtonTiming::PairingAction;
  assert(ButtonTiming::pairingAction(false, 1000) == PairingAction::None);
  assert(ButtonTiming::pairingAction(false, 2999) == PairingAction::None);
  assert(ButtonTiming::pairingAction(false, 3000) == PairingAction::Open);
  assert(ButtonTiming::pairingAction(true, 120) == PairingAction::None);
  assert(ButtonTiming::pairingAction(true, 750) == PairingAction::Close);
  assert(ButtonTiming::pairingAction(true, 3000) == PairingAction::Close);
}
