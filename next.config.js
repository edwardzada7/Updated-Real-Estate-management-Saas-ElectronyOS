const nextConfig = {
  output: 'standalone',
  images: {
    unoptimized: true,
  },
  webpack(config, { dev }) {
    if (dev) {
      // Reduce CPU/memory from file watching
      config.watchOptions = {
        poll: 2000, // check every 2 seconds
        aggregateTimeout: 300, // wait before rebuilding
        ignored: ['**/node_modules'],
      };
    }
    return config;
  },
  onDemandEntries: {
    maxInactiveAge: 10000,
    pagesBufferLength: 2,
  },
  async headers() {
    // By default the app may only be framed by itself (clickjacking protection).
    // If you genuinely need to embed it elsewhere (e.g. a preview iframe), set
    // FRAME_ANCESTORS, e.g. FRAME_ANCESTORS="'self' https://preview.example.com".
    const frameAncestors = process.env.FRAME_ANCESTORS || "'self'";

    const baseHeaders = [
      { key: 'Content-Security-Policy', value: `frame-ancestors ${frameAncestors};` },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ];
    if (!process.env.FRAME_ANCESTORS) {
      baseHeaders.push({ key: 'X-Frame-Options', value: 'SAMEORIGIN' });
    }

    const rules = [{ source: '/(.*)', headers: baseHeaders }];

    // CORS is opt-in and limited to the API. A native mobile app does not need
    // CORS; set CORS_ORIGINS (a single origin) only if a browser app on another
    // origin must call the API.
    if (process.env.CORS_ORIGINS) {
      rules.push({
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: process.env.CORS_ORIGINS },
          { key: 'Access-Control-Allow-Methods', value: 'GET, POST, PUT, DELETE, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' },
          { key: 'Vary', value: 'Origin' },
        ],
      });
    }

    return rules;
  },
};

module.exports = nextConfig;
