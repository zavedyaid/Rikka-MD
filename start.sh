#!/bin/bash
# Jalankan bot dari folder ini (mode foreground/dev).
# Untuk produksi pakai PM2: pm2 start main.js --name rikka
ulimit -l unlimited
cd "$(dirname "$0")"
exec node main.js
