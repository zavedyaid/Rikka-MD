#!/bin/bash
ulimit -l unlimited
cd ~/botupload/extracted
exec node main.js
