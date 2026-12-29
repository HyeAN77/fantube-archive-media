const SITE_URL = "https://fantubearchive.com";
const R2_PUBLIC_URL =
  "https://pub-e9c532cb28494ea287fa99ff9e9c693d.r2.dev";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 홈 화면 서버 렌더링
    if (path === "/" && request.method === "GET") {
      return renderHome(request, env);
    }

    // 뉴스 목록의 대표 주소를 /news-list 로 통일
    if (path === "/news-list.html" && request.method === "GET") {
      const target = new URL("/news-list", url.origin);
      target.search = url.search;
      return redirect(target.toString());
    }

    // 뉴스 목록 서버 렌더링
    if (path === "/news-list" && request.method === "GET") {
      return renderNewsList(url, request, env);
    }

    // 새 기사 주소: /news/기사슬러그
    const articleMatch = path.match(/^\/news\/([^/]+)\/?$/);

    if (articleMatch && request.method === "GET") {
      let slug;

      try {
        slug = decodeURIComponent(articleMatch[1]);
      } catch {
        return new Response("잘못된 기사 주소입니다.", { status: 400 });
      }

      return renderArticle(slug, env);
    }

    // 기존 기사 주소 호환
    if (
      (path === "/news" || path === "/gisa") &&
      request.method === "GET"
    ) {
      const slug = url.searchParams.get("slug");
      const id = url.searchParams.get("id");

      if (slug) {
        return redirect(`${SITE_URL}/news/${encodeURIComponent(slug)}`);
      }

      if (id && /^\d+$/.test(id)) {
        try {
          const article = await env.DB.prepare(
            `SELECT slug FROM articles
             WHERE id = ? AND published = 1
             LIMIT 1`
          ).bind(Number(id)).first();

          if (article?.slug) {
            return redirect(
              `${SITE_URL}/news/${encodeURIComponent(article.slug)}`
            );
          }
        } catch (error) {
          console.error("기존 기사 주소 조회 오류:", error);
        }
      }

      const assetUrl = new URL("/news", url.origin);
      assetUrl.search = url.search;
      return env.ASSETS.fetch(new Request(assetUrl, request));
    }

    // Google 뉴스 전용 사이트맵
    if (path === "/news-sitemap.xml" && request.method === "GET") {
      try {
        const cutoff = new Date(
          Date.now() - 48 * 60 * 60 * 1000
        ).toISOString();

        const { results } = await env.DB.prepare(
          `SELECT title, slug, created_at
           FROM articles
           WHERE published = 1
             AND slug IS NOT NULL
             AND slug != ''
             AND created_at >= ?
           ORDER BY created_at DESC
           LIMIT 1000`
        ).bind(cutoff).all();

        const newsItems = results
          .map((article) => {
            const publishedDate = new Date(article.created_at);

            if (Number.isNaN(publishedDate.getTime())) {
              return "";
            }

            const articleUrl =
              `${SITE_URL}/news/${encodeURIComponent(article.slug)}`;

            return `
              <url>
                <loc>${escapeXml(articleUrl)}</loc>
                <news:news>
                  <news:publication>
                    <news:name>FANTUBE ARCHIVE MEDIA</news:name>
                    <news:language>ko</news:language>
                  </news:publication>
                  <news:publication_date>${publishedDate.toISOString()}</news:publication_date>
                  <news:title>${escapeXml(article.title)}</news:title>
                </news:news>
              </url>
            `;
          })
          .filter(Boolean);

        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset
            xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
            xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
          >\n` +
          newsItems.join("\n") +
          `\n</urlset>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=300"
          }
        });

      } catch (error) {
        console.error("Google 뉴스 사이트맵 생성 오류:", error);

        return new Response(
          "Google 뉴스 사이트맵 생성에 실패했습니다.",
          {
            status: 500,
            headers: {
              "Content-Type": "text/plain; charset=utf-8"
            }
          }
        );
      }
    }

    // 자동 사이트맵 생성
    if (path === "/sitemap.xml" && request.method === "GET") {
      try {
        const { results } = await env.DB.prepare(
          `SELECT slug, updated_at
           FROM articles
           WHERE published = 1
             AND slug IS NOT NULL
             AND slug != ''
           ORDER BY created_at DESC`
        ).all();

        const staticUrls = [
          `${SITE_URL}/`,
          `${SITE_URL}/news-list`,
          `${SITE_URL}/about.html`,
          `${SITE_URL}/policy.html`
        ];

        const urls = [
          ...staticUrls.map((loc) => `
            <url>
              <loc>${escapeXml(loc)}</loc>
            </url>
          `),

          ...results.map((article) => {
            const loc =
              `${SITE_URL}/news/${encodeURIComponent(article.slug)}`;

            let lastmod = "";

            if (article.updated_at) {
              const date = new Date(article.updated_at);

              if (!Number.isNaN(date.getTime())) {
                lastmod = `<lastmod>${date.toISOString()}</lastmod>`;
              }
            }

            return `
              <url>
                <loc>${escapeXml(loc)}</loc>
                ${lastmod}
              </url>
            `;
          })
        ];

        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          urls.join("\n") +
          `\n</urlset>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=300"
          }
        });
      } catch (error) {
        console.error("사이트맵 생성 오류:", error);

        return new Response("사이트맵 생성에 실패했습니다.", {
          status: 500,
          headers: {
            "Content-Type": "text/plain; charset=utf-8"
          }
        });
      }
    }

    // 자동 RSS 피드 생성
    if (path === "/rss.xml" && request.method === "GET") {
      try {
        const { results } = await env.DB.prepare(
          `SELECT title, slug, excerpt, created_at
           FROM articles
           WHERE published = 1
             AND slug IS NOT NULL
             AND slug != ''
           ORDER BY created_at DESC
           LIMIT 50`
        ).all();

        const items = results.map((article) => {
          const articleUrl =
            `${SITE_URL}/news/${encodeURIComponent(article.slug)}`;

          const date = article.created_at
            ? new Date(article.created_at)
            : null;

          const pubDate =
            date && !Number.isNaN(date.getTime())
              ? `<pubDate>${date.toUTCString()}</pubDate>`
              : "";

          return `
            <item>
              <title>${escapeXml(article.title)}</title>
              <link>${escapeXml(articleUrl)}</link>
              <guid isPermaLink="true">${escapeXml(articleUrl)}</guid>
              <description>${escapeXml(article.excerpt)}</description>
              ${pubDate}
            </item>
          `;
        });

        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<rss version="2.0">\n` +
          `<channel>\n` +
          `<title>FANTUBE ARCHIVE MEDIA</title>\n` +
          `<link>${SITE_URL}/</link>\n` +
          `<description>FANTUBE ARCHIVE MEDIA의 최신 K-POP 및 엔터테인먼트 기사</description>\n` +
          `<language>ko</language>\n` +
          `<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>\n` +
          items.join("\n") +
          `\n</channel>\n</rss>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/rss+xml; charset=utf-8",
            "Cache-Control": "public, max-age=300"
          }
        });
      } catch (error) {
        console.error("RSS 생성 오류:", error);

        return new Response("RSS 생성에 실패했습니다.", {
          status: 500,
          headers: {
            "Content-Type": "text/plain; charset=utf-8"
          }
        });
      }
    }

    // 관리자 로그인
    if (path === "/api/admin/login" && request.method === "POST") {
      return adminLogin(request, env);
    }

    // 관리자 이미지 업로드
    if (path === "/api/admin/upload-image") {
      return handleImageUpload(request, env);
    }

    // 기사 좋아요 API
    if (path === "/api/article-likes") {
      return handleArticleLikes(request, env, url);
    }

    // 기사 API
    if (path === "/api/articles" || path.startsWith("/api/articles/")) {
      return handleArticles(request, env, url);
    }

    // 영상 API
    if (path === "/api/videos" || path.startsWith("/api/videos/")) {
      return handleVideos(request, env, url);
    }

    return env.ASSETS.fetch(request);
  }
};


// ----------------------------------------
// 공통 응답 및 유틸리티
// ----------------------------------------

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function redirect(location) {
  return new Response(null, {
    status: 301,
    headers: {
      Location: location,
      "Cache-Control": "public, max-age=3600"
    }
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function safeUrl(value) {
  const raw = String(value || "").trim();

  if (!raw) return "";

  try {
    const parsed = new URL(raw, SITE_URL);

    if (
      parsed.protocol !== "https:" &&
      parsed.protocol !== "http:"
    ) {
      return "";
    }

    return parsed.href;
  } catch {
    return "";
  }
}


// ----------------------------------------
// 서버 렌더링 뉴스 목록 페이지
// ----------------------------------------

async function renderNewsList(url, request, env) {
  const assetUrl = new URL("/news-list", url.origin);

  try {
    const assetResponse = await env.ASSETS.fetch(new Request(assetUrl, {
      method: "GET",
      headers: request.headers
    }));

    if (!assetResponse.ok) return assetResponse;

    let html = await assetResponse.text();

    const { results } = await env.DB.prepare(
      `SELECT title, slug, excerpt, category, thumbnail_url, created_at
       FROM articles
       WHERE published = 1
         AND slug IS NOT NULL
         AND slug != ''
       ORDER BY created_at DESC`
    ).all();

    const legacyMap = {
      ARTIST: "K-POP",
      EVENT: "PERFORMANCE",
      NEWS: "ENTERTAINMENT",
      INTERVIEW: "ENTERTAINMENT",
      FANTUBE: "CULTURE"
    };

    const validCategories = [
      "K-POP",
      "ENTERTAINMENT",
      "PERFORMANCE",
      "CULTURE"
    ];

    const normalizeCategory = (category) => {
      const value = String(category || "").trim().toUpperCase();
      if (validCategories.includes(value)) return value;
      return legacyMap[value] || "ENTERTAINMENT";
    };

    const requestedCategory = String(
      url.searchParams.get("category") || "ALL"
    ).toUpperCase();

    const selectedCategory =
      requestedCategory === "ALL" ||
      validCategories.includes(requestedCategory)
        ? requestedCategory
        : "ALL";

    const pageSize = 6;

    const filtered = selectedCategory === "ALL"
      ? results
      : results.filter(
          article =>
            normalizeCategory(article.category) === selectedCategory
        );

    const totalPages = Math.max(
      1,
      Math.ceil(filtered.length / pageSize)
    );

    const requestedPage = Number.parseInt(
      url.searchParams.get("page") || "1",
      10
    );

    const currentPage = Math.min(
      totalPages,
      Math.max(
        1,
        Number.isFinite(requestedPage) ? requestedPage : 1
      )
    );

    const start = (currentPage - 1) * pageSize;
    const pageArticles = filtered.slice(start, start + pageSize);

    const formatDate = (value) => {
      if (!value) return "";

      const date = new Date(value);

      if (Number.isNaN(date.getTime())) return String(value);

      return new Intl.DateTimeFormat("ko-KR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: "Asia/Seoul"
      }).format(date);
    };

    const cards = pageArticles.length
      ? pageArticles.map(article => {
          const title = escapeHtml(article.title);
          const excerpt = escapeHtml(article.excerpt || "");
          const category = escapeHtml(
            normalizeCategory(article.category)
          );
          const date = escapeHtml(formatDate(article.created_at));
          const href = `/news/${encodeURIComponent(article.slug)}`;
          const imageUrl = safeUrl(article.thumbnail_url);

          const image = imageUrl
            ? `<img class="article-image" src="${escapeHtml(imageUrl)}" alt="${title}" loading="lazy" decoding="async">`
            : '<div class="no-image">FANTUBE ARCHIVE</div>';

          return `<a class="article-card" href="${escapeHtml(href)}">${image}<div class="article-info"><div class="article-category">${category}</div><h3 class="article-title">${title}</h3>${excerpt ? `<p class="article-excerpt">${excerpt}</p>` : ""}<div class="article-date">${date}</div></div></a>`;
        }).join("\n")
      : '<div class="state-message">등록된 기사가 없습니다.</div>';

    const pageHref = (page) => {
      const query = new URLSearchParams();

      if (selectedCategory !== "ALL") {
        query.set("category", selectedCategory);
      }

      if (page > 1) {
        query.set("page", String(page));
      }

      const text = query.toString();

      return "/news-list" + (text ? "?" + text : "");
    };

    const pageLink = (page, label, disabled, active) => disabled
      ? `<button type="button" disabled>${label}</button>`
      : `<a href="${escapeHtml(pageHref(page))}" data-page="${page}"${active ? ' class="active" aria-current="page"' : ""}>${label}</a>`;

    let pagination = "";

    if (totalPages > 1) {
      pagination += pageLink(
        currentPage - 1,
        "이전",
        currentPage === 1
      );

      for (let page = 1; page <= totalPages; page++) {
        pagination += pageLink(
          page,
          page,
          false,
          page === currentPage
        );
      }

      pagination += pageLink(
        currentPage + 1,
        "다음",
        currentPage === totalPages
      );
    }

    const titleMap = {
      ALL: "LATEST NEWS",
      "K-POP": "K-POP",
      ENTERTAINMENT: "ENTERTAINMENT",
      PERFORMANCE: "PERFORMANCE",
      CULTURE: "CULTURE"
    };

    const activeTitle = titleMap[selectedCategory] || "LATEST NEWS";

    const put = (pattern, value) => {
      html = html.replace(pattern, () => value);
    };

    put(
      /<link rel="canonical" href="[^"]*">/,
      `<link rel="canonical" href="${escapeHtml(SITE_URL + pageHref(currentPage))}">`
    );

    put(
      '<h2 id="listTitle">LATEST NEWS</h2>',
      `<h2 id="listTitle">${activeTitle}</h2>`
    );

    put(
      '<span id="articleCount"></span>',
      `<span id="articleCount">${filtered.length} ARTICLES</span>`
    );

    put(
      /<div id="articleList" class="article-list">[\s\S]*?<\/div>\s*<\/div>/,
      `<div id="articleList" class="article-list">${cards}</div>`
    );

    put(
      '<nav id="pagination" class="pagination" aria-label="기사 페이지 이동"></nav>',
      `<nav id="pagination" class="pagination" aria-label="기사 페이지 이동">${pagination}</nav>`
    );

    const headers = new Headers(assetResponse.headers);

    headers.set("Content-Type", "text/html; charset=utf-8");
    headers.set("Cache-Control", "public, max-age=60, s-maxage=60");

    return new Response(html, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    });

  } catch (error) {
    console.error("뉴스 목록 서버 렌더링 오류:", error);

    return env.ASSETS.fetch(new Request(assetUrl, {
      method: "GET",
      headers: request.headers
    }));
  }
}


// ----------------------------------------
// 서버 렌더링 홈 화면
// ----------------------------------------

async function renderHome(request, env) {
  const assetResponse = await env.ASSETS.fetch(
    new Request(new URL("/", request.url))
  );

  if (!assetResponse.ok) return assetResponse;

  const original = await assetResponse.text();
  let html = original;

  try {
    const { results } = await env.DB.prepare(
      `SELECT title, slug, excerpt, category, thumbnail_url, created_at
       FROM articles
       WHERE published = 1
         AND slug IS NOT NULL
         AND slug != ''
       ORDER BY created_at DESC
       LIMIT 6`
    ).all();

    if (results.length) {
      const href = (a) => `/news/${encodeURIComponent(a.slug)}`;
      const date = (a) => escapeHtml(formatDate(a.created_at));

      const image = (a) => {
        const src = safeUrl(a.thumbnail_url);

        return src
          ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(a.title)}" loading="lazy">`
          : "";
      };

      const lead = results[0];

      const sides = results.slice(1, 3).map((a) =>
        `<a class="side-story" href="${href(a)}"><div class="story-thumb">${image(a)}</div><div class="side-story-copy"><span class="category">${escapeHtml(a.category || "LATEST NEWS")}</span><h3>${escapeHtml(a.title)}</h3><p>${date(a)}</p></div></a>`
      ).join("");

      const cards = results.map((a) =>
        `<article class="news-card"><a class="news-art" href="${href(a)}" aria-label="${escapeHtml(a.title)}">${image(a)}</a><div class="category">${escapeHtml(a.category || "NEWS")}</div><h3><a href="${href(a)}">${escapeHtml(a.title)}</a></h3><p class="excerpt">${escapeHtml(a.excerpt)}</p><div class="meta">FANTUBE ARCHIVE MEDIA · ${date(a)}</div></article>`
      ).join("");

      const fill = (pattern, content) => {
        html = html.replace(
          pattern,
          (match, open, close) => open + content + close
        );
      };

      fill(
        /(<h1 class="lead-title" id="leadTitle">)[\s\S]*?(<\/h1>)/,
        `<a href="${href(lead)}">${escapeHtml(lead.title)}</a>`
      );

      fill(
        /(<p class="lead-excerpt" id="leadExcerpt">)[\s\S]*?(<\/p>)/,
        escapeHtml(lead.excerpt)
      );

      fill(
        /(<div class="side-stories" id="sideStories">)[\s\S]*?<\/article>\s*(<\/div>)/,
        sides
      );

      fill(
        /(<div class="news-grid" id="newsGrid">)\s*<p class="news-loading">[\s\S]*?<\/p>\s*(<\/div>)/,
        cards
      );
    }

  } catch (error) {
    console.error("홈 화면 서버 렌더링 오류:", error);
    html = original;
  }

  const headers = new Headers(assetResponse.headers);

  headers.delete("ETag");
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "public, max-age=60");

  return new Response(html, { status: 200, headers });
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}


