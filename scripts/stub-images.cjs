const Module = require('module');
const original = Module._load;
Module._load = function stubImages(request, parent, isMain) {
  if (typeof request === 'string' && /\.(png|jpe?g|webp|gif|svg)$/i.test(request)) {
    return 1;
  }
  return original.apply(this, arguments);
};
