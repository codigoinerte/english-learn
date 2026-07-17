import { useState } from 'react'
import { searchImages, type UnsplashImage } from '../lib/images'

interface Props {
  /** Término (preferiblemente en inglés) para buscar imágenes. */
  query: string
  unsplashKey: string
}

/**
 * Muestra fotos relacionadas de Unsplash para memorizar visualmente una palabra.
 * Carga bajo demanda para no gastar cuota de la API sin querer.
 */
export default function ImagesSection({ query, unsplashKey }: Props) {
  const [images, setImages] = useState<UnsplashImage[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const imgs = await searchImages(query, unsplashKey)
      setImages(imgs)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al buscar imágenes')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-5">
      <div className="flex items-center gap-3">
        <h3 className="text-sm font-semibold">Imágenes</h3>
        {images === null && (
          <button onClick={load} disabled={loading} className="btn btn-outline btn-xs">
            {loading ? 'Buscando…' : 'Ver imágenes'}
          </button>
        )}
      </div>

      {error && <p className="mt-2 text-sm text-error">{error}</p>}

      {images && images.length === 0 && (
        <p className="mt-2 text-sm opacity-60">Sin imágenes para “{query}”.</p>
      )}

      {images && images.length > 0 && (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {images.map((img) => (
              <a
                key={img.id}
                href={img.link}
                target="_blank"
                rel="noreferrer"
                className="group relative overflow-hidden rounded-lg border border-base-300"
                title={img.alt}
              >
                <img
                  src={img.thumb}
                  alt={img.alt}
                  loading="lazy"
                  className="h-28 w-full object-cover transition-transform group-hover:scale-105"
                />
              </a>
            ))}
          </div>
          <p className="mt-1 text-xs opacity-50">
            Fotos de{' '}
            <a
              href="https://unsplash.com/?utm_source=english_learn&utm_medium=referral"
              target="_blank"
              rel="noreferrer"
              className="link"
            >
              Unsplash
            </a>
            .
          </p>
        </>
      )}
    </div>
  )
}
