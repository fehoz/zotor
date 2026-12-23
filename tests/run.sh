#!/bin/sh
# runs the example and compares it with the stored report
cd "$(dirname "$0")/.." || exit 2
( node mdimg.mjs sample.md
) 2>&1 | diff - tests/expected.txt && echo ok
