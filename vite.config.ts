import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Three pages share one app: / is HORO-BEAT, /haikyu is Haikyu!! VOBACA!! BREAK and /cookierun is CookieRun: Braverse.
// /play and /haikyu/play are the simulators, which load on their own so the deck builder stays light.
export default defineConfig({ plugins: [react()], build: { rollupOptions: { input: { main: 'index.html', haikyu: 'haikyu.html', cookierun: 'cookierun.html', play: 'play.html', haikyuPlay: 'haikyu/play.html' } } } })
