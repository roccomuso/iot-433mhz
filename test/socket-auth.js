const assert = require('node:assert/strict')
const http = require('node:http')
const { once } = require('node:events')
const { createServer } = require('../components/server')

function basic (credentials) {
  return 'Basic ' + Buffer.from(credentials).toString('base64')
}

describe('Socket.IO authentication', function () {
  const authorization = basic('tester:custom-password')
  const polling = '/socket.io/?EIO=4&transport=polling'
  let io, origin

  before(async function () {
    const server = createServer({ username: 'tester', password: 'custom-password' })
    server.http.get('/', (req, res) => res.send('ok'))
    io = server.io
    io.httpServer.listen(0, '127.0.0.1')
    await once(io.httpServer, 'listening')
    origin = 'http://127.0.0.1:' + io.httpServer.address().port
  })

  after(async function () {
    await io.close()
  })

  function get (path, headers = {}) {
    return fetch(origin + path, { headers })
  }

  function upgrade (headers, sid = '') {
    const path = '/socket.io/?EIO=4&transport=websocket' + sid
    return new Promise((resolve, reject) => {
      const req = http.get(origin + path, {
        headers: {
          Connection: 'Upgrade',
          Upgrade: 'websocket',
          'Sec-WebSocket-Version': '13',
          'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
          ...headers
        }
      })
      req.on('upgrade', (res, socket) => {
        socket.destroy()
        resolve(res.statusCode)
      })
      req.on('response', res => {
        res.resume()
        resolve(res.statusCode)
      })
      // Engine.IO closes the upgrade socket when middleware ends the response.
      req.on('error', err => err.code === 'ECONNRESET' ? resolve(null) : reject(err))
    })
  }

  it('challenges anonymous HTTP requests and accepts the configured login', async function () {
    const response = await get('/')
    assert.equal(response.status, 401)
    assert.match(response.headers.get('www-authenticate'), /^Basic /)
    assert.equal((await get('/', { authorization })).status, 200)
  })

  for (const [reason, headers] of Object.entries({
    'missing credentials': {},
    'wrong password': { authorization: basic('tester:incorrect') },
    'wrong username': { authorization: basic('other:custom-password') },
    'malformed authorization': { authorization: 'Bearer invalid' },
    'foreign origin': { authorization, origin: 'http://foreign.invalid' },
    'opaque origin': { authorization, origin: 'null' }
  })) {
    it('rejects polling and WebSocket connections with ' + reason, async function () {
      const response = await get(polling, headers)
      assert.ok([400, 401, 403].includes(response.status))
      assert.ok([null, 400, 401, 403].includes(await upgrade(headers)))
    })
  }

  it('accepts authenticated clients with a matching or absent Origin', async function () {
    for (const headers of [{ authorization, origin }, { authorization }]) {
      assert.equal((await get(polling, headers)).status, 200)
      assert.equal(await upgrade(headers), 101)
    }
  })

  it('checks credentials and origin again when a polling session upgrades', async function () {
    const response = await get(polling, { authorization })
    const { sid } = JSON.parse((await response.text()).slice(1))
    assert.ok(sid)
    const session = '&sid=' + sid
    assert.equal((await get(polling + session)).status, 401)
    const post = await fetch(origin + polling + session, { method: 'POST', body: '40' })
    assert.equal(post.status, 401)
    assert.equal(await upgrade({}, session), null)
    assert.equal(await upgrade({ authorization, origin: 'http://foreign.invalid' }, session), 400)
    assert.equal(await upgrade({ authorization, origin }, session), 101)
  })
})
