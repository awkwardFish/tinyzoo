#!/bin/bash
# mirror.sh animal  -> copy animals/<a>, rive/<a>, sheets/<a>.png, rive/_kit, MANIFEST.md into the push store
A=$1; S=/workspace/tinyzoo/art/v1; D=/cursor/stores/bc-5abe49e6-d69e-5dac-a59d-9418616b3168/art-v1
mkdir -p $D/animals/$A $D/rive/$A $D/rive/_kit $D/sheets
rm -rf $D/animals/$A/parts $D/rive/$A/src
cp -r $S/animals/$A/. $D/animals/$A/
cp -r $S/rive/$A/. $D/rive/$A/
cp $S/sheets/$A.png $D/sheets/$A.png
find $S/rive/_kit -maxdepth 1 -type f ! -name '*.pyc' -exec cp {} $D/rive/_kit/ \;
cp $S/MANIFEST.md $D/MANIFEST.md
find $D -name __pycache__ -type d -exec rm -rf {} + 2>/dev/null
echo mirrored $A
