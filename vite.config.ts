import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// / is the home page. Three pages share one app: /horobeat is HORO-BEAT, /haikyu is Haikyu!! VOBACA!! BREAK and /cookierun is CookieRun: Braverse.
// /play and /haikyu/play are the simulators, which load on their own so the deck builder stays light.
export default defineConfig({ plugins: [react()], build: { rollupOptions: { output: { entryFileNames: (c) => (c.name === 'account' ? 'account.js' : 'assets/[name]-[hash].js') }, input: { account: 'src/account-mount.tsx', main: 'index.html', horobeat: 'horobeat.html', haikyu: 'haikyu.html', cookierun: 'cookierun.html', play: 'play.html', haikyuPlay: 'haikyu/play.html', cookierunPlay: 'cookierun/play.html', review: 'review.html' } } } })
