const SITE_URL = "https://fantubearchive.com";
const R2_PUBLIC_URL =
  "https://pub-e9c532cb28494ea287fa99ff9e9c693d.r2.dev";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 메인 홈페이지 서버 렌더링
    if (path === "/" && request.method === "GET") {
      return renderHomePage(url, request, env);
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

      const assetUrl = new URL("/news.html", url.origin);
      return env.ASSETS.fetch(new Request(assetUrl, request));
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


// 지정한 ID를 가진 요소의 내부 HTML만 안전하게 교체한다.
function replaceDivContents(source, elementId, replacement) {
  const escapedId = String(elementId).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const openPattern = new RegExp(
    `<div\\b(?=[^>]*\\bid=["']${escapedId}["'])[^>]*>`,
    "i"
  );

  const opening = openPattern.exec(source);

  if (!opening) {
    console.warn(`HTML 컨테이너를 찾지 못했습니다: #${elementId}`);
    return source;
  }

  const contentStart = opening.index + opening[0].length;
  const tokenPattern = /<\/?div\b[^>]*>/gi;

  tokenPattern.lastIndex = contentStart;

  let depth = 1;
  let token;

  while ((token = tokenPattern.exec(source))) {
    if (/^<\//.test(token[0])) {
      depth -= 1;
    } else if (!/\/\s*>$/.test(token[0])) {
      depth += 1;
    }

    if (depth === 0) {
      return (
        source.slice(0, contentStart) +
        replacement +
        source.slice(token.index)
      );
    }
  }

  console.error(`HTML 컨테이너의 닫는 태그를 찾지 못했습니다: #${elementId}`);
  return source;
}


// ----------------------------------------
// 메인 홈페이지 서버 렌더링
// ----------------------------------------

async function renderHomePage(url, request, env) {
  const assetUrl = new URL("/", url.origin);
  let assetResponse;

  try {
    assetResponse = await env.ASSETS.fetch(new Request(assetUrl, {
      method: "GET",
      headers: request.headers
    }));

    if (!assetResponse.ok) return assetResponse;
  } catch (error) {
    console.error("메인 홈페이지 정적 파일 조회 오류:", error);
    return new Response("홈페이지를 불러오지 못했습니다.", { status: 503 });
  }

  try {
    let html = await assetResponse.text();

    // 공개된 최신 기사 조회
    const articleResult = await env.DB.prepare(
      `SELECT id, title, slug, excerpt, category, thumbnail_url,
              created_at, updated_at
       FROM articles
       WHERE published = 1
         AND slug IS NOT NULL
         AND slug != ''
       ORDER BY created_at DESC
       LIMIT 30`
    ).all();

    const articles = articleResult.results || [];
    const latest = articles.slice(0, 3);
    const lead = latest[0] || null;
    const sides = latest.slice(1, 3);
    const pageArticles = articles.slice(0, 6);

    const formatHomeDate = (value) => {
      if (!value) return "";

      const date = new Date(value);

      if (Number.isNaN(date.getTime())) return "";

      return new Intl.DateTimeFormat("ko-KR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: "Asia/Seoul"
      }).format(date);
    };

    const articleHref = (article) =>
      `/news/${encodeURIComponent(String(article.slug || ""))}`;

    // 대표 기사
    if (lead) {
      const leadTitle = escapeHtml(lead.title || "제목 없음");
      const leadExcerpt = escapeHtml(lead.excerpt || "");
      const leadCategory = escapeHtml(lead.category || "TOP STORY");
      const leadDate = formatHomeDate(lead.created_at || lead.updated_at);
      const leadImage = safeUrl(lead.thumbnail_url);

      const leadStyle = leadImage
        ? ` style="--lead-image:url(&quot;${escapeHtml(leadImage)}&quot;)"`
        : "";

      html = html.replace(
        /<article class="lead-card" id="leadCard">[\s\S]*?<\/article>/,
        `<article class="lead-card" id="leadCard"${leadStyle}>
          <div class="lead-content">
            <span class="category">${leadCategory}</span>
            <h1 class="lead-title"><a href="${escapeHtml(articleHref(lead))}">${leadTitle}</a></h1>
            <p class="lead-excerpt">${leadExcerpt}</p>
            <div class="meta">FANTUBE ARCHIVE MEDIA${leadDate ? ` · ${escapeHtml(leadDate)}` : ""}</div>
          </div>
        </article>`
      );
    } else {
      html = html.replace(
        /<article class="lead-card" id="leadCard">[\s\S]*?<\/article>/,
        '<article class="lead-card" id="leadCard"><div class="lead-content"><span class="category">FANTUBE NEWS</span><h1 class="lead-title">새로운 소식을 준비하고 있습니다.</h1><p class="lead-excerpt">등록된 최신 기사가 없습니다.</p></div></article>'
      );
    }

    // 메인 우측 최신 기사 2건
    const sideHtml = sides.map((article) => {
      const date = formatHomeDate(article.created_at || article.updated_at);
      const image = safeUrl(article.thumbnail_url);

      return `<a class="side-story" href="${escapeHtml(articleHref(article))}">
        <div class="story-thumb">${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(article.title || "")}" loading="lazy" decoding="async">` : ""}</div>
        <div class="side-story-copy">
          <span class="category">${escapeHtml(article.category || "LATEST NEWS")}</span>
          <h3>${escapeHtml(article.title || "제목 없음")}</h3>
          <p>${escapeHtml(date || "FANTUBE ARCHIVE MEDIA")}</p>
        </div>
      </a>`;
    }).join("\n");

    html = replaceDivContents(
      html,
      "sideStories",
      sideHtml || '<p class="news-empty">등록된 최신 기사가 없습니다.</p>'
    );

    // 검색엔진이 읽을 수 있는 초기 HTML 뉴스 카드 6건
    const newsCards = pageArticles.length
      ? pageArticles.map((article) => {
          const href = articleHref(article);
          const title = escapeHtml(article.title || "제목 없음");
          const excerpt = escapeHtml(article.excerpt || "");
          const category = escapeHtml(article.category || "NEWS");
          const date = formatHomeDate(article.created_at || article.updated_at);
          const image = safeUrl(article.thumbnail_url);

          const imageHtml = image
            ? `<img src="${escapeHtml(image)}" alt="${title}" loading="lazy" decoding="async">`
            : `<div style="width:100%;height:100%;display:grid;place-items:center;color:#777;font:11px 'DM Mono',monospace">FANTUBE ARCHIVE</div>`;

          return `<article class="news-card">
            <a class="news-art" href="${escapeHtml(href)}" aria-label="${title}">${imageHtml}</a>
            <div class="category">${category}</div>
            <h3><a href="${escapeHtml(href)}">${title}</a></h3>
            ${excerpt ? `<p class="excerpt">${excerpt}</p>` : ""}
            <div class="meta">FANTUBE ARCHIVE MEDIA${date ? ` · ${escapeHtml(date)}` : ""}</div>
          </article>`;
        }).join("\n")
      : '<p class="news-empty">현재 공개된 기사가 없습니다.</p>';

    html = replaceDivContents(html, "newsGrid", newsCards);

    // NEWS DESK 티커
    html = html.replace(
      /<div class="breaking-text" id="breakingText"[^>]*>[\s\S]*?<\/div>/,
      lead
        ? `<div class="breaking-text" id="breakingText"><a href="${escapeHtml(articleHref(lead))}">${escapeHtml(lead.title || "최신 뉴스")}</a></div>`
        : '<div class="breaking-text" id="breakingText">판튜브 뉴스 최신 소식을 전해드립니다.</div>'
    );

    // 영상 초기 HTML 서버 렌더링
    let videos = [];

    try {
      const videoResult = await env.DB.prepare(
        `SELECT id, title, youtube_id, category, description, shoot_date, created_at
         FROM videos
         WHERE published = 1
         ORDER BY created_at DESC
         LIMIT 12`
      ).all();

      videos = videoResult.results || [];
    } catch (videoError) {
      console.error("메인 홈페이지 영상 서버 렌더링 오류:", videoError);
    }

    const videoCards = videos.map((video) => {
      const youtubeId = String(video.youtube_id || "").trim();

      if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) return "";

      const categoryRaw = String(video.category || "OTHER").trim().toUpperCase();
      const category = categoryRaw === "FAN_EVENT" ? "FAN EVENT" : categoryRaw;

      const categoryFilter = ["STAGE", "FAN EVENT", "FESTIVAL", "OTHER"].includes(category)
        ? category
        : "OTHER";

      const videoUrl = `https://www.youtube.com/watch?v=${youtubeId}`;
      const thumbUrl = `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
      const date = formatHomeDate(video.shoot_date || video.created_at);

      return `<a class="video-card" href="${videoUrl}" target="_blank" rel="noopener noreferrer" data-category="${escapeHtml(categoryFilter)}">
        <img src="${thumbUrl}" alt="${escapeHtml(video.title || "영상 아카이브")}" loading="lazy" decoding="async">
        <div class="video-info">
          <h3>${escapeHtml(video.title || "제목 없음")}</h3>
          <p>${escapeHtml(categoryFilter)}${date ? ` · ${escapeHtml(date)}` : ""}</p>
        </div>
      </a>`;
    }).filter(Boolean).join("\n");

    html = replaceDivContents(
      html,
      "videoGrid",
      videoCards || '<p class="news-empty">등록된 영상이 없습니다.</p>'
    );

    // 홈페이지 ItemList 구조화 데이터
    if (articles.length) {
      const itemList = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": "판튜브 뉴스 - 최신 K-POP 및 엔터테인먼트 뉴스",
        "url": `${SITE_URL}/`,
        "mainEntity": {
          "@type": "ItemList",
          "itemListElement": articles.slice(0, 10).map((article, index) => ({
            "@type": "ListItem",
            "position": index + 1,
            "url": `${SITE_URL}${articleHref(article)}`,
            "name": String(article.title || "제목 없음")
          }))
        }
      };

      const jsonLd = JSON.stringify(itemList)
        .replace(/</g, "\\u003c")
        .replace(/>/g, "\\u003e")
        .replace(/&/g, "\\u0026");

      html = html.replace(
        "</head>",
        `<script type="application/ld+json">${jsonLd}</script>\n</head>`
      );
    }

    const headers = new Headers(assetResponse.headers);
    headers.set("Content-Type", "text/html; charset=utf-8");
    headers.set("Cache-Control", "public, max-age=0, s-maxage=30");
    headers.set("X-Content-Type-Options", "nosniff");

    return new Response(html, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    });
  } catch (error) {
    console.error("메인 홈페이지 서버 렌더링 오류:", error);

    const fallbackHeaders = new Headers(assetResponse.headers);
    fallbackHeaders.set("X-Fantube-SSR", "failed");
    fallbackHeaders.set("Cache-Control", "no-store");

    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers: fallbackHeaders
    });
  }
}
// ----------------------------------------
// 서버 렌더링 뉴스 목록 페이지
// ----------------------------------------

async function renderNewsList(url, request, env) {
  const assetUrl = new URL("/news-list.html", url.origin);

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
          article => normalizeCategory(article.category) === selectedCategory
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
      Math.max(1, Number.isFinite(requestedPage) ? requestedPage : 1)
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

          return `<a class="article-card" href="${escapeHtml(href)}">
            ${image}
            <div class="article-info">
              <div class="article-category">${category}</div>
              <h3 class="article-title">${title}</h3>
              ${excerpt ? `<p class="article-excerpt">${excerpt}</p>` : ""}
              <div class="article-date">${date}</div>
            </div>
          </a>`;
        }).join("\n")
      : '<div class="state-message">등록된 기사가 없습니다.</div>';

    let pagination = "";

    if (totalPages > 1) {
      pagination += `<button type="button" data-page="${currentPage - 1}" ${currentPage === 1 ? "disabled" : ""}>이전</button>`;

      for (let page = 1; page <= totalPages; page++) {
        pagination += `<button type="button" data-page="${page}" class="${page === currentPage ? "active" : ""}" ${page === currentPage ? 'aria-current="page"' : ""}>${page}</button>`;
      }

      pagination += `<button type="button" data-page="${currentPage + 1}" ${currentPage === totalPages ? "disabled" : ""}>다음</button>`;
    }

    const titleMap = {
      ALL: "LATEST NEWS",
      "K-POP": "K-POP",
      ENTERTAINMENT: "ENTERTAINMENT",
      PERFORMANCE: "PERFORMANCE",
      CULTURE: "CULTURE"
    };

    const activeTitle = titleMap[selectedCategory] || "LATEST NEWS";

    html = html.replace(
      /<link rel="canonical" href="[^"]*">/,
      '<link rel="canonical" href="https://fantubearchive.com/news-list">'
    );

    html = html.replace(
      '<h2 id="listTitle">LATEST NEWS</h2>',
      `<h2 id="listTitle">${activeTitle}</h2>`
    );

    html = html.replace(
      '<span id="articleCount"></span>',
      `<span id="articleCount">${filtered.length} ARTICLES</span>`
    );

    html = replaceDivContents(html, "articleList", cards);

    html = html.replace(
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

    const fallback = await env.ASSETS.fetch(new Request(assetUrl, {
      method: "GET",
      headers: request.headers
    }));

    return fallback;
  }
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
    const dateValue = article.updated_at || article.created_at;
    const datePublished = toIsoDate(article.created_at);
    const dateModified = toIsoDate(dateValue);

    const bodyHtml = renderArticleBody(article.body);

    // 본문 첫 이미지와 대표 이미지 비교
    const bodyFirstImage = getFirstBodyImageUrl(article.body);

    // 본문 첫 이미지와 대표 이미지가 다를 때만 대표 이미지 표시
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
      "author": {
        "@type": "Organization",
        "name": "FANTUBE ARCHIVE MEDIA"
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
      FANTUBE ARCHIVE MEDIA
      ${dateValue ? ` · ${escapeHtml(formatDate(dateValue))}` : ""}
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

        <p class="article-like-status" id="article-like-status" role="status" aria-live="polite"></p>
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

      countElement.textContent =
        Number(data.count || 0).toLocaleString("ko-KR");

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

      if (block.type === "html") {
        return sanitizeStoredHTML(block.html);
      }

      if (block.type === "text") {
        return renderTextBlock(block.text);
      }

      if (block.type === "image") {
        return renderInlineImage(block);
      }

      return "";
    }).join("");

    return html || "<p>등록된 본문이 없습니다.</p>";
  }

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

      if (!allowedTags.has(tag)) return "";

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
    // 최초 요청 시 좋아요 테이블 준비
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
  ${admin ? "" : "AND published = 1"}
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
      return json({ error: "기사 조회에 실패했습니다." }, 500);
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
        return json({ error: "해당 기사를 찾을 수 없습니다." }, 404);
      }

      return json({ ok: true });

    } catch (error) {
      console.error("기사 저장 오류:", error);
      return json({ error: "기사 저장에 실패했습니다." }, 500);
    }
  }

  if (request.method === "DELETE" && id) {
    try {
      const result = await env.DB.prepare(
        "DELETE FROM articles WHERE id=?"
      ).bind(Number(id)).run();

      if (!result.meta.changes) {
        return json({ error: "해당 기사를 찾을 수 없습니다." }, 404);
      }

      return json({ ok: true });

    } catch (error) {
      console.error("기사 삭제 오류:", error);
      return json({ error: "기사 삭제에 실패했습니다." }, 500);
    }
  }

  return json({ error: "지원하지 않는 요청입니다." }, 405);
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
      return json({ error: "영상 조회에 실패했습니다." }, 500);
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
    const category = String(body.category || "OTHER");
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
        return json({ error: "해당 영상을 찾을 수 없습니다." }, 404);
      }

      return json({ ok: true });

    } catch (error) {
      console.error("영상 저장 오류:", error);
      return json({ error: "영상 저장에 실패했습니다." }, 500);
    }
  }

  if (request.method === "DELETE" && id) {
    try {
      const result = await env.DB.prepare(
        "DELETE FROM videos WHERE id=?"
      ).bind(Number(id)).run();

      if (!result.meta.changes) {
        return json({ error: "해당 영상을 찾을 수 없습니다." }, 404);
      }

      return json({ ok: true });

    } catch (error) {
      console.error("영상 삭제 오류:", error);
      return json({ error: "영상 삭제에 실패했습니다." }, 500);
    }
  }

  return json({ error: "지원하지 않는 요청입니다." }, 405);
}
