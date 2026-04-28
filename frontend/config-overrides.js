module.exports = function override(config) {
  // face-api.js tries to require('fs') for node detection — ignore it in browser
  config.resolve.fallback = {
    ...config.resolve.fallback,
    fs: false,
  };
  return config;
};