// ----------------------------------------
// 서버 렌더링 기사 페이지
// ----------------------------------------

async function renderArticle(slug, env) {
  try {
    const article = await env.DB.prepare(
      `SELECT id, title, slug, excerpt, body, category,
              thumbnail_url, created_at, updated_at
       FROM articles
       WHERE slug = ?
         AND published = 1
       LIMIT 1`
    ).bind(slug).first();

    if (!article) {
      return articleErrorPage(404, "기사를 찾을 수 없습니다.");
    }

    const title = String(article.title || "제목 없음");
    const description = makeArticleDescription(article);

    const canonical =
      `${SITE_URL}/news/${encodeURIComponent(article.slug)}`;

    const thumbnail = safeUrl(article.thumbnail_url);

    // 최초 발행일시와 실제 수정일시 분리
    const publishedDate = toIsoDate(article.created_at);
    const modifiedDate = toIsoDate(article.updated_at);

    // 실제 수정된 경우에만 수정일시 표시
    const hasBeenModified =
      isArticleModified(article.created_at, article.updated_at);

    const bodyHtml = renderArticleBody(article.body);
    const byline = getByline(article.body);

    const authorLabel = byline
      ? `${byline.name} ${byline.role}`
      : "FANTUBE ARCHIVE MEDIA";

    const bodyFirstImage = getFirstBodyImageUrl(article.body);

    const thumbnailHtml =
      thumbnail && thumbnail !== bodyFirstImage
        ? `
          <figure class="article-photo">
            <img
              src="${escapeHtml(thumbnail)}"
              alt="${escapeHtml(title)}"
              fetchpriority="high"
            >
            <figcaption>
              <span class="photo-credit">PHOTO © FANTUBE ARCHIVE MEDIA</span>
            </figcaption>
          </figure>
        `
        : "";

    // 화면에 표시할 발행일시와 수정일시
    const publishedDisplay = publishedDate
      ? formatDateTime(publishedDate)
      : "";

    const modifiedDisplay =
      hasBeenModified && modifiedDate
        ? formatDateTime(modifiedDate)
        : "";

    const dateDisplay = [
      publishedDisplay ? `입력 ${publishedDisplay}` : "",
      modifiedDisplay ? `수정 ${modifiedDisplay}` : ""
    ].filter(Boolean).join(" · ");

    // NewsArticle 구조화 데이터
    const structuredData = {
      "@context": "https://schema.org",
      "@type": "NewsArticle",

      "mainEntityOfPage": {
        "@type": "WebPage",
        "@id": canonical
      },

      "headline": title,
      "description": description,

      "datePublished": publishedDate || undefined,
      "dateModified": modifiedDate || publishedDate || undefined,

      "author": byline
        ? {
            "@type": "Person",
            "name": byline.name,
            "jobTitle": byline.role
          }
        : {
            "@type": "Organization",
            "name": "FANTUBE ARCHIVE MEDIA",
            "url": `${SITE_URL}/about.html`
          },

      "publisher": {
        "@type": "Organization",
        "name": "FANTUBE ARCHIVE MEDIA",
        "logo": {
          "@type": "ImageObject",
          "url": `${SITE_URL}/fantube-signature.png`
        }
      },

      "image": thumbnail ? [thumbnail] : undefined
    };

    const jsonLd = JSON.stringify(structuredData)
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e")
      .replace(/&/g, "\\u0026");

    const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">

  <title>${escapeHtml(title)} | FANTUBE ARCHIVE MEDIA</title>

  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow">

  <link rel="canonical" href="${escapeHtml(canonical)}">
  <link rel="stylesheet" href="/style.css">
  <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png">

  <meta property="og:type" content="article">
  <meta property="og:site_name" content="FANTUBE ARCHIVE MEDIA">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  ${thumbnail ? `<meta property="og:image" content="${escapeHtml(thumbnail)}">` : ""}

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  ${thumbnail ? `<meta name="twitter:image" content="${escapeHtml(thumbnail)}">` : ""}

  <script type="application/ld+json">${jsonLd}</script>

  <style>
    .article-page {
      max-width: 850px;
      margin: 0 auto;
      padding: 100px 24px;
    }

    .article-back {
      display: inline-block;
      margin-bottom: 30px;
      color: inherit;
      text-decoration: none;
    }

    .article-back:hover {
      opacity: 0.6;
    }

    .article-title {
      font-size: clamp(30px, 5vw, 52px);
      line-height: 1.3;
      margin: 20px 0;
      overflow-wrap: anywhere;
    }

    .article-meta {
      margin: 20px 0 36px;
      color: #888;
      font-size: 13px;
      line-height: 1.8;
    }

    .article-body {
      font-size: 17px;
      line-height: 2;
      overflow-wrap: anywhere;
    }

    .article-body p {
      margin: 0 0 24px;
      white-space: pre-wrap;
    }

    .article-photo,
    .article-inline-photo {
      margin: 36px 0;
      padding: 0;
    }

    .article-photo img,
    .article-inline-photo img {
      display: block;
      width: 100%;
      max-width: 100%;
      height: auto;
      border-radius: 4px;
    }

    .article-photo figcaption,
    .article-inline-photo figcaption {
      margin-top: 10px;
      color: #888;
      font-size: 13px;
      line-height: 1.7;
      white-space: pre-wrap;
    }

    .article-photo .photo-credit {
      display: block;
      margin-top: 4px;
      font-size: 10px;
      letter-spacing: 1px;
    }

    .article-body > p:last-child {
      margin-top: 48px;
    }

    .article-reaction {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      margin: 58px 0 12px;
      padding: 30px 16px;
      border-top: 1px solid rgba(128,128,128,.2);
      text-align: center;
    }

    .article-reaction-copy {
      margin: 0;
      color: #999;
      font-size: 13px;
      line-height: 1.6;
    }

    .article-like-button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      min-width: 142px;
      min-height: 46px;
      padding: 0 22px;
      border: 1px solid #555;
      border-radius: 999px;
      background: transparent;
      color: #eee;
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      transition: background .2s, border-color .2s, color .2s, transform .2s;
    }

    .article-like-button:hover {
      border-color: #d8ff45;
      color: #d8ff45;
      transform: translateY(-1px);
    }

    .article-like-button[aria-pressed="true"] {
      border-color: #d8ff45;
      background: rgba(216,255,69,.1);
      color: #d8ff45;
    }

    .article-like-button:disabled {
      opacity: .6;
      cursor: wait;
      transform: none;
    }

    .article-like-heart {
      font-size: 18px;
      line-height: 1;
    }

    .article-like-count {
      font-family: "DM Mono", monospace;
      font-size: 12px;
      font-weight: 500;
    }

    .article-like-status {
      min-height: 18px;
      margin: 0;
      color: #888;
      font-size: 11px;
    }

    @media (max-width: 600px) {
      .article-reaction {
        margin-top: 42px;
        padding: 25px 12px;
      }

      .article-like-button {
        min-height: 44px;
      }
    }

    @media (max-width: 600px) {
      .article-page {
        padding: 65px 18px;
      }

      .article-body {
        font-size: 16px;
        line-height: 1.9;
      }

      .article-title {
        font-size: clamp(27px, 7vw, 38px);
      }

      .article-inline-photo,
      .article-photo {
        margin: 28px 0;
      }
    }
  </style>
</head>

<body>
  <main class="article-page">
    <a class="article-back" href="/news-list">
      ← NEWS 목록으로
    </a>

    <p class="news-category">${escapeHtml(article.category || "NEWS")}</p>

    <h1 class="article-title">${escapeHtml(title)}</h1>

    <p class="article-meta">
      ${escapeHtml(authorLabel)}
      ${dateDisplay ? ` · ${escapeHtml(dateDisplay)}` : ""}
    </p>

    <article class="article-body">
      ${thumbnailHtml}

      <div class="article-content">
        ${bodyHtml}
      </div>

      <p>
        <a href="/#archive">
          FANTUBE ARCHIVE MEDIA 영상 아카이브 둘러보기 ↗
        </a>
      </p>

      <section class="article-reaction" aria-label="기사 좋아요">
        <p class="article-reaction-copy">이 기사가 마음에 드셨나요?</p>

        <button
          type="button"
          class="article-like-button"
          id="article-like-button"
          aria-pressed="false"
        >
          <span class="article-like-heart" aria-hidden="true">♡</span>
          <span>좋아요</span>
          <span class="article-like-count" id="article-like-count">0</span>
        </button>

        <p
          class="article-like-status"
          id="article-like-status"
          role="status"
          aria-live="polite"
        ></p>
      </section>
    </article>
  </main>

  <script>
  (() => {
    "use strict";

    const articleId = ${Number(article.id)};
    const button = document.getElementById("article-like-button");
    const countElement = document.getElementById("article-like-count");
    const statusElement = document.getElementById("article-like-status");
    const heartElement = button.querySelector(".article-like-heart");

    let liked = false;

    function getVisitorId() {
      const storageKey = "fantube_like_visitor_id";

      try {
        let visitorId = localStorage.getItem(storageKey);

        if (!visitorId) {
          if (crypto.randomUUID) {
            visitorId = crypto.randomUUID();
          } else {
            const bytes = new Uint8Array(16);
            crypto.getRandomValues(bytes);

            visitorId = Array.from(
              bytes,
              value => value.toString(16).padStart(2, "0")
            ).join("");
          }

          localStorage.setItem(storageKey, visitorId);
        }

        return visitorId;
      } catch {
        return "";
      }
    }

    const visitorId = getVisitorId();

    function updateLikeUI(data) {
      liked = Boolean(data.liked);

      countElement.textContent = Number(
        data.count || 0
      ).toLocaleString("ko-KR");

      button.setAttribute(
        "aria-pressed",
        liked ? "true" : "false"
      );

      heartElement.textContent = liked ? "♥" : "♡";
    }

    async function loadLikeState() {
      if (!visitorId) {
        statusElement.textContent =
          "브라우저 저장 기능을 사용할 수 없어 좋아요를 불러오지 못했습니다.";

        button.disabled = true;
        return;
      }

      try {
        const params = new URLSearchParams({
          article_id: String(articleId),
          visitor_id: visitorId
        });

        const response = await fetch(
          "/api/article-likes?" + params.toString(),
          {
            headers: { "Accept": "application/json" },
            cache: "no-store"
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "좋아요 정보를 불러오지 못했습니다."
          );
        }

        updateLikeUI(data);

      } catch (error) {
        statusElement.textContent =
          "좋아요 정보를 불러오지 못했습니다. 새로고침해 주세요.";
      }
    }

    button.addEventListener("click", async () => {
      if (!visitorId || button.disabled) return;

      button.disabled = true;
      statusElement.textContent = "처리 중입니다.";

      try {
        const response = await fetch("/api/article-likes", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify({
            article_id: articleId,
            visitor_id: visitorId,
            liked: !liked
          })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "좋아요 처리에 실패했습니다."
          );
        }

        updateLikeUI(data);

        statusElement.textContent = liked
          ? "이 기사에 좋아요를 표시했어요."
          : "좋아요를 취소했어요.";

      } catch (error) {
        statusElement.textContent =
          "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";

      } finally {
        button.disabled = false;
      }
    });

    loadLikeState();
  })();
  </script>
