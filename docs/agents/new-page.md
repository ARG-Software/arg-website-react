# Adding a New Page

1. Create the page component in `src/frontend/pages/`
2. Add route in `src/frontend/main.jsx` (with and without trailing slash)
3. Lazy-load with `lazyWithRetry()` if not homepage
4. Add entry to `STATIC_PAGES` in `plugins/seo-prerender/constants.js` for prerendering + sitemap (include `priority`, `changefreq`, breadcrumbs, and `pageType` when it is not `WebPage`)
5. Add trailing-slash redirect in `public/_redirects`
6. Add SEO metadata (title, description) in the page component
7. Follow README **Content Updates**: keep prerender/JSON-LD/`llms*.txt` in sync, add a RAG source if Gaspar should know the page, then `npm run rag:ingest:local -- --all`
