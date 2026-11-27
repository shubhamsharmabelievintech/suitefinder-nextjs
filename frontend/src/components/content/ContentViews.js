import Link from "next/link";
import { ArticleMarketLink, ShareIcons } from "./ArticleParts";
import ContactForm from "./ContactForm";
import SearchCta from "@/components/location/SearchCta";

// Markup of page.php, contact-us.php, single.php and the article list templates. All HTML from the database is
// cleaned on the server (renderContent).

/** The theme's stylesheet of the template, limited to a wrapper carrying the classes of the theme's <body>. */
export function Themed({ file, wrapper, children }) {
  return (
    <>
      <link rel="stylesheet" href={`/theme/${file}.css`} precedence="default" />
      <div className={`${wrapper} wp-embed-responsive wp-theme-suitefinder font-suiteoutfit full-width custom-font-enabled single-author`}>{children}</div>
    </>
  );
}

export function PageView({ content }) {
  return (
    <Themed file="page/page" wrapper="sf-page page page-template-default">
      <section className="title-section">
        <h1 className="page-entry-title">{content.title}</h1>
      </section>
      <div id="primary" className="container site-content page_customcs">
        <div id="content" role="main">
          <article className="page type-page status-publish hentry">
            <header className="entry-header" style={{ display: "none" }}>
              <h2 className="entry-title">{content.title}</h2>
            </header>
            <div className="entry-content">
              <div dangerouslySetInnerHTML={{ __html: content.html }} />
              {content.hasForm && <ContactForm page={content.slug} />}
            </div>
          </article>
        </div>
      </div>
    </Themed>
  );
}

export function ContactView({ content }) {
  return (
    <Themed file="contact/page" wrapper="sf-contact page page-template-contact-us">
      <section className="contact_us__banner flex flex-col justify-center items-center">
        <h1 className="contact_us__hero_txt">Get in touch</h1>
        <ul className="relative z-10 mt-16 flex flex-col justify-center items-start gap-4 text-white">
          <li className="flex items-baseline gap-3">
            <i className="fa-solid fa-location-dot" aria-hidden="true" />
            <p className="text-white hover:text-white">
              312 W. 2nd St #2543 <br /> Casper, WY 82601
            </p>
          </li>
          <li className="flex items-center gap-3">
            <i className="fa-solid fa-phone" aria-hidden="true" />
            <a href="tel:+312-380-0226" className="text-white hover:text-white">
              312-380-0226
            </a>
          </li>
        </ul>
      </section>
      <section className="contact_us__form_sec">
        <div className="container">
          <div className="contact_us__form_wrp">
            <h2 className="contact_us__subttl">Let&apos;s start a conversation</h2>
            <ContactForm page={content.slug} />
          </div>
        </div>
      </section>
    </Themed>
  );
}