</body>
</html>`;

    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=60",
        "X-Content-Type-Options": "nosniff"
      }
    });

  } catch (error) {
    console.error("기사 페이지 생성 오류:", error);

    return articleErrorPage(
      500,
      "기사를 불러오는 중 오류가 발생했습니다."
    );
  }
}
// ----------------------------------------
// 서버 렌더링 기사 페이지
// ----------------------------------------

async function renderArticle(slug, env) {
  try {
    const article = await env.DB.prepare(
      `SELECT id, title, slug, excerpt, body, category,
              thumbnail_url, created_at, updated_at
       FROM articles
       WHERE slug = ?
         AND published = 1
       LIMIT 1`
    ).bind(slug).first();

    if (!article) {
      return articleErrorPage(404, "기사를 찾을 수 없습니다.");
    }

    const title = String(article.title || "제목 없음");
    const description = makeArticleDescription(article);
    const canonical =
      `${SITE_URL}/news/${encodeURIComponent(article.slug)}`;

    const thumbnail = safeUrl(article.thumbnail_url);

    // 발행일시와 수정일시 처리
    const datePublished = toIsoDate(article.created_at);
    const dateModified = toIsoDate(article.updated_at) || datePublished;

    const createdTime = article.created_at
      ? new Date(article.created_at)
      : null;

    const updatedTime = article.updated_at
      ? new Date(article.updated_at)
      : null;

    // 실제 수정된 경우에만 수정일시 표시
    const hasModification =
      createdTime &&
      updatedTime &&
      !Number.isNaN(createdTime.getTime()) &&
      !Number.isNaN(updatedTime.getTime()) &&
      updatedTime.getTime() > createdTime.getTime();

    const publishedLabel = formatDateTime(article.created_at);
    const modifiedLabel = hasModification
      ? formatDateTime(article.updated_at)
      : "";

    const bodyHtml = renderArticleBody(article.body);
    const byline = getByline(article.body);

    const authorLabel = byline
      ? `${byline.name} ${byline.role}`
      : "FANTUBE ARCHIVE MEDIA";

    // 본문 첫 이미지와 대표 이미지 비교
    const bodyFirstImage = getFirstBodyImageUrl(article.body);

    // 본문 첫 이미지와 대표 이미지가 다를 때만 대표 이미지를 별도로 표시
    const thumbnailHtml =
      thumbnail && thumbnail !== bodyFirstImage
        ? `
          <figure class="article-photo">
            <img
              src="${escapeHtml(thumbnail)}"
              alt="${escapeHtml(title)}"
              fetchpriority="high"
            >
            <figcaption>
              <span class="photo-credit">PHOTO © FANTUBE ARCHIVE MEDIA</span>
            </figcaption>
          </figure>
        `
        : "";

    const structuredData = {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      "mainEntityOfPage": {
        "@type": "WebPage",
        "@id": canonical
      },
      "headline": title,
      "description": description,
      "datePublished": datePublished || undefined,
      "dateModified": dateModified || datePublished || undefined,
      "author": byline
        ? {
            "@type": "Person",
            "name": byline.name,
            "jobTitle": byline.role
          }
        : {
            "@type": "Organization",
            "name": "FANTUBE ARCHIVE MEDIA",
            "url": `${SITE_URL}/about.html`
          },
      "publisher": {
        "@type": "Organization",
        "name": "FANTUBE ARCHIVE MEDIA",
        "logo": {
          "@type": "ImageObject",
          "url": `${SITE_URL}/fantube-signature.png`
        }
      },
      "image": thumbnail ? [thumbnail] : undefined
    };

    const jsonLd = JSON.stringify(structuredData)
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e")
      .replace(/&/g, "\\u0026");

    const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">

  <title>${escapeHtml(title)} | FANTUBE ARCHIVE MEDIA</title>

  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow">

  <link rel="canonical" href="${escapeHtml(canonical)}">
  <link rel="stylesheet" href="/style.css">
  <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png">

  <meta property="og:type" content="article">
  <meta property="og:site_name" content="FANTUBE ARCHIVE MEDIA">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  ${thumbnail ? `<meta property="og:image" content="${escapeHtml(thumbnail)}">` : ""}

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  ${thumbnail ? `<meta name="twitter:image" content="${escapeHtml(thumbnail)}">` : ""}

  <script type="application/ld+json">${jsonLd}</script>

  <style>
    .article-page {
      max-width: 850px;
      margin: 0 auto;
      padding: 100px 24px;
    }

    .article-back {
      display: inline-block;
      margin-bottom: 30px;
      color: inherit;
      text-decoration: none;
    }

    .article-back:hover {
      opacity: 0.6;
    }

    .article-title {
      font-size: clamp(30px, 5vw, 52px);
      line-height: 1.3;
      margin: 20px 0;
      overflow-wrap: anywhere;
    }

    .article-meta {
      margin: 20px 0 36px;
      color: #888;
      font-size: 13px;
      white-space: nowrap;
    }

    .article-body {
      font-size: 17px;
      line-height: 2;
      overflow-wrap: anywhere;
    }

    .article-body p {
      margin: 0 0 24px;
      white-space: pre-wrap;
    }

    .article-photo,
    .article-inline-photo {
      margin: 36px 0;
      padding: 0;
    }

    .article-photo img,
    .article-inline-photo img {
      display: block;
      width: 100%;
      max-width: 100%;
      height: auto;
      border-radius: 4px;
    }

    .article-photo figcaption,
    .article-inline-photo figcaption {
      margin-top: 10px;
      color: #888;
      font-size: 13px;
      line-height: 1.7;
      white-space: pre-wrap;
    }

    .article-photo .photo-credit {
      display: block;
      margin-top: 4px;
      font-size: 10px;
      letter-spacing: 1px;
    }

    .article-body > p:last-child {
      margin-top: 48px;
    }

    .article-reaction {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      margin: 58px 0 12px;
      padding: 30px 16px;
      border-top: 1px solid rgba(128,128,128,.2);
      text-align: center;
    }

    .article-reaction-copy {
      margin: 0;
      color: #999;
      font-size: 13px;
      line-height: 1.6;
    }

    .article-like-button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      min-width: 142px;
      min-height: 46px;
      padding: 0 22px;
      border: 1px solid #555;
      border-radius: 999px;
      background: transparent;
      color: #eee;
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      transition: background .2s, border-color .2s, color .2s, transform .2s;
    }

    .article-like-button:hover {
      border-color: #d8ff45;
      color: #d8ff45;
      transform: translateY(-1px);
    }

    .article-like-button[aria-pressed="true"] {
      border-color: #d8ff45;
      background: rgba(216,255,69,.1);
      color: #d8ff45;
    }

    .article-like-button:disabled {
      opacity: .6;
      cursor: wait;
      transform: none;
    }

    .article-like-heart {
      font-size: 18px;
      line-height: 1;
    }

    .article-like-count {
      font-family: "DM Mono", monospace;
      font-size: 12px;
      font-weight: 500;
    }

    .article-like-status {
      min-height: 18px;
      margin: 0;
      color: #888;
      font-size: 11px;
    }

    @media (max-width: 600px) {
      .article-reaction {
        margin-top: 42px;
        padding: 25px 12px;
      }

      .article-like-button {
        min-height: 44px;
      }

      .article-page {
        padding: 65px 18px;
      }

      .article-body {
        font-size: 16px;
        line-height: 1.9;
      }

      .article-title {
        font-size: clamp(27px, 7vw, 38px);
      }

      .article-inline-photo,
      .article-photo {
        margin: 28px 0;
      }

      .article-meta {
        white-space: normal;
        line-height: 1.8;
      }
    }
  </style>
</head>

<body>
  <main class="article-page">
    <a class="article-back" href="/news-list">
      ← NEWS 목록으로
    </a>

    <p class="news-category">${escapeHtml(article.category || "NEWS")}</p>

    <h1 class="article-title">${escapeHtml(title)}</h1>

    <p class="article-meta">
      ${escapeHtml(authorLabel)}
      ${publishedLabel ? ` · 발행 ${escapeHtml(publishedLabel)}` : ""}
      ${modifiedLabel ? ` · 수정 ${escapeHtml(modifiedLabel)}` : ""}
    </p>

    <article class="article-body">
      ${thumbnailHtml}

      <div class="article-content">
        ${bodyHtml}
      </div>

      <p>
        <a href="/#archive">
          FANTUBE ARCHIVE MEDIA 영상 아카이브 둘러보기 ↗
        </a>
      </p>

      <section class="article-reaction" aria-label="기사 좋아요">
        <p class="article-reaction-copy">이 기사가 마음에 드셨나요?</p>

        <button
          type="button"
          class="article-like-button"
          id="article-like-button"
          aria-pressed="false"
        >
          <span class="article-like-heart" aria-hidden="true">♡</span>
          <span>좋아요</span>
          <span class="article-like-count" id="article-like-count">0</span>
        </button>

        <p
          class="article-like-status"
          id="article-like-status"
          role="status"
          aria-live="polite"
        ></p>
      </section>
    </article>
  </main>

  <script>
  (() => {
    "use strict";

    const articleId = ${Number(article.id)};
    const button = document.getElementById("article-like-button");
    const countElement = document.getElementById("article-like-count");
    const statusElement = document.getElementById("article-like-status");
    const heartElement = button.querySelector(".article-like-heart");

    let liked = false;

    function getVisitorId() {
      const storageKey = "fantube_like_visitor_id";

      try {
        let visitorId = localStorage.getItem(storageKey);

        if (!visitorId) {
          if (crypto.randomUUID) {
            visitorId = crypto.randomUUID();
          } else {
            const bytes = new Uint8Array(16);
            crypto.getRandomValues(bytes);

            visitorId = Array.from(
              bytes,
              value => value.toString(16).padStart(2, "0")
            ).join("");
          }

          localStorage.setItem(storageKey, visitorId);
        }

        return visitorId;
      } catch {
        return "";
      }
    }

    const visitorId = getVisitorId();

    function updateLikeUI(data) {
      liked = Boolean(data.liked);

      countElement.textContent = Number(
        data.count || 0
      ).toLocaleString("ko-KR");

      button.setAttribute(
        "aria-pressed",
        liked ? "true" : "false"
      );

      heartElement.textContent = liked ? "♥" : "♡";
    }

    async function loadLikeState() {
      if (!visitorId) {
        statusElement.textContent =
          "브라우저 저장 기능을 사용할 수 없어 좋아요를 불러오지 못했습니다.";

        button.disabled = true;
        return;
      }

      try {
        const params = new URLSearchParams({
          article_id: String(articleId),
          visitor_id: visitorId
        });

        const response = await fetch(
          "/api/article-likes?" + params.toString(),
          {
            headers: {
              "Accept": "application/json"
            },
            cache: "no-store"
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "좋아요 정보를 불러오지 못했습니다."
          );
        }

        updateLikeUI(data);

      } catch (error) {
        statusElement.textContent =
          "좋아요 정보를 불러오지 못했습니다. 새로고침해 주세요.";
      }
    }

    button.addEventListener("click", async () => {
      if (!visitorId || button.disabled) return;

      button.disabled = true;
      statusElement.textContent = "처리 중입니다.";

      try {
        const response = await fetch("/api/article-likes", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify({
            article_id: articleId,
            visitor_id: visitorId,
            liked: !liked
          })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "좋아요 처리에 실패했습니다."
          );
        }

        updateLikeUI(data);

        statusElement.textContent = liked
          ? "이 기사에 좋아요를 표시했어요."
          : "좋아요를 취소했어요.";

      } catch (error) {
        statusElement.textContent =
          "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";

      } finally {
        button.disabled = false;
      }
    });

    loadLikeState();
  })();
  </script>
</body>
</html>`;

    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=60",
        "X-Content-Type-Options": "nosniff"
      }
    });

  } catch (error) {
    console.error("기사 페이지 생성 오류:", error);

    return articleErrorPage(
      500,
      "기사를 불러오는 중 오류가 발생했습니다."
    );
  }
}


