const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function(app) {
  app.use(
    '/api',
    createProxyMiddleware({
      target: 'http://api-gateway:4000',
      changeOrigin: true,
      logLevel: 'debug'
    })
  );
};
