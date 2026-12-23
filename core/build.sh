set -e; cd "$(dirname "$0")"
clang --target=wasm32 -O3 -msimd128 -ffast-math -fno-builtin-memset -nostdlib -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all -mbulk-memory flock.c -o flock.wasm
{ printf '// flock.c, compiled. Rebuild with core/build.sh.\nexport default "'; base64 -w0 flock.wasm; printf '";\n'; } > ../web/js/flock.wasm.js
ls -l flock.wasm | awk '{print $5}'