// ----------------------------------------
// 기사 본문 설명 및 구조화 데이터 처리
// ----------------------------------------

function makeArticleDescription(article) {
  const excerpt = String(article.excerpt || "").trim();

  if (excerpt) {
    return excerpt.replace(/\s+/g, " ").slice(0, 155);
  }

  const blocks = parseStructuredBody(article.body);

  let text = "";

  if (blocks) {
    text = blocks.map((block) => {
      if (!block || typeof block !== "object") return "";

      if (block.type === "text") {
        return String(block.text || "");
      }

      if (block.type === "html") {
        return String(block.html || "").replace(/<[^>]*>/g, " ");
      }

      return "";
    }).join(" ");

  } else {
    text = String(article.body || "").replace(/<[^>]*>/g, " ");
  }

  text = text.replace(/\s+/g, " ").trim();

  return text
    ? text.slice(0, 155)
    : `${article.title || "FANTUBE ARCHIVE MEDIA"} | FANTUBE ARCHIVE MEDIA`;
}


// version 1과 version 2 모두 인식
function parseStructuredBody(body) {
  if (typeof body !== "string") return null;

  try {
    const parsed = JSON.parse(body);

    if (
      parsed &&
      (parsed.version === 1 || parsed.version === 2) &&
      Array.isArray(parsed.blocks)
    ) {
      return parsed.blocks;
    }

  } catch {
    // 기존 일반 텍스트 본문
  }

  return null;
}


