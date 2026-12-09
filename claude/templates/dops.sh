#!/bin/sh
cd '<toolkit_abs>' || exit 1
NODE_BIN='<node_bin_dir>'
[ -n "$NODE_BIN" ] && PATH="$NODE_BIN:$PATH"
exec npx dops "$@"
