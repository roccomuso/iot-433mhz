
// Cards

$.material.init()
$.material.ripples()

// Init Iot.Sound

// init bunch of sounds
ion.sound({
  sounds: [
    {name: 'button_tiny'}, // for cards retrieved.
    {name: 'glass'},
    {name: 'notification1'},
    {name: 'switch-toggle'}, // for switch toggling
    {name: 'siren-sound', loop: 10}, // for alarm siren
    {name: 'water_droplet_3'} // for code detected (snackbar opened)
  ],

  // main config
  path: 'assets/sounds/',
  preload: true,
  multiplay: true,
  volume: 0.9
})

// play sound:
// ion.sound.play('button_tiny');

/* Handle Shake Event on Mobile Devices */

// create a new instance of shake.js.
const myShakeEvent = new Shake({
  threshold: 10
})

// start listening to device motion
myShakeEvent.start()

// register a shake event
window.addEventListener('shake', shakeEventDidOccur, false)

// shake event callback
function shakeEventDidOccur () {
  console.log('Shake detected!')
  events.emit('shakeOccurred')
}

/* Init Favicon js */

const favicon = new Favico({
  animation: 'popFade'
})
let badge = 0