export function ArticleView({ content }) {
  const { category, tags } = content;
  return (
    <Themed file="article/single" wrapper="sf-article single single-post">
      <section className="blog_banner singleart single_articles__banner" style={content.image ? { backgroundImage: `url("${content.image}")` } : undefined}>
        <div className="container">
          <div className="single_articles__banner_ttl_box">
            <h1 className="single_articles__banner_ttl">{content.title}</h1>
            <p className="single_articles__banner_subttl">{content.subtitle}</p>
            <div className="single_articles__banner_dtl_wrp">
              <p className="single_articles__banner_date">{content.date}</p>
            </div>
          </div>
        </div>
      </section>
      <div className="single_articles__main_content">
        <ShareIcons url={`${(process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "")}/${content.slug}`} />
        <section className="singleart blog-detail-sec single_articles__content_box">
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb cstm_breadcrumb p-0">
              <li className="breadcrumb-item cstm_breadcrumb__item">
                <Link href="/" aria-label="Home">
                  <i className="fa-solid fa-house" aria-hidden="true" />
                </Link>
              </li>
              {category && (
                <li className="breadcrumb-item cstm_breadcrumb__item gg">
                  <Link href={category.url}>{category.name}</Link>
                </li>
              )}
              <li className="breadcrumb-item cstm_breadcrumb__item active" aria-current="page">
                {content.title}
              </li>
            </ol>
          </nav>
          {category && (
            <span className="single_articles__category_label">
              <Link href={category.url}>{category.name}</Link>
            </span>
          )}
          <div className="container p-0">
            <div className="blog-dt-extend single_articles__text_box">
              <div dangerouslySetInnerHTML={{ __html: content.html }} />
              <ArticleMarketLink />
              {tags.shown && (
                <div className="guide_tags">
                  <h2>Featured in this article</h2>
                  <div className="articles_single__featured_tags_wrp">
                    {tags.list.map((tag) => (
                      <span key={tag.url} className={tag.kind}>
                        <Link href={tag.url}>{tag.name}</Link>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
      <SearchCta />
    </Themed>
  );
}

export function ArticleListView({ content }) {
  const { banner, page, pages, slug } = content;
  const href = (number) => (number === 1 ? `/${slug}` : `/${slug}/page/${number}`);
  // the theme shows the previous, current and next page number
  const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter((i) => Math.abs(i - page) <= 1);
  return (
    <Themed file="article/list" wrapper="sf-articles page">
      {banner.text && (
        <section className="blog_banner cstm_articles__banner" style={banner.image ? { backgroundImage: `url("${banner.image}")` } : undefined}>
          <div className="container h-100">
            <div className="row h-100 align-items-center">
              <div className="inner_banner_info cstm_articles__banner_ttl_box">
                <h1 className="cstm_articles__banner_ttl">
                  {banner.text}
                  <em>.</em>
                </h1>
              </div>
            </div>
          </div>
        </section>
      )}
      <section className="blog-post-sec">
        <div className="container">
          <div className="blog-post-content cstm_articles__content_box">
            {content.articles.map((article) => (
              <div key={article.id} className="cstm_articles__card">
                <div className="blog-post-img cstm_articles__card_img">
                  <Link href={article.url}>{article.image && <img src={article.image} className="img-fluid" alt="article-img" />}</Link>
                </div>
                <div className="blog-post-text cstm_articles__card_text_col">
                  <div className="blog-details cstm_articles__card_details">
                    <h3 className="cstm_articles__card_ttl">
                      <Link href={article.url}>{article.title}</Link>
                    </h3>
                    <span className="cstm_articles__card_date">{article.date}</span>
                    <p className="cstm_articles__card_text">
                      {article.excerpt}{" "}
                      <Link href={article.url} style={{ color: "#000" }}>
                        [...]
                      </Link>
                    </p>
                  </div>
                </div>
                <div className="read-more-btn cstm_articles__card_btn">
                  <Link href={article.url}>Read More</Link>
                </div>
              </div>
            ))}
          </div>
          <div className="pagi_div_pagination cstm_articles__pagination">
            {pages > 1 && (
              <ul>
                {page > 1 && (
                  <Link className="pagination-cs-links" href={href(page - 1)} aria-label="Previous page">
                    <i className="fas fa-angle-double-left" aria-hidden="true" />
                  </Link>
                )}
                {numbers.map((number) =>
                  number === page ? (
                    <li key={number} className="active">
                      {number}
                    </li>
                  ) : (
                    <li key={number}>
                      <Link href={href(number)} className="inactive">
                        {number}
                      </Link>
                    </li>
                  ),
                )}
                {page < pages && (
                  <Link className="pagination-cs-links" href={href(page + 1)} aria-label="Next page">
                    <i className="fas fa-angle-double-right" aria-hidden="true" />
                  </Link>
                )}
              </ul>
            )}
          </div>
        </div>
      </section>
    </Themed>
  );
}

export default function ContentView({ content }) {
  const View = { page: PageView, contact: ContactView, article: ArticleView, list: ArticleListView }[content.kind];
  return <View content={content} />;
}
