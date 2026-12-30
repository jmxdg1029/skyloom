# Skyloom rooms

The small server behind "Play with friends". It passes messages between up to four players who share a room code, and stores nothing about them.
It runs on Cloudflare's free plan.

- Try it on your computer: `npm install`, then `npm run dev`
- Put it online: `npm install`, then `npm run deploy`
- After the first deploy, put its address (`wss://skyloom-rooms.<your name>.workers.dev`) in `SERVER` at the top of `net.js` in the game.
