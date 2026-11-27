function ArticleCard({ post, featured }) {
  return (
    <a
      href={post.url}
      className={`bg-white text-suitegreen shadow-card ${
        featured
          ? "flex max-h-full min-h-[280px] flex-col min-[768px]:max-[1025px]:row-span-2"
          : "grid max-h-[110px] grid-cols-[2fr_3fr] min-[768px]:max-[1025px]:max-h-max"
      }`}
    >
      {post.image && (
        <div className={featured ? "h-[200px]" : "grid min-h-0"}>
          <img src={post.image} alt={post.imageAlt} loading="lazy" className={`h-full w-full object-cover ${featured ? "max-h-[200px]" : "max-h-[110px]"}`} />
        </div>
      )}
      <div className="flex h-full min-h-0 flex-col justify-between p-2.5">
        <h4 className="line-clamp-3 h-[70px] max-h-[70px] font-display text-xl leading-[1.2] capitalize">{post.title}</h4>
        <span className="pt-[5px] text-xs text-suitecharcoal">{post.date}</span>
      </div>
    </a>
  );
}

export default function RecentArticles({ blocks, loading }) {
  return (
    <section className="bg-suitegolden py-[100px] max-[601px]:pt-[50px] max-[601px]:pb-[70px]">
      <div className="sf-container">
        <h2 className="mx-auto flex w-fit text-center font-display text-[45px] tracking-[2.48px] text-white uppercase [text-shadow:0_3px_6px_#00000029] max-[601px]:text-[30px]">
          Recent articles
        </h2>
        {!blocks && (
          <p className="mt-[50px] text-center text-white">{loading ? "Loading articles…" : "Articles could not be loaded."}</p>
        )}
        {/* Desktop: three columns (titles in the first row). Up to 1024px: one column, as on the original. */}
        <div className="mt-[50px] grid grid-cols-1 gap-5 min-[1025px]:grid-flow-col min-[1025px]:grid-cols-3 min-[1025px]:grid-rows-[auto_1fr]">
          {(blocks ?? []).map((block, position) => (
            <div key={block.id} className="contents">
              <div className={`flex items-end justify-between ${position > 0 ? "mt-6" : ""}`}>
                <h2 className="font-display text-2xl text-white">{block.name}</h2>
                <a href={block.viewAllUrl} className="text-sm text-suitegreen underline">
                  View All
                </a>
              </div>
              <div className="grid grid-flow-row-dense auto-rows-min content-start gap-y-[25px] min-[768px]:max-[1025px]:grid-cols-2 min-[768px]:max-[1025px]:gap-x-[30px] min-[768px]:max-[1025px]:gap-y-[30px]">
                {block.posts.map((post, index) => (
                  <ArticleCard key={post.id} post={post} featured={index === 0} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