// ----------------------------------------
// 작성자 표시 정보
// ----------------------------------------

function getByline(body) {
  try {
    const byline = JSON.parse(body)?.byline;
    const name = String(byline?.name || "").trim();

    if (!name) return null;

    return {
      name,
      role: byline.role === "편집장" ? "편집장" : "기자"
    };

  } catch {
    return null;
  }
}


// ----------------------------------------
// 본문 첫 이미지 주소 확인
// ----------------------------------------

function getFirstBodyImageUrl(body) {
  const blocks = parseStructuredBody(body);

  if (!blocks) return "";

  for (const block of blocks) {
    if (!block || typeof block !== "object") continue;

    if (block.type === "image") {
      const imageUrl = safeUrl(block.url);

      if (imageUrl) {
        return imageUrl;
      }
    }
  }

  return "";
}


// ----------------------------------------
// 기사 본문 렌더링
// ----------------------------------------

function renderArticleBody(body) {
  const blocks = parseStructuredBody(body);

  if (blocks) {
    const html = blocks.map((block) => {
      if (!block || typeof block !== "object") return "";

      // Admin에서 저장한 HTML 서식 블록
      if (block.type === "html") {
        return sanitizeStoredHTML(block.html);
      }

      // 기존 텍스트 블록
      if (block.type === "text") {
        return renderTextBlock(block.text);
      }

      // 이미지 블록
      if (block.type === "image") {
        return renderInlineImage(block);
      }

      return "";
    }).join("");

    return html || "<p>등록된 본문이 없습니다.</p>";
  }

  // 기존 일반 텍스트 본문
  return renderTextBlock(body);
}


