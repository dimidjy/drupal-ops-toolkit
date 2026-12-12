#!/bin/sh
# Runs the toolkit's CLI for this project. It works in this folder: the config
# (dops.config.yml, pipelines/, environments/) and the CLI's data (.dops/)
# belong to the project, so one toolkit clone serves every project.
cd "$(dirname "$0")" || exit 1
NODE_BIN='<node_bin_dir>'
[ -n "$NODE_BIN" ] && PATH="$NODE_BIN:$PATH"
exec node '<toolkit_abs>/packages/cli/bin/dops.js' "$@"
