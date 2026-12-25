const side = 128
const photoBytes = side * side * 2
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

function rgb565(rgba) {
  const result = new Uint8Array(rgba.length / 2)
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 2) {
    const value = ((rgba[i] & 0xf8) << 8) | ((rgba[i + 1] & 0xfc) << 3) | (rgba[i + 2] >> 3)
    result[j] = value >> 8
    result[j + 1] = value & 0xff
  }
  return result
}

async function rasterizePhoto(source, crop, viewport) {
  const canvas = wx.createOffscreenCanvas({ type: '2d', width: side, height: side })
  const ctx = canvas.getContext('2d')
  const image = canvas.createImage()
  await new Promise((resolve, reject) => {
    image.onload = resolve
    image.onerror = reject
    image.src = source
  })
  const scale = side / viewport
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, side, side)
  ctx.drawImage(image, crop.x * scale, crop.y * scale, crop.width * scale, crop.height * scale)
  return rgb565(ctx.getImageData(0, 0, side, side).data)
}

function crc32(bytes) {
  let crc = -1
  for (const value of bytes) {
    crc ^= value
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (~crc) >>> 0
}

function photoCommand(opcode, transfer, checksum) {
  const buffer = new ArrayBuffer(checksum === undefined ? 5 : 9)
  const view = new DataView(buffer)
  view.setUint8(0, opcode)
  view.setUint32(1, transfer, true)
  if (checksum !== undefined) view.setUint32(5, checksum, true)
  return buffer
}

async function transferPhoto(transport, pixels, progress, active) {
  if (pixels.length !== photoBytes) throw new Error('照片尺寸不符')
  const capacity = await transport.packetSize() - 3
  const transfer = Date.now() >>> 0
  const checksum = crc32(pixels)
  const assertActive = () => {
    if (!active()) throw new Error('已取消发送')
  }

  for (const limit of capacity > 17 ? [capacity, 17] : [17]) {
    try {
      assertActive()
      await transport.write(photoCommand(1, transfer, checksum))
      const status = await transport.read()
      if (status?.id !== transfer || status.code !== 1) throw new Error('TapOn 没有开始接收')
      let shown = -1
      for (let offset = 0; offset < pixels.length; offset += limit) {
        assertActive()
        const chunk = pixels.subarray(offset, offset + limit)
        const frame = new Uint8Array(3 + chunk.length)
        frame[0] = 2
        new DataView(frame.buffer).setUint16(1, offset, true)
        frame.set(chunk, 3)
        await transport.write(frame.buffer)
        const percent = Math.floor((offset + chunk.length) * 100 / pixels.length)
        if (percent !== shown) {
          shown = percent
          progress(percent)
        }
      }
      assertActive()
      await transport.write(photoCommand(3, transfer))
      for (let retry = 0; retry < 20; retry++) {
        assertActive()
        const result = await transport.read()
        if (result?.id === transfer && result.code === 2) return
        if (result?.id === transfer && result.code === 4) throw new Error('TapOn 未能保存照片')
        if (result?.id === transfer && result.code === 3) throw new Error('照片校验失败')
        await wait(200)
      }
      throw new Error('没有收到 TapOn 的保存确认')
    } catch (error) {
      if (limit === 17 || !active()) throw error
    }
  }
}

module.exports = { rasterizePhoto, transferPhoto, rgb565, crc32 }