// ----------------------------------------
// 저장된 HTML 보안 필터
// ----------------------------------------

function sanitizeStoredHTML(input) {
  let html = String(input || "");

  // 위험한 요소와 내부 콘텐츠 제거
  html = html.replace(
    /<(script|style|iframe|object|embed|svg|math|form|input|button)[^>]*>[\s\S]*?<\/\1\s*>/gi,
    ""
  );

  html = html.replace(
    /<(script|style|iframe|object|embed|svg|math|form|input|button)\b[^>]*\/?>/gi,
    ""
  );

  // HTML 주석 제거
  html = html.replace(/<!--[\s\S]*?-->/g, "");

  const allowedTags = new Set([
    "p",
    "br",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "strike",
    "span",
    "div",
    "h2",
    "h3",
    "h4",
    "ul",
    "ol",
    "li",
    "blockquote",
    "a",
    "sub",
    "sup"
  ]);

  const allowedStyles = new Set([
    "font-size",
    "color",
    "background-color",
    "font-weight",
    "font-style",
    "text-decoration",
    "text-align",
    "vertical-align"
  ]);

  // 허용된 태그와 속성만 다시 구성
  html = html.replace(
    /<\/?([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g,
    (original, tagName, attributes) => {
      const tag = tagName.toLowerCase();

      // 허용되지 않은 태그는 태그 자체만 제거
      if (!allowedTags.has(tag)) return "";

      // 닫는 태그
      if (original.startsWith("</")) {
        return `</${tag}>`;
      }

      const attrs = [];

      const attrRegex =
        /([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;

      let match;

      while ((match = attrRegex.exec(attributes))) {
        const name = match[1].toLowerCase();
        const value = match[2] ?? match[3] ?? match[4] ?? "";

        // 허용된 CSS 스타일만 유지
        if (name === "style") {
          const styles = [];

          for (const declaration of value.split(";")) {
            const colon = declaration.indexOf(":");

            if (colon < 0) continue;

            const property = declaration
              .slice(0, colon)
              .trim()
              .toLowerCase();

            const styleValue = declaration
              .slice(colon + 1)
              .trim();

            if (!allowedStyles.has(property)) continue;

            if (
              !styleValue ||
              /url\s*\(|expression\s*\(|javascript:|[<>]/i.test(styleValue)
            ) {
              continue;
            }

            styles.push(`${property}:${styleValue}`);
          }

          if (styles.length) {
            attrs.push(
              `style="${escapeHtml(styles.join(";"))}"`
            );
          }
        }

        // 링크 주소는 HTTP/HTTPS만 허용
        if (tag === "a" && name === "href") {
          const href = safeUrl(value);

          if (href) {
            attrs.push(`href="${escapeHtml(href)}"`);
          }
        }
      }

      if (tag === "a") {
        attrs.push('target="_blank"');
        attrs.push('rel="noopener noreferrer"');
      }

      return `<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>`;
    }
  );

  return html;
}


// ----------------------------------------
// 일반 텍스트 본문
// ----------------------------------------

function renderTextBlock(value) {
  const normalized = String(value || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  const paragraphs = normalized
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return paragraphs.map((paragraph) =>
    `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`
  ).join("");
}


// ----------------------------------------
// 기사 본문 이미지
// ----------------------------------------

function renderInlineImage(block) {
  const imageUrl = safeUrl(block.url);

  if (!imageUrl) return "";

  const caption = String(block.caption || "").trim();

  return `
    <figure class="article-inline-photo">
      <img
        src="${escapeHtml(imageUrl)}"
        alt="${escapeHtml(caption || "기사 사진")}"
        loading="lazy"
        decoding="async"
      >
      ${caption
        ? `<figcaption>${escapeHtml(caption)}</figcaption>`
        : ""}
    </figure>
  `;
}


// ----------------------------------------
// 날짜 처리
// ----------------------------------------

function toIsoDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString();
}

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Seoul"
  }).format(date).replace(/\. /g, ".").replace(/\.$/, "");
}


// 발행일시 및 수정일시 표시용
// 한국 시간 기준, 초 단위 없이 시:분까지만 표시
function formatDateTime(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Seoul"
  }).format(date);
}


// ----------------------------------------
// 기사 오류 페이지
// ----------------------------------------

function articleErrorPage(status, message) {
  const notFound = status === 404;

  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${notFound ? "기사를 찾을 수 없습니다." : "페이지 오류"} | FANTUBE ARCHIVE MEDIA</title>
  <meta name="robots" content="noindex, follow">
  <link rel="stylesheet" href="/style.css">
  <style>
    .article-error {
      max-width: 850px;
      margin: 0 auto;
      padding: 120px 24px;
      line-height: 1.8;
      color: #888;
    }

    .article-error a {
      color: inherit;
    }
  </style>
</head>
<body>
  <main class="article-error">
    <h1>${escapeHtml(message)}</h1>
    <p><a href="/news-list">뉴스 목록으로 돌아가기</a></p>
  </main>
</body>
</html>`;

  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, follow"
    }
  });
}


// ----------------------------------------
// 관리자 로그인 및 인증
// ----------------------------------------

async function adminLogin(request, env) {
  const body = await readBody(request);

  if (!body || typeof body.password !== "string") {
    return json({ error: "비밀번호를 입력해 주세요." }, 400);
  }

  if (!env.ADMIN_PASSWORD || body.password !== env.ADMIN_PASSWORD) {
    return json({ error: "비밀번호가 올바르지 않습니다." }, 401);
  }

  return json({ ok: true });
}

function isAdmin(request, env) {
  const header = request.headers.get("Authorization") || "";

  const password = header.startsWith("Bearer ")
    ? header.slice(7)
    : "";

  return Boolean(
    env.ADMIN_PASSWORD &&
    password === env.ADMIN_PASSWORD
  );
}


// ----------------------------------------
// R2 이미지 업로드
// ----------------------------------------

async function handleImageUpload(request, env) {
  if (request.method !== "POST") {
    return json({ error: "지원하지 않는 요청입니다." }, 405);
  }

  if (!isAdmin(request, env)) {
    return json({ error: "관리자 로그인이 필요합니다." }, 401);
  }

  if (!env.IMAGES) {
    return json({
      error: "R2 저장소 바인딩(IMAGES)을 찾을 수 없습니다."
    }, 500);
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file.arrayBuffer !== "function") {
      return json({ error: "업로드할 이미지 파일이 없습니다." }, 400);
    }

    const allowedTypes = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/gif": "gif",
      "image/avif": "avif"
    };

    const extension = allowedTypes[file.type];

    if (!extension) {
      return json({
        error: "JPG, PNG, WEBP, GIF, AVIF 이미지만 업로드할 수 있습니다."
      }, 400);
    }

    const maxSize = 30 * 1024 * 1024;

    if (file.size <= 0) {
      return json({ error: "빈 이미지 파일입니다." }, 400);
    }

    if (file.size > maxSize) {
      return json({
        error: "이미지 파일은 최대 30MB까지 업로드할 수 있습니다."
      }, 413);
    }

    const key = `articles/${crypto.randomUUID()}.${extension}`;
    const imageData = await file.arrayBuffer();

    await env.IMAGES.put(key, imageData, {
      httpMetadata: {
        contentType: file.type,
        cacheControl: "public, max-age=31536000"
      },
      customMetadata: {
        originalName: String(file.name || "image")
      }
    });

    const publicBase = String(
      env.R2_PUBLIC_URL || R2_PUBLIC_URL
    ).replace(/\/+$/, "");

    const imageUrl = `${publicBase}/${key}`;

    return json({
      ok: true,
      url: imageUrl,
      key
    });

  } catch (error) {
    console.error("이미지 업로드 오류:", error);

    return json({
      error: "이미지 업로드 중 서버 오류가 발생했습니다."
    }, 500);
  }
}


// ----------------------------------------
// 기사 좋아요 API
// ----------------------------------------

async function handleArticleLikes(request, env, url) {
  if (request.method !== "GET" && request.method !== "POST") {
    return json({ error: "지원하지 않는 요청입니다." }, 405);
  }

  let body = null;

  if (request.method === "POST") {
    body = await readBody(request);

    if (!body) {
      return json({ error: "요청 내용을 확인할 수 없습니다." }, 400);
    }
  }

  const articleIdValue = request.method === "GET"
    ? url.searchParams.get("article_id")
    : body.article_id;

  const visitorId = String(
    request.method === "GET"
      ? url.searchParams.get("visitor_id") || ""
      : body.visitor_id || ""
  );

  const articleId = Number(articleIdValue);

  if (!Number.isSafeInteger(articleId) || articleId < 1) {
    return json({ error: "올바른 기사 정보가 필요합니다." }, 400);
  }

  if (!/^[a-zA-Z0-9_-]{16,80}$/.test(visitorId)) {
    return json({ error: "방문자 정보를 확인할 수 없습니다." }, 400);
  }

  if (request.method === "POST" && typeof body.liked !== "boolean") {
    return json({ error: "좋아요 상태가 올바르지 않습니다." }, 400);
  }

  try {
    // 별도 D1 마이그레이션 없이 최초 요청 시 테이블을 준비한다.
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS article_likes (
        article_id INTEGER NOT NULL,
        visitor_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (article_id, visitor_id)
      )`
    ).run();

    const article = await env.DB.prepare(
      `SELECT id FROM articles
       WHERE id = ? AND published = 1
       LIMIT 1`
    ).bind(articleId).first();

    if (!article) {
      return json({ error: "기사를 찾을 수 없습니다." }, 404);
    }

    if (request.method === "POST") {
      if (body.liked) {
        await env.DB.prepare(
          `INSERT OR IGNORE INTO article_likes
           (article_id, visitor_id, created_at)
           VALUES (?, ?, ?)`
        ).bind(
          articleId,
          visitorId,
          new Date().toISOString()
        ).run();

      } else {
        await env.DB.prepare(
          `DELETE FROM article_likes
           WHERE article_id = ? AND visitor_id = ?`
        ).bind(articleId, visitorId).run();
      }
    }

    const countRow = await env.DB.prepare(
      `SELECT COUNT(*) AS count
       FROM article_likes
       WHERE article_id = ?`
    ).bind(articleId).first();

    const likedRow = await env.DB.prepare(
      `SELECT 1 AS liked
       FROM article_likes
       WHERE article_id = ? AND visitor_id = ?
       LIMIT 1`
    ).bind(articleId, visitorId).first();

    return json({
      ok: true,
      count: Number(countRow?.count || 0),
      liked: Boolean(likedRow)
    });

  } catch (error) {
    console.error("기사 좋아요 처리 오류:", error);

    return json({
      error: "좋아요 처리 중 서버 오류가 발생했습니다."
    }, 500);
  }
}


