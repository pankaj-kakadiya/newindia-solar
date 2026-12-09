// Shown only while a page that is not cached is being prepared: a calm branded loader, not grey blocks.
export default function Loading(){
 return <main className="nisBrandLoading" aria-busy="true" aria-label="Loading page"><img src="/new-india-solar-full-logo.webp" alt="" width={160} height={70}/><span aria-hidden="true"/></main>
}
