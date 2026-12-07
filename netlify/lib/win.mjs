// Lets the browser files (config.js, products.js, products-sheet.js) run on the server too.
globalThis.window = globalThis.window || globalThis;
