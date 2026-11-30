// Dev-server proxy for `npm run serve:local-prod`, and the base of
// proxy.conf.parameterized.js (`npm run dev`, `npm run serve:parameterized`):
// run the frontend locally against the public qbit explorers. qbit testnet4
// has its own host, which serves its API at /api.
const PROXY_CONFIG = [
    {
        // the published qbit.org design contract, as nginx-mempool.conf's
        // /qbit-design/ location serves it: TLS verified, and the browser's
        // cookies and credentials stay on this side
        // only below /qbit-design/, as nginx's `location /qbit-design/`. nginx
        // matches the normalised path; the dev server passes the path as sent,
        // so one that climbs out with a ".." segment is not proxied
        context: (pathname) => pathname.startsWith('/qbit-design/') && !hasParentSegment(pathname),
        target: "https://qbit.org",
        pathRewrite: { '^/qbit-design/': '/design/' },
        secure: true,
        changeOrigin: true,
        onProxyReq: (proxyReq) => {
            proxyReq.removeHeader('cookie');
            proxyReq.removeHeader('authorization');
        }
    },
    {
        context: ['/testnet4/api/**'],
        target: "https://mempool-testnet.qbit.org",
        pathRewrite: { '^/testnet4': '' },
        ws: true,
        secure: false,
        changeOrigin: true
    },
    {
        context: ['*',
        '/api/**', '!/api/v1/ws'
        ],
        target: "https://mempool.qbit.org",
        ws: true,
        secure: false,
        changeOrigin: true
    },
    {
        context: ['/api/v1/ws'],
        target: "https://mempool.qbit.org",
        ws: true,
        secure: false,
        changeOrigin: true,
    },
    {
      context: ['/resources/mining-pools/**'],
      target: "https://mempool.qbit.org",
      secure: false,
      changeOrigin: true
    }
];

// true for a path with a ".." segment, percent-encoded or not, and for one
// that does not decode
function hasParentSegment(pathname) {
    let decoded;
    try {
        decoded = decodeURIComponent(pathname);
    } catch {
        return true;
    }
    return decoded.split(/[\\/]/).includes('..');
}

module.exports = PROXY_CONFIG;
