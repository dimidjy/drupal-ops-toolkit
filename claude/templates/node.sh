#!/bin/sh
NODE_BIN='<node_bin_dir>'
[ -n "$NODE_BIN" ] && PATH="$NODE_BIN:$PATH"
exec node "$@"
