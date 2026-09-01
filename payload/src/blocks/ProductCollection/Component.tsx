import React from 'react'

export const ProductCollectionBlock: React.FC<{
  heading?: string | null
  products?: Array<{ adohiProductId: string; label?: string | null }> | null
}> = ({ heading, products }) => {
  return (
    <section>
      {heading ? <h2>{heading}</h2> : null}
      <ul>
        {(products ?? []).map((item) => (
          <li key={item.adohiProductId}>{item.label || item.adohiProductId}</li>
        ))}
      </ul>
    </section>
  )
}
