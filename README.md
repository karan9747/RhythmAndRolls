# Rhythm & Rails

The live GitHub Pages site deploys from the root of main2. The printed QR opens the drinks menu through index.html. The venue home is holiday.html. Keep the desktop and mobile copies in sync.

The booking page lives in stage/. The Cloudflare Worker source lives in _booking/. Its existing rr-stage-preview service name is retained to preserve the admin app origin, authentication, notification registration and D1 data. Treat it as production. Do not deploy preview builds over it. Keep credentials in Worker secrets. Run node _booking/mail.test.mjs for simulated email and booking checks before deploying. Deploy the Worker separately with wrangler deploy --config _booking/wrangler.toml after installing its locked dependencies. Existing D1 tables are already initialized.

The scroll-scrubbed 4K background uses footage by Andi Farruku on Pexels: https://www.pexels.com/video/a-man-pouring-a-shot-of-liquor-into-a-glass-8242751/ . The video streams from Pexels and requires internet access; the illustration remains as a fallback. See https://www.pexels.com/license/ .
