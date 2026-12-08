// Chạy test ngoài Next.js: module 'server-only' (chặn import từ trình duyệt) được thay bằng module rỗng.
const Module = require('node:module')
const path = require('node:path')
const resolve = Module._resolveFilename
Module._resolveFilename = function (request, ...rest) {
  if (request === 'server-only') return path.join(__dirname, 'server-only-empty.cjs')
  return resolve.call(this, request, ...rest)
}