// ----------------------------------------
// 기사 관리 API
// ----------------------------------------

function slugify(value) {
  const slug = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || `article-${crypto.randomUUID()}`;
}

async function handleArticles(request, env, url) {
  const id = url.pathname.match(/^\/api\/articles\/(\d+)$/)?.[1];
  const admin = url.searchParams.get("admin") === "1";

  if (admin && !isAdmin(request, env)) {
    return json({ error: "관리자 로그인이 필요합니다." }, 401);
  }

  if (request.method === "GET") {
    try {
      const slug = url.searchParams.get("slug");

      if (id || slug) {
        const article = await env.DB.prepare(
          `SELECT id, title, slug, excerpt, body, category,
                  thumbnail_url, created_at, updated_at
           FROM articles
           WHERE ${id ? "id = ?" : "slug = ?"}
             AND published = 1
           LIMIT 1`
        ).bind(id ? Number(id) : slug).first();

        if (!article) {
          return json({ error: "기사를 찾을 수 없습니다." }, 404);
        }

        return json({ article });
      }

      const query = admin
        ? `SELECT id, title, slug, excerpt, body, category,
             thumbnail_url, published, created_at, updated_at
           FROM articles ORDER BY created_at DESC`
        : `SELECT id, title, slug, excerpt, category,
             thumbnail_url, created_at
           FROM articles WHERE published = 1
           ORDER BY created_at DESC`;

      const { results } = await env.DB.prepare(query).all();

      return json({ articles: results });

    } catch (error) {
      console.error("기사 조회 오류:", error);

      return json({
        error: "기사 조회에 실패했습니다."
      }, 500);
    }
  }

  if (!isAdmin(request, env)) {
    return json({ error: "관리자 로그인이 필요합니다." }, 401);
  }

  if (request.method === "POST" || request.method === "PUT") {
    if (request.method === "PUT" && !id) {
      return json({ error: "기사 ID가 필요합니다." }, 400);
    }

    const body = await readBody(request);

    if (!body || !String(body.title || "").trim()) {
      return json({ error: "기사 제목을 입력해 주세요." }, 400);
    }

    const now = new Date().toISOString();
    const title = String(body.title).trim();
    const slug = slugify(body.slug || title);
    const excerpt = String(body.excerpt || "");

    // Admin에서 전달한 본문 JSON 문자열을 그대로 저장
    const articleBody = String(body.body || "");

    const category = String(body.category || "NEWS");
    const thumbnail = String(body.thumbnail_url || "");
    const published = body.published ? 1 : 0;

    try {
      if (request.method === "POST") {
        const result = await env.DB.prepare(
          `INSERT INTO articles
          (title, slug, excerpt, body, category, thumbnail_url,
           published, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          title,
          slug,
          excerpt,
          articleBody,
          category,
          thumbnail,
          published,
          now,
          now
        ).run();

        return json({
          ok: true,
          id: result.meta.last_row_id
        }, 201);
      }

      const result = await env.DB.prepare(
        `UPDATE articles SET title=?, slug=?, excerpt=?, body=?,
         category=?, thumbnail_url=?, published=?, updated_at=?
         WHERE id=?`
      ).bind(
        title,
        slug,
        excerpt,
        articleBody,
        category,
        thumbnail,
        published,
        now,
        Number(id)
      ).run();

      if (!result.meta.changes) {
        return json({
          error: "해당 기사를 찾을 수 없습니다."
        }, 404);
      }

      return json({ ok: true });

    } catch (error) {
      console.error("기사 저장 오류:", error);

      return json({
        error: "기사 저장에 실패했습니다."
      }, 500);
    }
  }

  if (request.method === "DELETE" && id) {
    try {
      const result = await env.DB.prepare(
        "DELETE FROM articles WHERE id=?"
      ).bind(Number(id)).run();

      if (!result.meta.changes) {
        return json({
          error: "해당 기사를 찾을 수 없습니다."
        }, 404);
      }

      return json({ ok: true });

    } catch (error) {
      console.error("기사 삭제 오류:", error);

      return json({
        error: "기사 삭제에 실패했습니다."
      }, 500);
    }
  }

  return json({
    error: "지원하지 않는 요청입니다."
  }, 405);
}


// ----------------------------------------
// 영상 관리 API
// ----------------------------------------

async function handleVideos(request, env, url) {
  const id = url.pathname.match(/^\/api\/videos\/(\d+)$/)?.[1];
  const admin = url.searchParams.get("admin") === "1";

  if (admin && !isAdmin(request, env)) {
    return json({ error: "관리자 로그인이 필요합니다." }, 401);
  }

  if (request.method === "GET") {
    try {
      const query = admin
        ? `SELECT id, title, youtube_id, category, description,
             shoot_date, published, created_at, updated_at
           FROM videos ORDER BY created_at DESC`
        : `SELECT id, title, youtube_id, category, description,
             shoot_date, created_at
           FROM videos WHERE published = 1
           ORDER BY created_at DESC`;

      const { results } = await env.DB.prepare(query).all();

      return json({ videos: results });

    } catch (error) {
      console.error("영상 조회 오류:", error);

      return json({
        error: "영상 조회에 실패했습니다."
      }, 500);
    }
  }

  if (!isAdmin(request, env)) {
    return json({ error: "관리자 로그인이 필요합니다." }, 401);
  }

  if (request.method === "POST" || request.method === "PUT") {
    if (request.method === "PUT" && !id) {
      return json({ error: "영상 ID가 필요합니다." }, 400);
    }

    const body = await readBody(request);

    if (!body || !String(body.title || "").trim()) {
      return json({ error: "영상 제목을 입력해 주세요." }, 400);
    }

    const youtubeId = String(body.youtube_id || "").trim();

    if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) {
      return json({
        error: "유효한 유튜브 영상 ID 11자리를 입력해 주세요."
      }, 400);
    }

    const title = String(body.title).trim();
    const category = String(body.category || "FANCAM");
    const description = String(body.description || "");
    const shootDate = String(body.shoot_date || "");
    const published = body.published ? 1 : 0;
    const now = new Date().toISOString();

    try {
      if (request.method === "POST") {
        const result = await env.DB.prepare(
          `INSERT INTO videos
          (title, youtube_id, category, description, shoot_date,
           published, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          title,
          youtubeId,
          category,
          description,
          shootDate,
          published,
          now,
          now
        ).run();

        return json({
          ok: true,
          id: result.meta.last_row_id
        }, 201);
      }

      const result = await env.DB.prepare(
        `UPDATE videos SET title=?, youtube_id=?, category=?,
         description=?, shoot_date=?, published=?, updated_at=?
         WHERE id=?`
      ).bind(
        title,
        youtubeId,
        category,
        description,
        shootDate,
        published,
        now,
        Number(id)
      ).run();

      if (!result.meta.changes) {
        return json({
          error: "해당 영상을 찾을 수 없습니다."
        }, 404);
      }

      return json({ ok: true });

    } catch (error) {
      console.error("영상 저장 오류:", error);

      return json({
        error: "영상 저장에 실패했습니다."
      }, 500);
    }
  }

  if (request.method === "DELETE" && id) {
    try {
      const result = await env.DB.prepare(
        "DELETE FROM videos WHERE id=?"
      ).bind(Number(id)).run();

      if (!result.meta.changes) {
        return json({
          error: "해당 영상을 찾을 수 없습니다."
        }, 404);
      }

      return json({ ok: true });

    } catch (error) {
      console.error("영상 삭제 오류:", error);

      return json({
        error: "영상 삭제에 실패했습니다."
      }, 500);
    }
  }

  return json({
    error: "지원하지 않는 요청입니다."
  }, 405);
}
