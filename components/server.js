const express = require('express') // Get the module
const http = require('http')
const socketIO = require('socket.io')
const config = require('../config.json') // config file
const basicAuth = require('basic-auth')
const cons = require('consolidate')
const cors = require('cors')

const corsOptions = {
  origin: function (origin, cb) {
    cb(null, true)
  },
  optionsSuccessStatus: 200, // some legacy browsers (IE11, various SmartTVs) choke on 204
  credentials: true
}

module.exports = function (argv, _cb) {
  const port = argv.port || process.env.PORT || config.server_port
  const { http, io } = createServer(argv)
  io.httpServer.listen(port)
  console.info('Server started on', getLocalIPAddress(), '- Port', port)
  _cb({ http, io })
}

function createServer (argv) {
  const app = express()
  const io = socketIO(http.createServer(app))
  const credentials = argv.username && argv.password
    ? { username: argv.username.trim(), password: argv.password.trim() }
    : config

  function auth (req, res, next) {
    const user = basicAuth(req)
    if (user && user.name && user.pass && user.name === credentials.username && user.pass === credentials.password) {
      return next()
    }

    res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Authorization Required"' })
    res.end('Unauthorized')
  }

  // Engine.IO handles polling and WebSocket upgrades outside Express, including requests with a session ID.
  io.engine.use(function (req, res, next) {
    const origin = req.headers.origin
    const protocol = req.socket.encrypted ? 'https' : 'http'
    if (origin !== undefined && (!req.headers.host || origin !== protocol + '://' + req.headers.host)) {
      return next(new Error('Forbidden origin'))
    }
    auth(req, res, next)
  })

  app.use(cors(corsOptions))
  app.use(auth)

  // set middleware
  app.use(express.json())

  // assign the mustache engine to .html files
  app.engine('html', cons.mustache)

  // set .html as the default extension
  app.set('view engine', 'html')
  app.set('views', __dirname + '/../www/views')

  return { http: app, io }
}

module.exports.createServer = createServer

// utility function
function getLocalIPAddress () {
  // synchronous method
  const interfaces = require('os').networkInterfaces()
  const IPs = []
  for (const devName in interfaces) {
    const iface = interfaces[devName]

    for (let i = 0; i < iface.length; i++) {
      const alias = iface[i]
      if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal) { IPs.push(alias.address) }
    }
  }

  if (IPs.length === 1) return IPs[0]
  else if (IPs.length > 1) return IPs.toString()
  else return '0.0.0.0'
}
