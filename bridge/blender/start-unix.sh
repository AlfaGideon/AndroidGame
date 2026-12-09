#!/bin/sh
set -eu
printf 'Full path to Blender executable: '
IFS= read -r blender
exec python3 "$(dirname "$0")/agent.py" --blender "$blender" --watch
