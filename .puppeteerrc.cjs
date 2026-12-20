// The offline renderer needs Chromium locally; Vercel builds only the web app, so skip the download there.
module.exports = { skipDownload: Boolean(process.env.VERCEL) };
