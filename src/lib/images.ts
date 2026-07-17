export interface UnsplashImage {
  id: string
  thumb: string
  small: string
  alt: string
  authorName: string
  authorLink: string
  link: string
}

const UTM = '?utm_source=english_learn&utm_medium=referral'

/**
 * Busca fotos en Unsplash para un término. Requiere una Access Key gratuita
 * (https://unsplash.com/developers). Devuelve hasta `perPage` resultados.
 */
export async function searchImages(
  query: string,
  accessKey: string,
  perPage = 6,
): Promise<UnsplashImage[]> {
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
    query,
  )}&per_page=${perPage}&content_filter=high`
  const res = await fetch(url, {
    headers: { Authorization: `Client-ID ${accessKey}`, 'Accept-Version': 'v1' },
  })
  if (!res.ok) {
    if (res.status === 401) throw new Error('Access Key de Unsplash inválida.')
    throw new Error(`Unsplash respondió ${res.status}`)
  }
  const data = await res.json()
  return (data.results ?? []).map(
    (r: {
      id: string
      urls: { thumb: string; small: string }
      alt_description?: string
      user: { name: string; links: { html: string } }
      links: { html: string }
    }): UnsplashImage => ({
      id: r.id,
      thumb: r.urls.thumb,
      small: r.urls.small,
      alt: r.alt_description ?? query,
      authorName: r.user.name,
      authorLink: r.user.links.html + UTM,
      link: r.links.html + UTM,
    }),
  )
}
