const assert = require('node:assert/strict')
const { rgb565, crc32, transferPhoto } = require('../miniprogram/screen-photo')

async function demo() {
  const pixels = rgb565(new Uint8Array(128 * 128 * 4).fill(255))
  pixels.set(rgb565([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255]))
  assert.deepEqual([...pixels.slice(0, 6)], [248, 0, 7, 224, 0, 31])

  const received = new Uint8Array(pixels.length)
  let offset = 0
  let id, checksum, code
  const screen = {
    packetSize: () => 128,
    read: () => ({ id, code }),
    write(buffer) {
      const frame = new DataView(buffer)
      switch (frame.getUint8(0)) {
        case 1:
          id = frame.getUint32(1, true)
          checksum = frame.getUint32(5, true)
          code = 1
          break
        case 2:
          assert.equal(frame.getUint16(1, true), offset)
          received.set(new Uint8Array(buffer, 3), offset)
          offset += buffer.byteLength - 3
          break
        case 3:
          assert.equal(frame.getUint32(1, true), id)
          code = crc32(received) === checksum ? 2 : 3
          break
      }
    },
  }
  await transferPhoto(screen, pixels, () => {}, () => true)
  assert.equal(offset, pixels.length)
  assert.deepEqual(received, pixels)
  console.log('Photo transfer verified:', offset, 'bytes')
}

demo().catch(error => {
  console.error(error)
  process.exitCode = 1
})
